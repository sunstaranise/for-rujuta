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
  try {
    // The password: unlocks your notes and the Darkroom photos on this device
    // (asked once per device; she usually types it on the cover)
    await Lock.ready({ editing: new URLSearchParams(location.search).has("edit") });
    // Then the online storage (signs in by itself with the password):
    // her wall, jar and songs, and your notes and photos, shared between you
    await Store.connect();
  } catch (e) {
    console.error(e);
    Gate.fail();
    return;
  }

  // Each part starts on its own: if one file fails to load (a hiccup on GitHub's
  // side, say), everything else, smooth scrolling included, still works.
  const parts = [
    "Stars", "Cutout", "Cats", "IntroSection", "FortuneSection", "FilmSection", "Darkroom",
    "JukeboxSection", "WallSection", "GoalsSection", "FinaleSection",
    "Notes", // personal notes (and edit mode with ?edit)
    "Animations", // smooth scrolling and scroll animations, last
  ];
  for (const name of parts) {
    try {
      const result = window[name].init();
      if (result && result.catch) result.catch((e) => console.error(name, e));
    } catch (e) {
      console.error(`${name} didn't start:`, e);
    }
  }
})();
