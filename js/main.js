/*
 * MAIN: starts every part of the page, in order.
 * 1. Online mode: log in (if needed) and load the saved wall, jar, photos and notes.
 * 2. Build every section.
 * 3. Animations go last, because they animate things the sections create.
 */

// Always start at the very top, so the experience begins with the countdown
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
window.scrollTo(0, 0);

(async function start() {
  // Online storage is set up but its library didn't load (no internet?): stop safely
  if (Store.configured && !Store.enabled) {
    Gate.fail();
    return;
  }
  try {
    await Store.init();
    if (Store.needsLogin()) await Gate.show();
    await Store.preload();
    // The password: unlocks your notes and the Darkroom photos on this device
    // (asked once per device; she usually types it on the cover)
    await Lock.ready({ editing: new URLSearchParams(location.search).has("edit") });
  } catch (e) {
    console.error(e);
    Gate.fail();
    return;
  }

  Stars.init();
  Cutout.init();
  Cats.init();
  IntroSection.init();
  FortuneSection.init();
  FilmSection.init();
  Darkroom.init();
  JukeboxSection.init();
  WallSection.init();
  GoalsSection.init();
  Notes.init(); // personal notes (and edit mode with ?edit)
  Animations.init();
})();
