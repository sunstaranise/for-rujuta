/*
 * STORE: where everything that changes gets saved
 * -----------------------------------------------
 * ONLINE (once SITE_CONFIG.supabase has a url and key, and the password is typed):
 *   Her wall, saved walls, pictures, jar entries and songs, and your notes and
 *   Darkroom photos, are saved online (Supabase). So:
 *     - you see her changes, and she sees yours
 *     - nothing is lost if she clears her browser or changes phones
 *   Everything is scrambled with the password BEFORE it leaves the device
 *   (js/utils/lock.js), so Supabase only ever holds data it can't read.
 *   Getting in is automatic: the database only answers to a long secret made
 *   from the password (no accounts or emails).
 *
 * LOCAL (no url/key, or no internet):
 *   everything is saved in this browser only (localStorage).
 *
 * A copy is also kept in this browser, so the page always has something to show.
 * The rest of the site just calls Store.get / Store.set / Store.saveGoal etc.
 *
 * Online storage layout (see supabase/setup.sql):
 *   vault        one row per thing (wall, wallDesigns, songs, goals, notes, photos), scrambled
 *   vault_files  pictures, each scrambled: wall/... (her posters), photos/... (Darkroom)
 */
window.Store = (function () {
  const cfg = (window.SITE_CONFIG && window.SITE_CONFIG.supabase) || {};
  const configured = Boolean(cfg.url && cfg.anonKey);

  // the names used in this browser's storage
  const LOCAL_KEYS = { wall: "rujuta-wall-v1", wallDesigns: "rujuta-wall-designs-v1", developed: "rujuta-developed-v1", songs: "rujuta-songs-v1", goals: "rujuta-goals-v1" };
  // things that are copied up from this browser the first time it goes online (if nothing is online yet)
  const CARRY_UP = ["songs", "goals"];

  // Your laptop's building copy (localhost) and edit mode never carry their own
  // practice wall/songs up as hers
  const mayCarryUp = !["localhost", "127.0.0.1"].includes(location.hostname) && !new URLSearchParams(location.search).has("edit");

  let client = null;
  let secret = ""; // made from the password (Lock.secret), shown with every request
  let editor = null; // your editor secret, only once you've typed the editor password (edit page)
  const EDITOR_KEYS = ["notes", "photos"]; // only you can change these
  let enabled = false; // true once connected online
  const cache = {};

  // ---------- this browser's copy ----------
  function localGet(key) {
    try {
      return JSON.parse(localStorage.getItem(LOCAL_KEYS[key] || "rujuta-" + key));
    } catch (e) {
      return null;
    }
  }

  function localSet(key, value) {
    try {
      localStorage.setItem(LOCAL_KEYS[key] || "rujuta-" + key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  // ---------- going online ----------
  // Needs the password to have been typed (Lock.ready) first.
  async function connect() {
    if (!configured || !window.supabase || !Lock.unlocked) return false;
    try {
      client = window.supabase.createClient(cfg.url, cfg.anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      secret = await Lock.secret("online-storage");
      // give up after 12 seconds (very slow internet): the site still opens, saving on this device
      await Promise.race([
        load(),
        new Promise((_, reject) => setTimeout(() => reject(new Error("timed out")), 12000)),
      ]);
      enabled = true;
      await carryUp();
    } catch (e) {
      console.error("Online storage unavailable, saving on this device for now:", e);
      enabled = false;
      return false;
    }
    // your notes and Darkroom photos saved online replace the ones in the site's files
    if (cache.notes) window.NOTES = cache.notes;
    if (Array.isArray(cache.photos)) {
      window.PHOTOS = Array.from({ length: Math.max(40, (window.PHOTOS || []).length) }, (_, i) => (cache.photos[i] ? "vault:" + cache.photos[i] : (window.PHOTOS || [])[i] || ""));
    }
    return true;
  }

  // Every request shows a long secret made from the password; the database only
  // answers to that one secret (see supabase/setup.sql). No accounts, no emails.
  async function call(fn, args = {}) {
    const { data, error } = await client.rpc(fn, { secret, ...args });
    if (error) throw error;
    return data;
  }

  function b64(bytes) {
    let s = "";
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }

  async function load() {
    const data = await call("vault_load");
    for (const row of data) {
      try {
        cache[row.key] = JSON.parse(await Lock.openText(row.value));
        localSet(row.key, cache[row.key]);
      } catch (e) {
        console.error("Couldn't unlock", row.key, e);
      }
    }
  }

  // The first time a device goes online, what it saved before (her songs, her
  // jar) goes up too, unless there's already something online
  async function carryUp() {
    if (!mayCarryUp) return;
    for (const key of CARRY_UP) {
      if (key in cache) continue;
      const local = localGet(key);
      if (local && (Array.isArray(local) ? local.length : Object.keys(local).length)) await set(key, local);
    }
  }

  // ---------- reading & saving ----------
  function get(key) {
    if (enabled) return key in cache ? cache[key] : null;
    return localGet(key);
  }

  const has = (key) => (enabled ? key in cache : localGet(key) !== null);

  async function set(key, value) {
    localSet(key, value);
    if (!enabled) return true;
    cache[key] = value;
    try {
      const sealed = await Lock.sealText(JSON.stringify(value));
      await call("vault_save", { item: key, sealed, editor: EDITOR_KEYS.includes(key) ? editor : null });
      return true;
    } catch (e) {
      console.error("Couldn't save", key, e);
      return false;
    }
  }

  // ---------- her daily entries (all kept together, as "goals") ----------
  function getGoals() {
    return { ...(get("goals") || {}) };
  }

  function saveGoal(day, text) {
    const all = getGoals();
    all[day] = text;
    return set("goals", all);
  }

  // ---------- pictures (each scrambled, kept in the online "vault_files") ----------
  async function putPicture(path, blob) {
    const locked = new Uint8Array(await (await Lock.lockPhoto(blob)).arrayBuffer());
    await call("vault_file_put", { file_path: path, sealed: b64(locked), editor: path.startsWith("photos/") ? editor : null });
    return path;
  }

  // A link the page can show (unscrambled on this device)
  function picture(path) {
    return Lock.photo("vault:" + path);
  }

  async function downloadBytes(path) {
    if (!client) throw new Error("offline");
    const data = await call("vault_file_get", { file_path: path });
    if (!data) throw new Error("picture missing");
    return Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  }

  async function removePicture(path) {
    if (enabled && path) await call("vault_file_remove", { file_path: path, editor: path.startsWith("photos/") ? editor : null }).catch(() => {});
  }

  // ---------- your editor password (the edit page only) ----------
  // Resolves true once you've typed the right editor password (remembered on
  // your devices). Rujuta's password alone can't get past this, and the database
  // refuses changes to your notes and photos without it.
  async function unlockEditor() {
    if (!enabled) return false;
    const saved = Lock.rememberedEditor();
    if (saved && (await call("vault_editor_ok", { editor: saved }).catch(() => false))) {
      editor = saved;
      return true;
    }
    Lock.rememberEditor(null);
    const firstTime = !(await call("vault_editor_set").catch(() => true));
    const typed = await Lock.askEditor((s) => call("vault_editor_ok", { editor: s }).catch(() => false), firstTime);
    editor = typed;
    Lock.rememberEditor(typed);
    return true;
  }

  return {
    configured,
    mayCarryUp,
    get enabled() {
      return enabled;
    },
    connect,
    get,
    has,
    set,
    localGet,
    getGoals,
    saveGoal,
    unlockEditor,
    get isEditor() {
      return !!editor;
    },
    putPicture,
    picture,
    downloadBytes,
    removePicture,
  };
})();
