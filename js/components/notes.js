/*
 * PERSONAL NOTES + EDIT MODE
 * --------------------------
 * Every element with data-note="<path>" shows a piece of text from content/notes.js
 * (for example data-note="cats.fortune" shows NOTES.cats.fortune).
 *
 * EDIT MODE (for you, not for Rujuta): open the site with ?edit at the end,
 *   http://localhost:5500/site.html?edit
 * Every note becomes a dashed box you can click and type into.
 * Edit mode works on the live site too (https://.../site.html?edit).
 * Press Save: your words are scrambled with the password (js/utils/lock.js) and saved
 * online, so they're on the site straight away. On your laptop with server.py running,
 * the scrambled copy in content/notes.js is updated as well.
 */
window.Notes = (function () {
  let notes = {};
  let dirty = false;

  const get = (path) => path.split(".").reduce((o, k) => (o ? o[k] : undefined), notes) || "";

  function set(path, value) {
    const keys = path.split(".");
    let o = notes;
    keys.slice(0, -1).forEach((k) => (o = o[k] = o[k] || {}));
    o[keys[keys.length - 1]] = value;
  }

  // A cat's note card gets wider the more is written on it, so a long note
  // becomes a wide card instead of a tall, narrow strip running off the screen.
  // (Short notes keep the small card. The screen's width still caps it.)
  function fitCard(el) {
    const card = el.closest(".cat-note");
    if (!card) return;
    const chars = el.textContent.length;
    const width = Math.round(Math.min(560, Math.max(270, Math.sqrt(chars * 600))));
    card.style.setProperty("--note-w", width + "px");
  }

  function fill() {
    document.querySelectorAll("[data-note]").forEach((el) => {
      el.textContent = get(el.dataset.note);
      fitCard(el);
    });
  }

  // ---------- edit mode ----------
  const LABELS = {
    descriptions: "description",
    cats: "cat note",
    shelf: "record shelf line",
    cover: "your note to her",
  };

  function makeEditable(el) {
    const kind = el.dataset.note.split(".")[0];
    el.setAttribute("contenteditable", "plaintext-only");
    if (el.contentEditable !== "plaintext-only") el.setAttribute("contenteditable", "true"); // older browsers
    el.dataset.placeholder = `click to write (${LABELS[kind] || "note"})`;
    el.spellcheck = true;

    // descriptions and the shelf line are one line: Enter finishes instead of adding a new line
    const singleLine = kind !== "cats";
    el.addEventListener("keydown", (e) => {
      if (singleLine && e.key === "Enter") {
        e.preventDefault();
        el.blur();
      }
    });
    el.addEventListener("input", () => {
      set(el.dataset.note, el.innerText.replace(/\n+$/, ""));
      fitCard(el);
      markDirty();
    });
    // pasted text comes in as plain text only
    el.addEventListener("paste", (e) => {
      e.preventDefault();
      document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
    });
  }

  let bar, status;

  function markDirty() {
    dirty = true;
    status.textContent = "unsaved changes";
    bar.classList.add("has-changes");
  }

  async function save() {
    status.textContent = "saving...";
    // online: straight onto the site (scrambled), so she sees it next time she opens it
    const online = Store.enabled && Store.isEditor && (await Store.set("notes", notes));
    // on your laptop (server.py running): the site's own copy, content/notes.js, too
    let file = false;
    if (Lock.unlocked && ["localhost", "127.0.0.1"].includes(location.hostname)) {
      try {
        const res = await fetch("/save-notes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(await Lock.lockNotes(notes)),
        });
        file = res.ok;
      } catch (e) {
        /* server.py isn't running */
      }
    }
    if (online || file) {
      status.textContent = online ? "saved: it's on the site now" : "saved and locked (on this laptop)";
      dirty = false;
      bar.classList.remove("has-changes");
    } else {
      status.textContent = Store.configured ? "couldn't save. check the internet and try again" : "couldn't save: the site needs to be running from server.py on your laptop";
    }
  }

  function buildBar() {
    bar = document.createElement("div");
    bar.className = "edit-bar";
    bar.innerHTML = `
      <strong>edit mode</strong>
      <label class="edit-reveal">birthday jar line
        <input type="text" maxlength="200" placeholder="shown above her entries on 8 October">
      </label>
      <label class="edit-photos">add photos<input type="file" accept="image/*" multiple hidden></label>
      <span class="edit-status">click any dashed box to write</span>
      <button type="button" class="edit-save">Save</button>`;
    document.body.appendChild(bar);
    status = bar.querySelector(".edit-status");

    const reveal = bar.querySelector(".edit-reveal input");
    reveal.value = get("birthdayReveal");
    reveal.addEventListener("input", () => {
      set("birthdayReveal", reveal.value);
      markDirty();
    });
    bar.querySelector(".edit-save").addEventListener("click", save);

    // photos for The Darkroom: pick several at once, they fill the empty frames in order
    bar.querySelector(".edit-photos input").addEventListener("change", (e) => {
      const files = [...e.target.files];
      e.target.value = "";
      if (files.length && window.Darkroom) Darkroom.addPhotos(files, (msg) => (status.textContent = msg));
    });

    // Ctrl+S / Cmd+S saves too
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        save();
      }
    });
    window.addEventListener("beforeunload", (e) => {
      if (dirty) e.preventDefault();
    });
  }

  async function init() {
    notes = JSON.parse(JSON.stringify(window.NOTES || {}));
    fill();

    // Editing: the edit page (?edit), or you typed your editor password in the password box
    if (!new URLSearchParams(location.search).has("edit") && !Lock.editing) return;
    // Editing is yours only: online, your editor password is needed first (Rujuta's
    // password isn't enough). On your laptop (localhost, server.py) it saves to the files.
    const onLaptop = ["localhost", "127.0.0.1"].includes(location.hostname);
    if (Store.enabled) {
      if (!(await Store.unlockEditor())) return;
    } else if (!onLaptop) {
      return; // offline on the live site: no editing
    }
    document.body.classList.add("is-editing");
    document.querySelectorAll("[data-note]").forEach((el) => {
      if (el.dataset.note !== "birthdayReveal") makeEditable(el);
    });
    buildBar();
    if (window.Darkroom && Darkroom.enableEditing) Darkroom.enableEditing();
    // You just chose the password: lock the notes you'd already written straight away
    if (Lock.fresh) save();
  }

  return { init };
})();
