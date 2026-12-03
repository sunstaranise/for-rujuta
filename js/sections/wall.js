/*
 * SECTION 5: POSTER WALL
 * A huge gingham wall, the full width of the screen, that grows taller as she adds things.
 *
 * She can:
 *   - drag any poster anywhere          (press and move)
 *   - turn it                           (top-right handle)
 *   - resize it                         (bottom-right handle)
 *   - remove it                         (top-left handle)
 *   - add her own pictures              ("+ add a poster")
 * The newest poster she touches comes to the front.
 *
 * Saving: through js/utils/store.js. Online, the wall is shared between her phone and
 * laptop, and her pictures go into a private folder. Before the online setup, it's
 * saved in this browser only.
 *
 * Positions are stored relative to the wall's width, so the arrangement
 * keeps its shape on any screen size.
 */
window.WallSection = (function () {

  const DEFAULT_POSTERS = [
    { label: "favourite film", bg: "#0F3D80", ink: "#FDF3E0", pop: "#C28311", x: 0.04, y: 0.05, w: 0.15, rot: -4 },
    { label: "favourite show", bg: "#FDF3E0", ink: "#0F3D80", pop: "#98ABB9", x: 0.24, y: 0.09, w: 0.13, rot: 3 },
    { label: "album on repeat", bg: "#104966", ink: "#FDF3E0", pop: "#BA315A", x: 0.42, y: 0.04, w: 0.16, rot: -2 },
    { label: "artist", bg: "#242B79", ink: "#FDF3E0", pop: "#DE7115", x: 0.63, y: 0.08, w: 0.13, rot: 5 },
    { label: "character", bg: "#98ABB9", ink: "#133855", pop: "#FDF3E0", x: 0.8, y: 0.03, w: 0.15, rot: -3 },
    { label: "comfort movie", bg: "#496C80", ink: "#FDF3E0", pop: "#C28311", x: 0.09, y: 0.42, w: 0.14, rot: 2 },
    { label: "book", bg: "#FDF3E0", ink: "#242B79", pop: "#0F3D80", x: 0.3, y: 0.46, w: 0.12, rot: -5 },
    { label: "concert", bg: "#0F3D80", ink: "#FDF3E0", pop: "#DE7115", x: 0.47, y: 0.4, w: 0.17, rot: 3 },
    { label: "favourite era", bg: "#60728C", ink: "#FDF3E0", pop: "#BA315A", x: 0.7, y: 0.45, w: 0.13, rot: -2 },
    { label: "anything you love", bg: "#133855", ink: "#98ABB9", pop: "#FDF3E0", x: 0.84, y: 0.4, w: 0.12, rot: 4 },
  ];

  let posters = [];
  let board;
  let selectedId = null;
  let maxZ = 1;

  // ---------- saving & loading ----------
  function load() {
    const saved = Store.get("wall");
    if (Array.isArray(saved) && saved.length) {
      // pictures saved online are stored by name; get a link to show each one
      return saved.map((p) => (p.path ? { ...p, src: Store.url("wall", p.path) } : p));
    }
    return DEFAULT_POSTERS.map((p, i) => ({ id: "p" + i, ratioW: 2, ratioH: 3, z: i + 1, ...p }));
  }

  // Saving waits a moment, so a burst of changes is saved once
  let saveTimer = 0;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      // online pictures are saved by name only (the link is made fresh each visit)
      const data = posters.map(({ src, ...p }) => (p.path ? p : { ...p, src }));
      const ok = await Store.set("wall", data);
      if (!ok) alert(Store.enabled ? "Couldn't save the wall. Check the internet and try again." : "The wall is full on this device.");
    }, 400);
  }

  // ---------- drawing ----------
  function boardWidth() {
    return board.getBoundingClientRect().width;
  }

  function applyStyle(el, p) {
    el.style.setProperty("--x", p.x);
    el.style.setProperty("--y", p.y);
    el.style.setProperty("--w", p.w);
    el.style.setProperty("--rot", p.rot + "deg");
    el.style.setProperty("--z", p.z);
    el.style.setProperty("--ratio-w", p.ratioW);
    el.style.setProperty("--ratio-h", p.ratioH);
  }

  // The wall grows so there is always empty space below the lowest poster
  function updateHeight() {
    const bw = boardWidth();
    board.style.setProperty("--bw", bw + "px");
    const lowest = posters.reduce((m, p) => Math.max(m, p.y + p.w * (p.ratioH / p.ratioW)), 0);
    const height = Math.max(0.75, lowest + 0.3) * bw;
    board.style.height = height + "px";
  }

  function makePosterEl(p) {
    const el = document.createElement("div");
    el.className = "poster";
    el.dataset.id = p.id;
    if (p.src) {
      const img = document.createElement("img");
      img.src = p.src;
      img.alt = p.label || "poster";
      el.appendChild(img);
    } else {
      el.innerHTML = `<div class="poster-placeholder"><strong></strong><span>add your own</span></div>`;
      el.querySelector("strong").textContent = p.label;
      el.style.setProperty("--poster-bg", p.bg);
      el.style.setProperty("--poster-ink", p.ink);
      el.style.setProperty("--poster-pop", p.pop);
    }
    el.insertAdjacentHTML(
      "beforeend",
      `<button type="button" class="handle handle-delete" aria-label="Remove poster">&times;</button>
       <span class="handle handle-rotate" aria-label="Turn poster" title="turn">&#8635;</span>
       <span class="handle handle-resize" aria-label="Resize poster" title="resize">&#8690;</span>`
    );
    applyStyle(el, p);
    wire(el, p);
    return el;
  }

  function render() {
    board.innerHTML = "";
    posters.forEach((p) => board.appendChild(makePosterEl(p)));
    updateHeight();
  }

  function select(id) {
    selectedId = id;
    board.querySelectorAll(".poster").forEach((el) => el.classList.toggle("is-selected", el.dataset.id === id));
  }

  // ---------- interactions ----------
  function wire(el, p) {
    // Drag to move
    el.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".handle")) return;
      e.preventDefault();
      select(p.id);
      p.z = ++maxZ;
      applyStyle(el, p);
      el.setPointerCapture(e.pointerId);
      el.classList.add("is-dragging");
      const bw = boardWidth();
      const start = { px: e.clientX, py: e.clientY, x: p.x, y: p.y };

      const move = (ev) => {
        p.x = Math.min(1 - p.w * 0.3, Math.max(-p.w * 0.7, start.x + (ev.clientX - start.px) / bw));
        p.y = Math.max(0, start.y + (ev.clientY - start.py) / bw);
        applyStyle(el, p);
      };
      const up = () => {
        el.classList.remove("is-dragging");
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointercancel", up);
        updateHeight();
        save();
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
    });

    // Turn
    const rotateHandle = el.querySelector(".handle-rotate");
    rotateHandle.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      rotateHandle.setPointerCapture(e.pointerId);
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const startAngle = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI - p.rot;
      const move = (ev) => {
        p.rot = Math.round((Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180) / Math.PI - startAngle);
        applyStyle(el, p);
      };
      const up = () => {
        rotateHandle.removeEventListener("pointermove", move);
        rotateHandle.removeEventListener("pointerup", up);
        save();
      };
      rotateHandle.addEventListener("pointermove", move);
      rotateHandle.addEventListener("pointerup", up);
    });

    // Resize
    const resizeHandle = el.querySelector(".handle-resize");
    resizeHandle.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      resizeHandle.setPointerCapture(e.pointerId);
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const startDist = Math.hypot(e.clientX - cx, e.clientY - cy);
      const startW = p.w;
      const move = (ev) => {
        const dist = Math.hypot(ev.clientX - cx, ev.clientY - cy);
        p.w = Math.min(0.6, Math.max(0.05, startW * (dist / startDist)));
        applyStyle(el, p);
      };
      const up = () => {
        resizeHandle.removeEventListener("pointermove", move);
        resizeHandle.removeEventListener("pointerup", up);
        updateHeight();
        save();
      };
      resizeHandle.addEventListener("pointermove", move);
      resizeHandle.addEventListener("pointerup", up);
    });

    // Remove
    el.querySelector(".handle-delete").addEventListener("click", (e) => {
      e.stopPropagation();
      if (!confirm("Take this poster off the wall?")) return;
      posters = posters.filter((q) => q.id !== p.id);
      el.remove();
      Store.remove("wall", p.path); // online: delete her picture too
      updateHeight();
      save();
    });
  }

  // ---------- adding her own pictures ----------
  // Pictures are shrunk before saving so many of them fit on the device
  function shrinkImage(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const MAX = 720;
        const scale = Math.min(1, MAX / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(img.src);
        canvas.toBlob((blob) => resolve({ blob, src: canvas.toDataURL("image/jpeg", 0.82), w: canvas.width, h: canvas.height }), "image/jpeg", 0.82);
      };
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }

  async function addFromFile(file) {
    if (!file || !file.type.startsWith("image/")) return;
    let { blob, src, w, h } = await shrinkImage(file);
    let path;
    if (Store.enabled) {
      // online: the picture goes into the private "wall" folder
      try {
        path = await Store.upload("wall", `${Date.now()}.jpg`, blob);
        src = Store.url("wall", path);
      } catch (e) {
        alert("Couldn't add the picture. Check the internet and try again.");
        return;
      }
    }
    const bw = boardWidth();
    const viewport = board.parentElement;
    const rect = board.getBoundingClientRect();
    const width = 0.15;
    const height = width * (h / w);
    // place it in the middle of what she can currently see
    const x = (viewport.scrollLeft + viewport.clientWidth / 2) / bw - width / 2;
    const y = Math.max(0.02, (innerHeight / 2 - rect.top) / bw - height / 2);
    const p = { id: "u" + Date.now(), src, path, label: file.name, ratioW: w, ratioH: h, x, y, w: width, rot: Math.round(Math.random() * 8 - 4), z: ++maxZ };
    posters.push(p);
    board.appendChild(makePosterEl(p));
    select(p.id);
    updateHeight();
    save();
  }

  function init() {
    board = document.getElementById("wall-board");
    posters = load();
    maxZ = posters.reduce((m, p) => Math.max(m, p.z || 1), 1);
    render();

    // Tap empty wall to deselect
    board.addEventListener("pointerdown", (e) => {
      if (e.target === board) select(null);
    });

    document.getElementById("wall-upload").addEventListener("change", (e) => {
      addFromFile(e.target.files[0]);
      e.target.value = "";
    });

    new ResizeObserver(updateHeight).observe(board);
  }

  return { init };
})();
