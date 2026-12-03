/*
 * SECTION 3: FILM ROLL
 * Five negative strips, one below another, each flowing sideways in a slow loop
 * (alternating directions). 30 frames in total: 6 per strip.
 * As the section scrolls into view, the strips unravel across the screen (js/animations.js).
 *
 * Tap a frame -> it opens in the darkroom viewer, where she rubs it to develop the photo
 * (js/sections/darkroom.js). Photos are listed in content/photos.js.
 */
window.FilmSection = (function () {
  const STRIPS = 5;
  const FRAMES_PER_STRIP = 6;
  const TILTS = [-1.2, 0.8, -0.4, 1, -0.8];
  const DURATIONS = [70, 85, 64, 92, 76]; // seconds per loop: slightly different speeds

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

    for (let s = 0; s < STRIPS; s++) {
      const strip = document.createElement("div");
      strip.className = "film-strip";
      strip.style.setProperty("--tilt", TILTS[s] + "deg");

      const track = document.createElement("div");
      track.className = "film-track";
      track.style.setProperty("--duration", DURATIONS[s] + "s");
      track.style.setProperty("--direction", s % 2 === 0 ? "normal" : "reverse");

      const frames = [];
      for (let f = 0; f < FRAMES_PER_STRIP; f++) frames.push(makeFrame(number++, rand));

      // The strip has to be wider than the screen to loop seamlessly,
      // so the set of frames is repeated until it is, then doubled.
      const sets = Math.max(1, Math.ceil(2600 / (FRAMES_PER_STRIP * 230)));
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
    }
  }

  return { init };
})();
