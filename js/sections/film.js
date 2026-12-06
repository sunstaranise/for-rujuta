/*
 * SECTION 3: FILM ROLL
 * Negative strips, one below another, each flowing sideways in a slow loop
 * (alternating directions). One frame per photo in content/photos.js, 5 to a strip
 * (the photos are shared out evenly, so no strip is left with an empty frame).
 *
 * Tap a frame -> it opens in the darkroom viewer, where she rubs it to develop the photo
 * (js/sections/darkroom.js). Photos are listed in content/photos.js.
 */
window.FilmSection = (function () {
  const PER_STRIP = 5;
  const TILTS = [-1.2, 0.8, -0.4, 1, -0.8];
  const DURATIONS = [70, 85, 64, 92, 76]; // seconds per loop: slightly different speeds

  // How many frames: one per photo (up to the last one added). Before any photos, 30 stand-ins.
  function frameCount() {
    const photos = window.PHOTOS || [];
    let last = 0;
    photos.forEach((p, i) => { if (p) last = i + 1; });
    return last || 30;
  }

  // Share the frames out over the strips as evenly as possible (e.g. 38 -> 5,5,5,5,5,5,4,4)
  function stripSizes(total) {
    const strips = Math.ceil(total / PER_STRIP);
    return Array.from({ length: strips }, (_, s) => Math.floor(total / strips) + (s < total % strips ? 1 : 0));
  }

  function makeFrame(number, rand) {
    const frame = document.createElement("button");
    frame.type = "button";
    frame.className = "film-frame";
    frame.dataset.frame = number;
    frame.setAttribute("aria-label", `Film frame ${number}`);
    // each placeholder negative gets its own random blobs so they don't all look the same
    frame.style.setProperty("--x1", Math.round(20 + rand() * 40) + "%");
    frame.style.setProperty("--y1", Math.round(25 + rand() * 50) + "%");
    frame.style.setProperty("--x2", Math.round(50 + rand() * 35) + "%");
    frame.style.setProperty("--y2", Math.round(30 + rand() * 50) + "%");
    frame.innerHTML = `
      <span class="negative"></span>
      <span class="edge edge-top">FILM 400</span>
      <span class="edge">&#9656; ${number}&nbsp;&nbsp;&nbsp;${number}A</span>`;
    return frame;
  }

  function init() {
    const roll = document.getElementById("film-roll");
    const rand = RandomUtils.seeded(4242);
    let number = 1;

    stripSizes(frameCount()).forEach((size, s) => {
      const strip = document.createElement("div");
      strip.className = "film-strip";
      strip.style.setProperty("--tilt", TILTS[s % TILTS.length] + "deg");

      const track = document.createElement("div");
      track.className = "film-track";
      track.style.setProperty("--duration", DURATIONS[s % DURATIONS.length] + "s");
      track.style.setProperty("--direction", s % 2 === 0 ? "normal" : "reverse");

      const frames = [];
      for (let f = 0; f < size; f++) frames.push(makeFrame(number++, rand));

      // The strip has to be wider than the screen to loop seamlessly,
      // so the set of frames is repeated until it is, then doubled.
      const sets = Math.max(1, Math.ceil(2600 / (size * 230)));
      const appendSet = (hidden) => {
        frames.forEach((fr) => {
          const copy = hidden ? fr.cloneNode(true) : fr;
          if (hidden) {
            copy.setAttribute("aria-hidden", "true");
            copy.tabIndex = -1;
          }
          track.appendChild(copy);
        });
      };
      appendSet(false);
      for (let i = 1; i < sets * 2; i++) appendSet(true);

      strip.appendChild(track);
      roll.appendChild(strip);
    });
  }

  return { init };
})();
