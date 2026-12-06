/*
 * THE DARKROOM VIEWER
 * -------------------
 * Tap any frame on the film strips -> it lifts off the strip and grows into a big negative.
 * Rub it (finger or mouse) and the negative wipes away where she rubs,
 * showing the photo underneath, which "develops" as more of it is uncovered:
 * it starts faint, sepia and soft, and gets clearer and warmer.
 * Once about half is uncovered, the rest develops by itself.
 *
 * Developed frames show as the real photo on the strip, but only until the page
 * is refreshed: every visit starts again with all negatives.
 *
 * How the negative is made: the photo is drawn, every pixel's colour is flipped
 * (that's what a negative is), then tinted with film's orange base.
 * Rubbing "erases" that layer, revealing the real photo beneath.
 */
window.Darkroom = (function () {
  const DONE_AT = 0.5; // uncover this much and the rest develops by itself

  let els = {};
  let developed = new Set();
  let current = null; // { number, source, done }
  let lastFocus = null;
  let checkTimer = 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- the pictures ----------
  function photoFor(number) {
    return (window.PHOTOS || [])[number - 1] || "";
  }

  // A stand-in picture for frames without a photo yet (a little sunset, in the film palette)
  function placeholder(number, w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#C49F56");
    sky.addColorStop(0.55, "#DE7115");
    sky.addColorStop(1, "#A24C1D");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#FFE8CE";
    ctx.beginPath();
    ctx.arc(w * (0.3 + ((number * 37) % 40) / 100), h * 0.42, h * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#8F753A";
    ctx.beginPath();
    ctx.ellipse(w * 0.25, h * 1.05, w * 0.55, h * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#104966";
    ctx.beginPath();
    ctx.ellipse(w * 0.85, h * 1.1, w * 0.5, h * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFE8CE";
    ctx.font = `${Math.round(h * 0.16)}px Shrikhand, serif`;
    ctx.fillText(String(number).padStart(2, "0"), w * 0.06, h * 0.22);
    return c;
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  // Draw a picture so it fills the canvas, cropping the edges if needed
  function drawCover(ctx, img, w, h) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const k = Math.max(w / iw, h / ih);
    ctx.drawImage(img, (w - iw * k) / 2, (h - ih * k) / 2, iw * k, ih * k);
  }

  // Flip every colour and tint it with the orange film base
  function makeNegative(ctx, w, h) {
    const data = ctx.getImageData(0, 0, w, h);
    const p = data.data;
    for (let i = 0; i < p.length; i += 4) {
      p[i] = (255 - p[i]) * 0.55 + 222 * 0.45;
      p[i + 1] = (255 - p[i + 1]) * 0.55 + 113 * 0.45;
      p[i + 2] = (255 - p[i + 2]) * 0.55 + 21 * 0.45;
    }
    ctx.putImageData(data, 0, 0);
  }

  // ---------- the strip: show developed photos ----------
  // Put the photo for this frame into the given <img>s: photos are locked with the
  // password, so they're unscrambled first (the stand-in shows until then)
  function showThumbnail(number, imgs) {
    if (!imgs.length) return;
    const stand = () => placeholder(number, 360, 240).toDataURL("image/jpeg", 0.8);
    const src = photoFor(number);
    if (!src) return imgs.forEach((img) => (img.src = stand()));
    if (!imgs[0].getAttribute("src")) imgs.forEach((img) => (img.src = stand()));
    Lock.photo(src)
      .then((url) => imgs.forEach((img) => (img.src = url)))
      .catch(() => {});
  }

  // ---------- the strip: undeveloped frames show her real photo as a negative ----------
  // (so she can just about make out what's underneath before she develops it)
  async function showNegative(number) {
    const src = photoFor(number);
    if (!src) return; // no photo yet: the frame keeps its plain film look
    try {
      const img = await loadImage(await Lock.photo(src));
      const c = document.createElement("canvas");
      c.width = 360;
      c.height = 240;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      drawCover(ctx, img, c.width, c.height);
      makeNegative(ctx, c.width, c.height);
      const url = c.toDataURL("image/jpeg", 0.8);
      document.querySelectorAll(`.film-frame[data-frame="${number}"] .negative`).forEach((n) => {
        n.style.background = `url(${url}) center / cover no-repeat`;
        n.classList.add("has-photo");
      });
    } catch (e) {
      /* photo couldn't be opened: the frame keeps its plain film look */
    }
  }

  async function showAllNegatives() {
    for (let n = 1; n <= (window.PHOTOS || []).length; n++) await showNegative(n); // one at a time, so scrolling stays smooth
  }

  function markOnStrip(number) {
    const added = [];
    document.querySelectorAll(`.film-frame[data-frame="${number}"]`).forEach((frame) => {
      if (frame.classList.contains("is-developed")) return;
      frame.classList.add("is-developed");
      const img = document.createElement("img");
      img.className = "developed-photo";
      img.alt = "";
      frame.querySelector(".negative").after(img);
      added.push(img);
    });
    showThumbnail(number, added);
  }

  // ---------- "develop them all": every frame develops one after another ----------
  function allFrameNumbers() {
    const numbers = [...document.querySelectorAll(".film-frame")].map((f) => Number(f.dataset.frame));
    return [...new Set(numbers)].sort((a, b) => a - b);
  }

  // The button never goes away: "develop them all", and once everything is
  // developed, "back to negatives" (so she can do it all again)
  const allDeveloped = () => allFrameNumbers().every((n) => developed.has(n));

  function updateDevelopAll() {
    const button = document.getElementById("develop-all");
    if (!button) return;
    button.hidden = false;
    button.disabled = false;
    button.textContent = allDeveloped() ? "back to negatives" : "develop them all";
  }

  function developAll() {
    const button = document.getElementById("develop-all");
    const left = allFrameNumbers().filter((n) => !developed.has(n));
    button.disabled = true; // fades the button out while the frames develop
    left.forEach((n, i) => {
      setTimeout(() => {
        developed.add(n);
        markOnStrip(n);
        if (i === left.length - 1) setTimeout(updateDevelopAll, 600);
      }, i * 140);
    });
    if (!left.length) updateDevelopAll();
  }

  function backToNegatives() {
    developed.clear();
    document.querySelectorAll(".film-frame.is-developed").forEach((frame) => {
      frame.classList.remove("is-developed");
      frame.querySelectorAll(".developed-photo").forEach((img) => img.remove());
    });
    updateDevelopAll();
  }

  function onDevelopButton() {
    if (allDeveloped()) backToNegatives();
    else developAll();
  }

  // Draw the current frame: the photo underneath, and (if not developed yet) the negative on top
  async function paint() {
    const { number, done } = current;
    // size the canvases to the frame, sharp on high-resolution screens
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(els.photo.offsetWidth * dpr);
    const h = Math.round(els.photo.offsetHeight * dpr);
    [els.positive, els.negative].forEach((c) => {
      c.width = w;
      c.height = h;
    });

    // the picture: her photo, or the stand-in
    let source;
    const src = photoFor(number);
    try {
      source = src ? await loadImage(await Lock.photo(src)) : placeholder(number, w, h);
    } catch (e) {
      source = placeholder(number, w, h);
    }
    current.source = source;

    const pos = els.positive.getContext("2d");
    drawCover(pos, source, w, h);

    const neg = els.negative.getContext("2d", { willReadFrequently: true });
    neg.globalCompositeOperation = "source-over";
    neg.clearRect(0, 0, w, h);
    if (!done) {
      drawCover(neg, source, w, h);
      makeNegative(neg, w, h);
    }

    els.photo.classList.toggle("is-developed", done);
    els.photo.classList.remove("is-finishing");
    els.negative.style.opacity = done ? 0 : 1;
    els.hand.hidden = done;
    setDeveloping(done ? 1 : 0);

    if (els.editText) els.editText.textContent = photoFor(number) ? "replace this photo" : "add a photo here";
  }

  // ---------- opening & closing ----------
  async function open(frameEl) {
    if (current) return;
    const number = Number(frameEl.dataset.frame);
    const done = developed.has(number);
    current = { number, done, frameEl };
    lastFocus = document.activeElement;

    els.number.innerHTML = `&#9656; ${number}&nbsp;&nbsp;&nbsp;${number}A`;
    els.root.hidden = false;
    document.getElementById("film").classList.add("is-viewing");
    if (window.lenis) window.lenis.stop();

    await paint();

    // the frame lifts off the strip and grows into place
    if (window.gsap && !reduced) {
      const from = frameEl.getBoundingClientRect();
      const to = els.frame.getBoundingClientRect();
      gsap.fromTo(els.backdrop, { opacity: 0 }, { opacity: 1, duration: 0.5 });
      gsap.fromTo(
        els.frame,
        {
          x: from.left + from.width / 2 - (to.left + to.width / 2),
          y: from.top + from.height / 2 - (to.top + to.height / 2),
          scale: from.width / to.width,
          rotation: -4,
        },
        { x: 0, y: 0, scale: 1, rotation: 0, duration: 0.75, ease: "power3.inOut" }
      );
      gsap.fromTo(els.close, { opacity: 0 }, { opacity: 1, duration: 0.4, delay: 0.5 });
    }
    els.negative.focus({ preventScroll: true });
  }

  let closing = false;
  function close() {
    if (!current || closing) return;
    closing = true;
    let done = false;
    const finish = () => {
      if (done) return; // runs once, whichever comes first
      done = true;
      closing = false;
      if (window.gsap) gsap.set(els.frame, { clearProps: "opacity" });
      els.root.hidden = true;
      document.getElementById("film").classList.remove("is-viewing");
      if (window.lenis) window.lenis.start(); // scrolling always comes back
      if (lastFocus) lastFocus.focus({ preventScroll: true });
      current = null;
    };
    if (window.gsap && !reduced) {
      gsap.to(els.backdrop, { opacity: 0, duration: 0.4 });
      gsap.to(els.close, { opacity: 0, duration: 0.2 });
      gsap.to(els.frame, { scale: 0.7, opacity: 0, y: 40, duration: 0.4, ease: "power2.in", onComplete: finish });
      // if the browser pauses the animation (a slow phone, a background tab), close anyway
      setTimeout(finish, 700);
    } else {
      finish();
    }
  }

  // ---------- rubbing ----------
  // How developed the photo looks: 0 = faint, sepia, soft  ->  1 = clear and full colour
  function setDeveloping(p) {
    els.positive.style.filter = p >= 1 ? "none" :
      `sepia(${(0.85 * (1 - p)).toFixed(2)}) brightness(${(0.55 + 0.45 * p).toFixed(2)}) contrast(${(0.75 + 0.25 * p).toFixed(2)}) blur(${(1.6 * (1 - p)).toFixed(2)}px)`;
  }

  // One soft round "rub" mark that erases the negative
  function dab(ctx, x, y, r) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(0,0,0,0.85)");
    g.addColorStop(0.6, "rgba(0,0,0,0.45)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // How much of the negative has been rubbed away (checks a sample of pixels)
  function uncovered() {
    const c = els.negative;
    const p = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let clear = 0;
    let total = 0;
    for (let i = 3; i < p.length; i += 4 * 23) {
      total++;
      if (p[i] < 90) clear++;
    }
    return clear / total;
  }

  function check() {
    checkTimer = 0;
    if (!current || current.done) return;
    const amount = uncovered();
    setDeveloping(Math.min(1, amount / DONE_AT) * 0.85);
    if (amount >= DONE_AT) develop();
  }

  // The rest develops by itself
  function develop() {
    if (!current || current.done) return;
    current.done = true;
    els.hand.hidden = true;
    els.photo.classList.add("is-finishing");
    setDeveloping(1);
    els.negative.style.opacity = 0;
    developed.add(current.number);
    markOnStrip(current.number);
    updateDevelopAll();
  }

  function wireRubbing() {
    const c = els.negative;
    let last = null;

    const point = (e) => {
      const r = c.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
    };

    const rubTo = (p) => {
      const ctx = c.getContext("2d");
      ctx.globalCompositeOperation = "destination-out";
      const radius = c.width * 0.08;
      const from = last || p;
      const dist = Math.hypot(p.x - from.x, p.y - from.y);
      const steps = Math.max(1, Math.ceil(dist / (radius * 0.3)));
      for (let i = 1; i <= steps; i++) {
        dab(ctx, from.x + ((p.x - from.x) * i) / steps, from.y + ((p.y - from.y) * i) / steps, radius);
      }
      last = p;
      if (!checkTimer) checkTimer = setTimeout(check, 180);
    };

    c.addEventListener("pointerdown", (e) => {
      if (!current || current.done) return;
      e.preventDefault();
      c.setPointerCapture(e.pointerId);
      els.hand.hidden = true;
      last = null;
      rubTo(point(e));
    });
    c.addEventListener("pointermove", (e) => {
      if (!current || current.done || !c.hasPointerCapture(e.pointerId)) return;
      rubTo(point(e));
    });
    const stop = () => {
      last = null;
      if (current && !current.done) check();
    };
    c.addEventListener("pointerup", stop);
    c.addEventListener("pointercancel", stop);

    // keyboard: Enter or Space develops it all at once
    c.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        develop();
      }
    });
  }

  // ---------- adding photos (edit mode only, on your laptop) ----------
  // The photo is shrunk to a sensible size in the browser, then server.py saves it
  // into assets/photos/ and updates content/photos.js.
  async function shrink(file) {
    let img;
    try {
      img = await loadImage(URL.createObjectURL(file));
    } catch (e) {
      throw new Error(`"${file.name}" can't be opened here. If it's an iPhone HEIC photo, save it as JPG first.`);
    }
    const MAX = 1800;
    const k = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(img.src);
    return new Promise((resolve) => c.toBlob(resolve, "image/jpeg", 0.88));
  }

  async function uploadPhoto(number, file) {
    const blob = await shrink(file);
    if (Store.enabled && Store.isEditor) {
      // online (your editor password typed): scrambled with the password, into the online folder (shows on the site straight away)
      const list = (Store.get("photos") || Array(window.PHOTOS.length).fill("")).slice();
      const old = list[number - 1];
      try {
        list[number - 1] = await Store.putPicture(`photos/frame-${String(number).padStart(2, "0")}-${Date.now()}.bin`, blob);
      } catch (e) {
        throw new Error("Couldn't save the photo. Check the internet and try again.");
      }
      if (!(await Store.set("photos", list))) throw new Error("Couldn't save the photo list.");
      if (old) Store.removePicture(old);
      window.PHOTOS[number - 1] = "vault:" + list[number - 1];
    } else {
      // building on your laptop: the photo is scrambled with the password right here,
      // then server.py saves the scrambled file into assets/photos/
      if (!Lock.unlocked) throw new Error("Type the password first (refresh the page).");
      const locked = await Lock.lockPhoto(blob);
      let res;
      try {
        res = await fetch(`/save-photo?frame=${number}`, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: locked });
      } catch (e) {
        res = null;
      }
      if (!res || !res.ok) throw new Error("Couldn't save the photo: the site needs to be running from server.py on your laptop.");
      const { src } = await res.json();
      window.PHOTOS[number - 1] = `${src}?v=${Date.now()}`; // ?v= makes the browser show the new picture right away
    }
    // update the strip: the negative, and the photo if this frame was already developed
    showNegative(number);
    showThumbnail(number, [...document.querySelectorAll(`.film-frame[data-frame="${number}"] .developed-photo`)]);
  }

  // Several photos at once: they fill the empty frames in order
  async function addPhotos(files, report) {
    const empty = [];
    for (let n = 1; n <= window.PHOTOS.length; n++) if (!photoFor(n)) empty.push(n);
    const list = [...files].slice(0, empty.length);
    if (!list.length) return report("every frame already has a photo. open a frame to replace one.");
    for (let i = 0; i < list.length; i++) {
      report(`adding photo ${i + 1} of ${list.length}...`);
      try {
        await uploadPhoto(empty[i], list[i]);
      } catch (e) {
        return report(e.message);
      }
    }
    const extra = files.length - list.length;
    report((list.length === 1 ? `added 1 photo (frame ${empty[0]})` : `added ${list.length} photos (frames ${empty[0]}-${empty[list.length - 1]})`) + (extra > 0 ? `. ${extra} didn't fit: all ${window.PHOTOS.length} frames are full.` : ""));
  }

  function wireEditing() {
    els.editBtn = document.createElement("label");
    els.editBtn.className = "darkroom-edit";
    els.editBtn.innerHTML = `<span></span><input type="file" accept="image/*" hidden>`;
    els.frame.appendChild(els.editBtn);
    const text = (els.editText = els.editBtn.querySelector("span"));
    els.editBtn.querySelector("input").addEventListener("change", async (e) => {
      const file = e.target.files[0];
      e.target.value = "";
      if (!file || !current) return;
      text.textContent = "saving...";
      try {
        await uploadPhoto(current.number, file);
        await paint();
      } catch (err) {
        text.textContent = err.message;
      }
    });
  }

  function init() {
    els = {
      root: document.getElementById("darkroom"),
      backdrop: document.getElementById("darkroom-backdrop"),
      frame: document.getElementById("darkroom-frame"),
      photo: document.getElementById("darkroom-photo"),
      positive: document.getElementById("darkroom-positive"),
      negative: document.getElementById("darkroom-negative"),
      hand: document.getElementById("darkroom-hand"),
      number: document.getElementById("darkroom-number"),
      close: document.getElementById("darkroom-close"),
    };

    updateDevelopAll();
    document.getElementById("develop-all").addEventListener("click", onDevelopButton);

    document.getElementById("film-roll").addEventListener("click", (e) => {
      const frame = e.target.closest(".film-frame");
      if (frame) open(frame);
    });
    els.close.addEventListener("click", close);
    els.backdrop.addEventListener("click", close);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") close();
    });
    wireRubbing();
    showAllNegatives();
  }

  // The "add a photo here" button in the viewer: only once your editor password is typed (edit page)
  let editingOn = false;
  function enableEditing() {
    if (editingOn || !els.frame) return;
    editingOn = true;
    wireEditing();
  }

  return { init, addPhotos, enableEditing };
})();
