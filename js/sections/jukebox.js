/*
 * SECTION 4: JUKEBOX
 * Songs are shuffled once (fixed seed) and one is unlocked per day.
 * Past songs stay on the record shelf; future songs stay hidden.
 * After all of them are unlocked, the collection simply stays complete.
 *
 * SHUFFLE: the record spins up, the title card flicks through song titles
 * (fast at first, then slowing down like a wheel losing speed), and lands on
 * today's song. The tonearm swings onto the record and the song card appears.
 *
 * RECORD SHELF: every song she has actually revealed (by pressing shuffle on
 * its day), as a record sleeve with its cover art. The shelf stays hidden
 * until her first song. Which days she has opened is saved via Store ("songs"). Tap one to see it again.
 */
window.JukeboxSection = (function () {
  const cfg = window.SITE_CONFIG;
  const SLEEVE_COLOURS = ["#8A2D5A", "#BA315A", "#442761", "#C28311", "#104966", "#A24C1D", "#5C5C1E", "#496C80"];

  let els = {};
  let unlocked = [];
  let opened = []; // day numbers she has revealed

  // All songs unlocked so far, oldest first. The last one is today's.
  function unlockedSongs() {
    const list = window.SONGS;
    const order = RandomUtils.shuffledOrder(list.length, cfg.songSeed);
    const count = Math.min(TimeUtils.dayIndex() + 1, list.length);
    return order.slice(0, count).map((i) => list[i]);
  }

  function showSong(song, dayNumber, isToday) {
    els.kicker.textContent = isToday ? `today's song · day ${dayNumber}` : `day ${dayNumber}`;
    els.title.textContent = song.title;
    els.artist.textContent = song.artist;
    if (song.art) {
      els.art.src = song.art;
      els.art.alt = `cover of ${song.title}`;
    } else {
      els.art.removeAttribute("src");
    }
    if (song.spotify) {
      els.link.href = song.spotify;
      els.link.textContent = "listen on Spotify";
      els.link.classList.remove("is-missing");
    } else {
      els.link.removeAttribute("href");
      els.link.textContent = "Spotify link coming";
      els.link.classList.add("is-missing");
    }

    const wasHidden = els.now.hidden;
    els.now.hidden = false;
    if (window.gsap) {
      gsap.fromTo(
        els.now,
        { opacity: 0, x: wasHidden ? 40 : 0, y: wasHidden ? 0 : 12 },
        { opacity: 1, x: 0, y: 0, duration: 0.8, ease: "power3.out" }
      );
    }

    els.arm.classList.add("playing");
    els.roll.textContent = song.title;

    document.querySelectorAll(".sleeve").forEach((s) => {
      s.classList.toggle("is-selected", Number(s.dataset.day) === dayNumber);
    });
  }

  function shuffle() {
    els.button.disabled = true;
    els.arm.classList.remove("playing");
    els.record.classList.add("fast");

    const today = unlocked[unlocked.length - 1];
    const pool = window.SONGS;
    const steps = 22;
    let step = 0;

    // Each flick waits a bit longer than the last, so it slows to a stop
    const flick = () => {
      if (step < steps) {
        const random = pool[Math.floor(Math.random() * pool.length)];
        els.roll.textContent = random.title;
        if (window.gsap) gsap.fromTo(els.roll, { yPercent: -60, opacity: 0.3 }, { yPercent: 0, opacity: 1, duration: 0.08 });
        step++;
        setTimeout(flick, 40 + step * step * 1.1);
      } else {
        els.roll.textContent = today.title;
        if (window.gsap) gsap.fromTo(els.roll, { yPercent: -60 }, { yPercent: 0, duration: 0.5, ease: "back.out(2)" });
        els.record.classList.remove("fast");
        setTimeout(() => {
          markOpened(unlocked.length);
          showSong(today, unlocked.length, true);
          els.button.disabled = false;
        }, 500);
      }
    };
    flick();
  }

  // You're testing (you came in with your editor password, or the edit page):
  // shuffle still plays, but nothing is saved, so her shelf stays hers
  function isYou() {
    return (window.Lock && Lock.editing) || (window.Store && Store.isEditor) || new URLSearchParams(location.search).has("edit");
  }

  // Today's song goes on the shelf the first time she reveals it
  function markOpened(day) {
    if (isYou()) return;
    if (opened.includes(day)) return;
    opened.push(day);
    Store.set("songs", opened);
    buildShelf();
  }

  function buildShelf() {
    els.shelf.innerHTML = "";
    els.library.hidden = opened.length === 0;
    // newest first
    const days = opened.filter((d) => d <= unlocked.length).sort((a, b) => b - a);
    for (const d of days) {
      const song = unlocked[d - 1];
      const sleeve = document.createElement("button");
      sleeve.type = "button";
      sleeve.className = "sleeve";
      sleeve.dataset.day = d;
      sleeve.style.setProperty("--sleeve", SLEEVE_COLOURS[(d - 1) % SLEEVE_COLOURS.length]);
      if (song.art) sleeve.style.setProperty("--art", `url("${song.art}")`);
      sleeve.setAttribute("aria-label", `Day ${d}: ${song.title} by ${song.artist}`);
      sleeve.innerHTML = `
        <span class="sleeve-day">DAY ${String(d).padStart(3, "0")}</span>
        <span class="sleeve-title"></span>`;
      sleeve.querySelector(".sleeve-title").textContent = song.title;
      sleeve.addEventListener("click", () => showSong(song, d, d === unlocked.length));
      els.shelf.appendChild(sleeve);
    }
  }

  function init() {
    els = {
      record: document.getElementById("jb-record"),
      arm: document.getElementById("jb-arm"),
      roll: document.getElementById("jb-roll"),
      button: document.getElementById("jb-shuffle"),
      day: document.getElementById("jb-day"),
      now: document.getElementById("jb-now"),
      kicker: document.getElementById("jb-now-kicker"),
      title: document.getElementById("jb-now-title"),
      artist: document.getElementById("jb-now-artist"),
      art: document.getElementById("jb-now-art"),
      link: document.getElementById("jb-now-link"),
      shelf: document.getElementById("jb-shelf"),
      library: document.getElementById("jb-library"),
    };

    unlocked = unlockedSongs();
    opened = Store.get("songs") || [];
    els.day.textContent = `day ${unlocked.length} of ${window.SONGS.length}`;
    els.button.addEventListener("click", shuffle);
    buildShelf();
  }

  return { init, unlockedSongs };
})();
