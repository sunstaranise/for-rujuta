/*
 * STORE: where everything that changes gets saved
 * -----------------------------------------------
 * Two modes, picked automatically:
 *
 *   ONLINE (once SITE_CONFIG.supabase has a url and key):
 *     everything is saved in Supabase, so her phone and laptop share one wall,
 *     one jar and one set of developed photos. A login is needed to see the site.
 *     Pictures live in private folders: only logged-in people can see them.
 *
 *   LOCAL (no url/key yet, i.e. while we build):
 *     everything is saved in this browser only (localStorage), like before.
 *
 * The rest of the site doesn't need to know which mode it's in: it just
 * calls Store.get / Store.set / Store.saveGoal and so on.
 *
 * At start-up, everything is loaded once (preload), so reading is instant;
 * saving goes online in the background.
 */
window.Store = (function () {
  const cfg = (window.SITE_CONFIG && window.SITE_CONFIG.supabase) || {};
  const configured = Boolean(cfg.url && cfg.anonKey);
  const enabled = configured && Boolean(window.supabase);
  const URL_LIFETIME = 60 * 60 * 24 * 7; // picture links last a week (a fresh set is made every visit)

  // the names used in this browser's storage in LOCAL mode
  const LOCAL_KEYS = { wall: "rujuta-wall-v1", wallDesigns: "rujuta-wall-designs-v1", developed: "rujuta-developed-v1", songs: "rujuta-songs-v1", goals: "rujuta-goals-v1" };

  let client = null;
  let user = null;
  const cache = {};
  let goals = {};
  const urls = {}; // "bucket/path" -> a link to the private picture

  // ---------- local helpers ----------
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

  // ---------- logging in ----------
  async function init() {
    if (!enabled) return;
    client = window.supabase.createClient(cfg.url, cfg.anonKey);
    const { data } = await client.auth.getSession();
    user = (data.session && data.session.user) || null;
  }

  const needsLogin = () => enabled && !user;
  const isEditor = () => Boolean(user && user.app_metadata && user.app_metadata.role === "editor");

  async function signIn(email, password) {
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    user = data.user;
  }

  async function signOut() {
    if (client) await client.auth.signOut();
    location.reload();
  }

  // ---------- loading everything once ----------
  async function preload() {
    if (!enabled) return;
    const state = await client.from("site_state").select("key, value");
    if (state.error) throw state.error;
    state.data.forEach((row) => (cache[row.key] = row.value));

    const entries = await client.from("goal_entries").select("day, text");
    if (entries.error) throw entries.error;
    goals = {};
    entries.data.forEach((row) => (goals[row.day] = row.text));

    // links for every private picture the page will show
    const designPosters = (cache.wallDesigns || []).flatMap((d) => d.posters || []);
    const wallPaths = [...new Set([...(cache.wall || []), ...designPosters].map((p) => p.path).filter(Boolean))];
    const photoPaths = (cache.photos || []).filter(Boolean);
    await Promise.all([sign("wall", wallPaths), sign("photos", photoPaths)]);

    // the online notes and photo list replace the ones in the files
    if (cache.notes) window.NOTES = cache.notes;
    if (cache.photos) window.PHOTOS = Array.from({ length: 30 }, (_, i) => url("photos", cache.photos[i]));
  }

  async function sign(bucket, paths) {
    if (!paths.length) return;
    const { data, error } = await client.storage.from(bucket).createSignedUrls(paths, URL_LIFETIME);
    if (error) throw error;
    data.forEach((d) => {
      if (d.signedUrl) urls[`${bucket}/${d.path}`] = d.signedUrl;
    });
  }

  function url(bucket, path) {
    return path ? urls[`${bucket}/${path}`] || "" : "";
  }

  // ---------- reading & saving shared things (wall, developed, notes, photos) ----------
  function get(key) {
    return enabled ? (key in cache ? cache[key] : null) : localGet(key);
  }

  async function set(key, value) {
    if (!enabled) return localSet(key, value);
    cache[key] = value;
    const { error } = await client.from("site_state").upsert({ key, value, updated_at: new Date().toISOString() });
    if (error) {
      console.error("Couldn't save", key, error);
      return false;
    }
    return true;
  }

  // ---------- her daily entries ----------
  function getGoals() {
    return enabled ? { ...goals } : localGet("goals") || {};
  }

  async function saveGoal(day, text) {
    if (!enabled) {
      const all = localGet("goals") || {};
      all[day] = text;
      return localSet("goals", all);
    }
    const { error } = await client
      .from("goal_entries")
      .upsert({ user_id: user.id, day, text, updated_at: new Date().toISOString() });
    if (error) {
      console.error("Couldn't save the entry", error);
      return false;
    }
    goals[day] = text;
    return true;
  }

  // ---------- pictures ----------
  // Saves a picture in a private folder and returns its path; url(bucket, path) then shows it
  async function upload(bucket, path, blob) {
    const { error } = await client.storage.from(bucket).upload(path, blob, { contentType: "image/jpeg" });
    if (error) throw error;
    await sign(bucket, [path]);
    return path;
  }

  async function remove(bucket, path) {
    if (enabled && path) await client.storage.from(bucket).remove([path]);
  }

  return {
    enabled,
    configured,
    init,
    needsLogin,
    isEditor,
    signIn,
    signOut,
    preload,
    get,
    set,
    getGoals,
    saveGoal,
    upload,
    remove,
    url,
  };
})();
