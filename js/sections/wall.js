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
 *   - save the whole wall as a design   ("save this wall")
 *   - reopen any design she saved       (tap it under "saved walls")
 *   - save a wall to her phone's gallery ("save as a picture", or the arrow on a saved wall)
 * The newest poster she touches comes to the front.
 *
 * The wall she's working on saves by itself as she goes. "save this wall" keeps a
 * copy of how it looks right now as one of her designs, so she can change the wall
 * as often as she likes and always go back to an older one.
 *
 * Saving: through js/utils/store.js ("wall" = the current wall, "wallDesigns" = her
 * saved walls). Pictures are stored once and every wall that uses them points to them:
 *   - online: scrambled with the password, in the online folder (p.path)
 *   - offline / before the online setup: in this browser's picture storage,
 *     IndexedDB (p.pic), which has far more room than normal browser storage.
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

  const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const MINI_WIDTH = 240; // width of a saved wall's little preview, in pixels

  let posters = [];
  let designs = [];
  let board;
  let selectedId = null;
  let maxZ = 1;

  // ---------- picture storage in this browser (used until the online setup) ----------
  const Pics = (function () {
    let opening = null;
    const urls = {}; // picture name -> a link the page can show

    function db() {
      if (!opening) {
        opening = new Promise((resolve, reject) => {
          const req = indexedDB.open("rujuta-wall-pictures", 1);
          req.onupgradeneeded = () => req.result.createObjectStore("pics");
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
      }
      return opening;
    }

    async function run(mode, action) {
      const d = await db();
      return new Promise((resolve, reject) => {
        const t = d.transaction("pics", mode);
        const req = action(t.objectStore("pics"));
        t.oncomplete = () => resolve(req.result);
        t.onerror = () => reject(t.error);
      });
    }

    return {
      put: (name, blob) => run("readwrite", (s) => s.put(blob, name)),
      remove: (name) => run("readwrite", (s) => s.delete(name)),
      async url(name) {
        if (!urls[name]) {
          const blob = await run("readonly", (s) => s.get(name));
          urls[name] = blob ? URL.createObjectURL(blob) : "";
        }
        return urls[name];
      },
    };
  })();

  // ---------- saving & loading ----------
  // Adds a link to show each picture (they're stored by name, not as the picture itself)
  async function withPictures(list) {
    return Promise.all(
      list.map(async (p) => {
        if (p.path) return { ...p, src: await Store.picture(p.path).catch(() => "") };
        if (p.pic) return { ...p, src: await Pics.url(p.pic) };
        return { ...p };
      })
    );
  }

  // The reverse: what gets saved (pictures by name only, the link is made fresh each visit)
  function forSaving(list) {
    return list.map(({ src, ...p }) => (p.path || p.pic ? p : { ...p, src }));
  }

  // Pictures added before saved walls existed were kept inside the wall's data;
  // move them into the picture storage so saved walls don't each carry a copy
  async function moveOldPictures(list) {
    if (Store.enabled) return list;
    return Promise.all(
      list.map(async (p) => {
        if (!p.src || !p.src.startsWith("data:")) return p;
        try {
          const blob = await (await fetch(p.src)).blob();
          const pic = `old-${p.id}.jpg`;
          await Pics.put(pic, blob);
          const { src, ...rest } = p;
          return { ...rest, pic };
        } catch (e) {
          return p;
        }
      })
    );
  }

  // The first time her device goes online: the wall and saved walls she made on it
  // move online, pictures and all (only if nothing is online yet)
  async function carryUp() {
    if (!Store.enabled || !Store.mayCarryUp) return;
    const moved = {}; // picture name on this device -> its online path (shared by every wall that uses it)
    async function moveList(list) {
      const out = [];
      for (const p of list) {
        let blob = null;
        let name = p.pic;
        try {
          if (p.pic) blob = await (await fetch(await Pics.url(p.pic))).blob();
          else if (p.src && p.src.startsWith("data:")) {
            blob = await (await fetch(p.src)).blob();
            name = `old-${p.id}.jpg`;
          }
        } catch (e) {
          blob = null;
        }
        if (!blob) {
          out.push(p);
          continue;
        }
        if (!moved[name]) moved[name] = await Store.putPicture(`wall/${Date.now()}-${name}`, blob);
        const { pic, src, ...rest } = p;
        out.push({ ...rest, path: moved[name] });
      }
      return out;
    }
    try {
      const localWall = Store.localGet("wall");
      if (!Store.has("wall") && Array.isArray(localWall) && localWall.length) {
        await Store.set("wall", await moveList(localWall));
      }
      const localDesigns = Store.localGet("wallDesigns");
      if (!Store.has("wallDesigns") && Array.isArray(localDesigns) && localDesigns.length) {
        const out = [];
        for (const d of localDesigns) out.push({ ...d, posters: await moveList(d.posters || []) });
        await Store.set("wallDesigns", out);
      }
    } catch (e) {
      console.error("Couldn't move the wall online yet", e);
    }
  }

  async function load() {
    let saved = Store.get("wall");
    if (Array.isArray(saved) && saved.length) {
      if (saved.some((p) => p.src && p.src.startsWith("data:")) && !Store.enabled) {
        saved = await moveOldPictures(saved);
        Store.set("wall", saved);
      }
      return withPictures(saved);
    }
    return DEFAULT_POSTERS.map((p, i) => ({ id: "p" + i, ratioW: 2, ratioH: 3, z: i + 1, ...p }));
  }

  // Saving waits a moment, so a burst of changes is saved once
  let saveTimer = 0;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      const ok = await Store.set("wall", forSaving(posters));
      if (!ok) alert(Store.enabled ? "Couldn't save the wall. Check the internet and try again." : "The wall is full on this device.");
    }, 400);
  }

  // A picture is only deleted once no wall (current or saved) uses it any more
  function pictureInUse(p) {
    const all = [...posters, ...designs.flatMap((d) => d.posters)];
    return all.some((q) => (p.path && q.path === p.path) || (p.pic && q.pic === p.pic));
  }

  function deletePicture(p) {
    if (pictureInUse(p)) return;
    if (p.path) Store.removePicture(p.path);
    if (p.pic) Pics.remove(p.pic).catch(() => {});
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

  // How tall a wall needs to be, as a multiple of its width:
  // always some empty space below the lowest poster
  function heightFor(list) {
    const lowest = list.reduce((m, p) => Math.max(m, p.y + p.w * (p.ratioH / p.ratioW)), 0);
    return Math.max(0.75, lowest + 0.3);
  }

  function updateHeight() {
    const bw = boardWidth();
    board.style.setProperty("--bw", bw + "px");
    board.style.height = heightFor(posters) * bw + "px";
  }

  // interactive = false for the little previews of saved walls
  function makePosterEl(p, interactive = true) {
    const el = document.createElement("div");
    el.className = "poster";
    el.dataset.id = p.id;
    if (p.src) {
      const img = document.createElement("img");
      img.src = p.src;
      img.alt = interactive ? p.label || "poster" : "";
      el.appendChild(img);
    } else {
      el.innerHTML = `<div class="poster-placeholder"><strong></strong><span>add your own</span></div>`;
      el.querySelector("strong").textContent = p.label;
      el.style.setProperty("--poster-bg", p.bg);
      el.style.setProperty("--poster-ink", p.ink);
      el.style.setProperty("--poster-pop", p.pop);
    }
    applyStyle(el, p);
    if (!interactive) return el;
    el.insertAdjacentHTML(
      "beforeend",
      `<button type="button" class="handle handle-delete" aria-label="Remove poster">&times;</button>
       <span class="handle handle-rotate" aria-label="Turn poster" title="turn">&#8635;</span>
       <span class="handle handle-resize" aria-label="Resize poster" title="resize">&#8690;</span>`
    );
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
      deletePicture(p); // only if no saved wall still uses it
      updateHeight();
      save();
    });
  }

  // ---------- adding her own pictures ----------
  // Pictures are shrunk before saving so many of them fit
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
        canvas.toBlob((blob) => resolve({ blob, w: canvas.width, h: canvas.height }), "image/jpeg", 0.82);
      };
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }

  async function addFromFile(file) {
    if (!file || !file.type.startsWith("image/")) return;
    const { blob, w, h } = await shrinkImage(file);
    const name = `${Date.now()}.jpg`;
    let path, pic, src;
    try {
      if (Store.enabled) {
        // online: the picture is scrambled with the password and goes into the online folder
        path = await Store.putPicture(`wall/${name}`, blob);
        src = await Store.picture(path);
      } else {
        // before the online setup: this browser's picture storage
        pic = name;
        await Pics.put(pic, blob);
        src = await Pics.url(pic);
      }
    } catch (e) {
      alert(Store.enabled ? "Couldn't add the picture. Check the internet and try again." : "Couldn't add the picture on this device.");
      return;
    }
    const bw = boardWidth();
    const viewport = board.parentElement;
    const rect = board.getBoundingClientRect();
    const width = 0.15;
    const height = width * (h / w);
    // place it in the middle of what she can currently see
    const x = (viewport.scrollLeft + viewport.clientWidth / 2) / bw - width / 2;
    const y = Math.max(0.02, (innerHeight / 2 - rect.top) / bw - height / 2);
    const p = { id: "u" + Date.now(), src, path, pic, label: file.name, ratioW: w, ratioH: h, x, y, w: width, rot: Math.round(Math.random() * 8 - 4), z: ++maxZ };
    if (!p.path) delete p.path;
    if (!p.pic) delete p.pic;
    posters.push(p);
    board.appendChild(makePosterEl(p));
    select(p.id);
    updateHeight();
    save();
  }

  // ---------- saving a wall as a picture (to her phone's gallery) ----------
  // The wall is drawn again into a picture: the gingham, then every poster in
  // order (back to front), at the same place, size and tilt.
  const PICTURE_WIDTH = 1800;

  function loadImg(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function drawGingham(ctx, W, H) {
    const cell = (44 * W) / 1200; // the same squares as the wall on a normal screen
    ctx.fillStyle = "#fdf3e0";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(152, 171, 185, 0.6)";
    for (let x = 0; x < W; x += cell) ctx.fillRect(x, 0, cell / 2, H);
    for (let y = 0; y < H; y += cell) ctx.fillRect(0, y, W, cell / 2);
  }

  // The "add your own" poster design, drawn by hand (same as the CSS one)
  function drawPlaceholder(ctx, p, w, h) {
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = p.pop;
    const s = w * 0.55;
    const ox = w * 0.12;
    const oy = h * 0.12;
    ctx.beginPath();
    ctx.moveTo(ox, oy + s * 0.1);
    ctx.lineTo(ox + s * 0.85, oy);
    ctx.lineTo(ox + s, oy + s * 0.8);
    ctx.lineTo(ox + s * 0.15, oy + s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = p.ink;
    const pad = w * 0.08;
    const small = w * 0.075;
    ctx.font = `400 ${small}px "Londrina Solid", sans-serif`;
    ctx.fillText("add your own", pad, h - pad);
    ctx.font = `900 ${w * 0.16}px "Londrina Solid", sans-serif`;
    // the label, wrapped onto as many lines as it needs
    const words = String(p.label || "").toUpperCase().split(" ");
    const lines = [];
    words.forEach((word) => {
      const last = lines[lines.length - 1];
      if (last && ctx.measureText(last + " " + word).width <= w - pad * 2) lines[lines.length - 1] = last + " " + word;
      else lines.push(word);
    });
    const lh = w * 0.16 * 0.95;
    lines.reverse().forEach((line, i) => ctx.fillText(line, pad, h - pad - small * 1.3 - i * lh));
  }

  async function wallPicture(list) {
    try {
      await document.fonts.load('900 40px "Londrina Solid"');
    } catch (e) {
      /* draws with a stand-in font */
    }
    const W = PICTURE_WIDTH;
    const H = Math.round(heightFor(list) * W);
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    drawGingham(ctx, W, H);

    const shown = await withPictures(list);
    const sorted = [...shown].sort((a, b) => (a.z || 1) - (b.z || 1));
    for (const p of sorted) {
      const w = p.w * W;
      const h = w * (p.ratioH / p.ratioW);
      ctx.save();
      ctx.translate(p.x * W + w / 2, p.y * W + h / 2);
      ctx.rotate(((p.rot || 0) * Math.PI) / 180);
      ctx.translate(-w / 2, -h / 2);
      ctx.shadowColor = "rgba(19, 56, 85, 0.35)";
      ctx.shadowBlur = W * 0.015;
      ctx.shadowOffsetY = W * 0.008;
      const img = p.src ? await loadImg(p.src) : null;
      if (img) {
        // fill the poster, cropping the edges if needed (like the wall does)
        const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
        const iw = img.naturalWidth * k;
        const ih = img.naturalHeight * k;
        ctx.fillStyle = "#fdf3e0";
        ctx.fillRect(0, 0, w, h);
        ctx.shadowColor = "transparent";
        ctx.beginPath();
        ctx.rect(0, 0, w, h);
        ctx.clip();
        ctx.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
      } else {
        ctx.fillStyle = p.bg || "#133855";
        ctx.fillRect(0, 0, w, h);
        ctx.shadowColor = "transparent";
        drawPlaceholder(ctx, p, w, h);
      }
      ctx.restore();

      // the pink pushpin at the top
      ctx.save();
      ctx.translate(p.x * W + w / 2, p.y * W + h / 2);
      ctx.rotate(((p.rot || 0) * Math.PI) / 180);
      const r = (8 * W) / 1200;
      const py = -h / 2 + h * 0.04 + r;
      const pin = ctx.createRadialGradient(-r * 0.3, py - r * 0.4, 0, 0, py, r);
      pin.addColorStop(0, "#f08aa6");
      pin.addColorStop(0.6, "#ba315a");
      pin.addColorStop(1, "#6e1c38");
      ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
      ctx.shadowBlur = r * 0.4;
      ctx.shadowOffsetY = r * 0.4;
      ctx.fillStyle = pin;
      ctx.beginPath();
      ctx.arc(0, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // the wall's cream edge
    const edge = (12 * W) / 1200;
    ctx.strokeStyle = "#fdf3e0";
    ctx.lineWidth = edge * 2;
    ctx.strokeRect(0, 0, W, H);

    return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  }

  // On her phone: the share menu opens, with "Save Image" / "Save to Photos" in it.
  // On a laptop (or an older phone): the picture downloads.
  async function savePicture(list, button, name) {
    const label = button.textContent;
    button.disabled = true;
    button.textContent = button.dataset.busy || "...";
    try {
      const blob = await wallPicture(list);
      const file = new File([blob], `${name}.jpg`, { type: "image/jpeg" });
      const phone = matchMedia("(pointer: coarse)").matches;
      if (phone && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
        } catch (e) {
          /* she closed the share menu */
        }
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
    } catch (e) {
      alert("Couldn't make the picture on this device.");
    }
    button.disabled = false;
    button.textContent = label;
  }

  function pictureName(iso) {
    const t = TimeUtils.todayIST(new Date(iso).getTime());
    return `rujutas-wall-${t.year}-${String(t.month).padStart(2, "0")}-${String(t.day).padStart(2, "0")}`;
  }

  // ---------- her saved walls ----------
  function niceDate(iso) {
    const t = TimeUtils.todayIST(new Date(iso).getTime());
    return `${t.day} ${MONTHS[t.month - 1]}`;
  }

  // A little copy of a saved wall: the same posters, drawn small
  async function makeMini(design) {
    const mini = document.createElement("div");
    mini.className = "wall-board wall-mini";
    mini.style.setProperty("--bw", MINI_WIDTH + "px");
    mini.style.height = heightFor(design.posters) * MINI_WIDTH + "px";
    (await withPictures(design.posters)).forEach((p) => mini.appendChild(makePosterEl(p, false)));
    return mini;
  }

  async function renderDesigns() {
    const shelf = document.getElementById("wall-designs");
    const list = document.getElementById("wall-designs-list");
    shelf.hidden = designs.length === 0;
    list.innerHTML = "";
    // newest first, numbered in the order she made them
    for (let i = designs.length - 1; i >= 0; i--) {
      const design = designs[i];
      const item = document.createElement("div");
      item.className = "wall-design";
      item.innerHTML = `
        <button type="button" class="wall-design-open" aria-label="Open wall ${i + 1}"></button>
        <p class="wall-design-label"><strong>wall ${i + 1}</strong> · ${niceDate(design.savedAt)}</p>
        <button type="button" class="wall-design-delete" aria-label="Delete wall ${i + 1}">&times;</button>
        <button type="button" class="wall-design-picture" aria-label="Save wall ${i + 1} as a picture" title="save as a picture">&#8595;</button>`;
      const pictureBtn = item.querySelector(".wall-design-picture");
      pictureBtn.addEventListener("click", () => savePicture(design.posters, pictureBtn, pictureName(design.savedAt)));
      item.querySelector(".wall-design-open").appendChild(await makeMini(design));
      item.querySelector(".wall-design-open").addEventListener("click", () => openDesign(design, i + 1));
      item.querySelector(".wall-design-delete").addEventListener("click", () => deleteDesign(design, i + 1));
      list.appendChild(item);
    }
  }

  async function saveDesign() {
    const button = document.getElementById("wall-save");
    designs.push({
      id: "d" + Date.now(),
      savedAt: new Date().toISOString(),
      posters: JSON.parse(JSON.stringify(forSaving(posters))),
    });
    const ok = await Store.set("wallDesigns", designs);
    if (!ok) {
      designs.pop();
      alert(Store.enabled ? "Couldn't save this wall. Check the internet and try again." : "There's no room left on this device to save another wall.");
      return;
    }
    await renderDesigns();
    button.textContent = `saved as wall ${designs.length}`;
    button.classList.add("is-saved");
    setTimeout(() => {
      button.textContent = "save this wall";
      button.classList.remove("is-saved");
    }, 2200);
  }

  async function openDesign(design, number) {
    if (!confirm(`Put wall ${number} back up? The wall you have up now will be swapped for it (save it first if you want to keep it).`)) return;
    const before = posters;
    posters = await withPictures(JSON.parse(JSON.stringify(design.posters)));
    maxZ = posters.reduce((m, p) => Math.max(m, p.z || 1), 1);
    select(null);
    render();
    save();
    before.forEach(deletePicture); // pictures that only the old wall used
    board.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function deleteDesign(design, number) {
    if (!confirm(`Delete wall ${number}? This can't be undone.`)) return;
    designs = designs.filter((d) => d.id !== design.id);
    await Store.set("wallDesigns", designs);
    design.posters.forEach(deletePicture); // pictures no other wall uses
    renderDesigns();
  }

  async function init() {
    board = document.getElementById("wall-board");
    await carryUp();
    designs = Store.get("wallDesigns") || [];
    posters = await load();
    maxZ = posters.reduce((m, p) => Math.max(m, p.z || 1), 1);
    render();
    renderDesigns();

    // Tap empty wall to deselect
    board.addEventListener("pointerdown", (e) => {
      if (e.target === board) select(null);
    });

    document.getElementById("wall-upload").addEventListener("change", (e) => {
      addFromFile(e.target.files[0]);
      e.target.value = "";
    });
    document.getElementById("wall-save").addEventListener("click", saveDesign);
    const pictureBtn = document.getElementById("wall-picture");
    pictureBtn.addEventListener("click", () => savePicture(forSaving(posters), pictureBtn, pictureName(new Date().toISOString())));

    new ResizeObserver(updateHeight).observe(board);
  }

  return { init };
})();
