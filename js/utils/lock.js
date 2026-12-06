/*
 * THE PASSWORD LOCK
 * -----------------
 * Your notes and the Darkroom photos are scrambled (AES-256 encryption) with a
 * password only you and Rujuta know. GitHub only ever stores the scrambled files,
 * so nobody can read them there: not GitHub, not someone who finds the link.
 *
 * When she types the password, her own browser unscrambles everything on her
 * device. The password is never sent anywhere. It's asked every time the site is
 * opened, and only remembered for that visit (so going from the cover into the
 * main page doesn't ask twice). Closing the tab or browser forgets it.
 *
 * You choose the password the first time you open edit mode (?edit) on your laptop.
 *
 * YOUR editor password also works in the same password box: it opens everything
 * AND turns on editing (for this visit). That works because her key is stored a
 * second time, locked with your editor password (content/editor-key.js).
 *
 * How it's stored:
 *   content/notes.js     window.LOCKED_NOTES = { salt, iv, data }  (scrambled notes)
 *   assets/photos/NN.bin  each photo, scrambled (first 12 bytes: iv, then the photo)
 */
window.Lock = (function () {
  const REMEMBER = "rujuta-lock-v1"; // where this visit remembers the unlocked key (sessionStorage)
  const visit = window.sessionStorage;
  // Older versions remembered it on the device for good: forget that, so the password is asked again
  try {
    localStorage.removeItem(REMEMBER);
    localStorage.removeItem("rujuta-editor-v1");
  } catch (e) {
    /* fine */
  }
  const ITERATIONS = 600000; // makes guessing passwords very slow
  const MIN_LENGTH = 10;
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  let key = null; // the unlocked key (null until unlocked)
  let salt = null; // base64, stored with the notes
  let fresh = false; // true right after you chose the password in edit mode
  const photos = new Map(); // photo path -> unscrambled picture (as a blob: url)

  // ---------- small helpers ----------
  function b64(bytes) {
    let s = "";
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  async function derive(password, saltBytes) {
    const base = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: saltBytes, iterations: ITERATIONS, hash: "SHA-256" },
      base,
      { name: "AES-GCM", length: 256 },
      true,
      ["encrypt", "decrypt"]
    );
  }

  async function scramble(bytes) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, bytes));
    return { iv, data };
  }

  async function unscramble(iv, data, k = key) {
    return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, k, data));
  }

  async function openNotes(locked, k) {
    return JSON.parse(dec.decode(await unscramble(unb64(locked.iv), unb64(locked.data), k)));
  }

  // ---------- remembering the key on this device ----------
  async function remember() {
    const raw = new Uint8Array(await crypto.subtle.exportKey("raw", key));
    try {
      visit.setItem(REMEMBER, JSON.stringify({ salt, key: b64(raw) }));
    } catch (e) {
      /* private browsing: she'll just type it again next time */
    }
  }

  async function remembered(forSalt) {
    try {
      const saved = JSON.parse(visit.getItem(REMEMBER) || "null");
      if (!saved || saved.salt !== forSalt) return null;
      return await crypto.subtle.importKey("raw", unb64(saved.key), "AES-GCM", true, ["encrypt", "decrypt"]);
    } catch (e) {
      return null;
    }
  }

  // ---------- the password box ----------
  // Shown inside `mount` (the cover's door) or, without one, as a full-screen card.
  function askForm(mount, fields, button, check) {
    return new Promise((resolve) => {
      const overlay = !mount;
      const holder = overlay ? document.createElement("div") : mount;
      if (overlay) {
        holder.className = "gate";
        document.body.appendChild(holder);
        document.body.classList.add("is-locked");
      }
      holder.innerHTML = `
        <form class="${overlay ? "gate-card" : "door-form"}">
          ${fields.map((f, i) => `<label>${f}<input type="password" name="p${i}" autocomplete="${fields.length > 1 ? "new-password" : "current-password"}" required></label>`).join("")}
          <button type="submit">${button}</button>
          <p class="${overlay ? "gate-error" : "door-error"}" aria-live="polite"></p>
        </form>`;
      holder.hidden = false;
      holder.dataset.asked = "1"; // lets the page know the password was asked for
      const form = holder.querySelector("form");
      const error = form.querySelector("p");
      const submit = form.querySelector("button");
      const inputs = [...form.querySelectorAll("input")];
      inputs[0].focus({ preventScroll: true });

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        error.textContent = "";
        submit.disabled = true;
        const problem = await check(inputs.map((i) => i.value));
        submit.disabled = false;
        if (problem) {
          error.textContent = problem;
          inputs[0].select();
          return;
        }
        if (overlay) {
          holder.classList.add("is-leaving");
          setTimeout(() => holder.remove(), 700);
          document.body.classList.remove("is-locked");
        } else {
          holder.innerHTML = "";
          holder.hidden = true;
        }
        resolve();
      });
    });
  }

  // ---------- unlocking (her) and choosing the password (you, in edit mode) ----------
  // Resolves once the notes are unlocked into window.NOTES (or straight away if nothing is locked).
  async function ready({ mount, editing } = {}) {
    const locked = window.LOCKED_NOTES;

    if (!locked) {
      if (!editing) return; // nothing locked yet
      // first time in edit mode: choose the password, then everything you save is locked with it
      await askForm(mount, ["choose a password for her", "type it again"], "lock it", async ([a, b]) => {
        if (a.length < MIN_LENGTH) return `make it at least ${MIN_LENGTH} characters: a little phrase works best`;
        if (a !== b) return "those two don't match";
        const saltBytes = crypto.getRandomValues(new Uint8Array(16));
        key = await derive(a, saltBytes);
        salt = b64(saltBytes);
        fresh = true;
        await remember();
        return "";
      });
      return;
    }

    salt = locked.salt;
    const saved = await remembered(salt);
    if (saved) {
      try {
        window.NOTES = await openNotes(locked, saved);
        key = saved;
        return;
      } catch (e) {
        visit.removeItem(REMEMBER); // the password was changed: ask again
      }
    }

    await askForm(mount, ["password"], "open", async ([password]) => {
      try {
        const k = await derive(password, unb64(salt));
        window.NOTES = await openNotes(locked, k);
        key = k;
        await remember();
        return "";
      } catch (e) {
        /* not her password: maybe it's your editor password */
      }
      if (await openAsEditor(password, locked)) return "";
      return "that's not it, try again";
    });
  }

  // ---------- your editor password in the normal password box ----------
  const EDIT_FLAG = "rujuta-editing-v1"; // this visit is in editing mode (sessionStorage)

  async function wrapKeyFrom(password) {
    const base = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: enc.encode(salt + "|editor-key"), iterations: ITERATIONS, hash: "SHA-256" },
      base,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  }

  // Her key, unlocked with your editor password (content/editor-key.js)
  async function openAsEditor(password, locked) {
    const stored = window.EDITOR_KEY;
    if (!stored) return false;
    try {
      const raw = await unscramble(unb64(stored.iv), unb64(stored.data), await wrapKeyFrom(password));
      const k = await crypto.subtle.importKey("raw", raw, "AES-GCM", true, ["encrypt", "decrypt"]);
      window.NOTES = await openNotes(locked, k);
      key = k;
      await remember();
      rememberEditor(await editorSecret(password)); // so the edit page doesn't ask again
      startEditing();
      return true;
    } catch (e) {
      return false;
    }
  }

  // Stores her key locked with your editor password (once, on your laptop), so
  // from then on your editor password works in the normal password box
  async function saveEditorKey(password) {
    if (window.EDITOR_KEY || !key) return;
    if (!["localhost", "127.0.0.1"].includes(location.hostname)) return; // only server.py can save it
    const raw = new Uint8Array(await crypto.subtle.exportKey("raw", key));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await wrapKeyFrom(password), raw));
    const stored = { v: 1, iv: b64(iv), data: b64(data) };
    try {
      const res = await fetch("/save-editor-key", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(stored) });
      if (res.ok) window.EDITOR_KEY = stored;
    } catch (e) {
      /* fine: tried again next time */
    }
  }

  function startEditing() {
    try {
      visit.setItem(EDIT_FLAG, "1");
    } catch (e) {
      /* fine */
    }
  }

  function editingThisVisit() {
    try {
      return visit.getItem(EDIT_FLAG) === "1";
    } catch (e) {
      return false;
    }
  }

  // ---------- notes ----------
  async function lockNotes(notes) {
    if (!key) throw new Error("not unlocked");
    const { iv, data } = await scramble(enc.encode(JSON.stringify(notes)));
    return { v: 1, salt, iv: b64(iv), data: b64(data) };
  }

  // ---------- photos ----------
  async function lockPhoto(blob) {
    if (!key) throw new Error("not unlocked");
    const { iv, data } = await scramble(new Uint8Array(await blob.arrayBuffer()));
    return new Blob([iv, data], { type: "application/octet-stream" });
  }

  // ---------- anything else (the online copies of her wall, jar, songs...) ----------
  async function sealText(text) {
    if (!key) throw new Error("not unlocked");
    const { iv, data } = await scramble(enc.encode(text));
    const all = new Uint8Array(12 + data.length);
    all.set(iv);
    all.set(data, 12);
    return b64(all);
  }

  async function openText(sealed) {
    const all = unb64(sealed);
    return dec.decode(await unscramble(all.subarray(0, 12), all.subarray(12)));
  }

  // A secret made from the unlocked key (used to sign in to the online storage
  // automatically, so the one password does everything)
  async function secret(purpose) {
    if (!key) throw new Error("not unlocked");
    const raw = new Uint8Array(await crypto.subtle.exportKey("raw", key));
    const mixed = new Uint8Array([...raw, ...enc.encode("|" + purpose)]);
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", mixed));
    return [...hash].map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  // ---------- your editor password (separate from hers) ----------
  // Turned into a long secret that the database checks before your notes or
  // Darkroom photos can be changed. Remembered only for this visit.
  const EDITOR = "rujuta-editor-v1";

  async function editorSecret(password) {
    const base = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: enc.encode((salt || "") + "|editor"), iterations: ITERATIONS, hash: "SHA-256" },
      base,
      256
    );
    return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  function rememberedEditor() {
    try {
      const saved = JSON.parse(visit.getItem(EDITOR) || "null");
      return saved && saved.salt === salt ? saved.secret : null;
    } catch (e) {
      return null;
    }
  }

  function rememberEditor(secret) {
    try {
      if (secret) visit.setItem(EDITOR, JSON.stringify({ salt, secret }));
      else visit.removeItem(EDITOR);
    } catch (e) {
      /* fine: asked again next time */
    }
  }

  // Asks for your editor password (on the edit page). `check` asks the database.
  // Resolves with the secret once it's right.
  function askEditor(check, firstTime) {
    const fields = firstTime ? ["choose your editor password", "type it again"] : ["editor password"];
    let secret = null;
    return askForm(null, fields, firstTime ? "set it" : "edit", async ([a, b]) => {
      if (firstTime) {
        if (a.length < MIN_LENGTH) return `make it at least ${MIN_LENGTH} characters`;
        if (a !== b) return "those two don't match";
      }
      const s = await editorSecret(a);
      if (!(await check(s))) return "that's not the editor password";
      secret = s;
      startEditing();
      await saveEditorKey(a);
      return "";
    }).then(() => secret);
  }

  // The picture to show for a photo path: scrambled photos are unscrambled here.
  //   "assets/photos/01.bin"  a photo in the site's own files
  //   "vault:photos/..."      a photo in the online storage
  function photo(src) {
    const online = src.startsWith("vault:");
    if (!online && !/\.bin(\?|$)/.test(src)) return Promise.resolve(src);
    if (!photos.has(src)) {
      const job = (async () => {
        if (!key) throw new Error("not unlocked");
        let bytes;
        if (online) {
          bytes = await Store.downloadBytes(src.slice(6));
        } else {
          const res = await fetch(src);
          if (!res.ok) throw new Error("photo missing");
          bytes = new Uint8Array(await res.arrayBuffer());
        }
        const plain = await unscramble(bytes.subarray(0, 12), bytes.subarray(12));
        return URL.createObjectURL(new Blob([plain], { type: "image/jpeg" }));
      })();
      job.catch(() => photos.delete(src)); // a failed try can be retried
      photos.set(src, job);
    }
    return photos.get(src);
  }

  return {
    ready,
    lockNotes,
    lockPhoto,
    photo,
    sealText,
    openText,
    secret,
    askEditor,
    rememberedEditor,
    rememberEditor,
    get unlocked() {
      return !!key;
    },
    get fresh() {
      return fresh;
    },
    // true when this visit is in editing mode (you typed your editor password)
    get editing() {
      return editingThisVisit();
    },
  };
})();
