/*
 * SECTION 6: LITTLE BY LITTLE
 * Every day Rujuta writes a little about her goal and seals it.
 * Sealing folds the page into a little paper chit that drops into the glass jar,
 * and the jar's count adds up by one. Day by day, the jar fills.
 * She can't read the old entries until her birthday (8 October):
 * that day the jar opens and every entry is shown, oldest first.
 *
 * She can change today's entry until midnight (IST). After that it's sealed for good.
 *
 * Saving: through js/utils/store.js. Online, her phone and laptop share one jar,
 * only she can read her own entries, and the database itself refuses changes
 * to any day but today (India time).
 */
window.GoalsSection = (function () {
  const CHIT_COLOURS = ["#FFE8CE", "#FFE8CE", "#F6BC3F", "#E63C23", "#FFE8CE", "#5C30FF"];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  // The jar's outline (drawing grid 260 x 340)
  const JAR = "M80 52 L80 66 C 80 80, 24 88, 24 132 L 24 300 C 24 322, 40 332, 62 332 L 198 332 C 220 332, 236 322, 236 300 L 236 132 C 236 88, 180 80, 180 66 L 180 52 Z";
  const CHIT_W = 18;
  const CHIT_H = 11;

  let entries = {};
  let els = {};

  // ---------- saving ----------
  async function save(key, text) {
    const ok = await Store.saveGoal(key, text);
    if (!ok) alert(Store.enabled ? "Couldn't save today's entry. Check the internet and try again." : "Couldn't save on this device.");
    return ok;
  }

  // ---------- dates ----------
  function todayKey() {
    const t = TimeUtils.todayIST();
    return `${t.year}-${String(t.month).padStart(2, "0")}-${String(t.day).padStart(2, "0")}`;
  }

  function prettyDate(key, withWeekday) {
    const [y, m, d] = key.split("-").map(Number);
    const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
    return `${withWeekday ? weekday + ", " : ""}${d} ${MONTHS[m - 1]}${withWeekday ? "" : " " + y}`;
  }

  // ---------- the jar ----------
  // Where chit number i rests in the pile: rows from the bottom up, slightly jumbled.
  // Seeded per chit, so the pile looks the same on every visit.
  function slot(i) {
    const rand = RandomUtils.seeded(5000 + i * 7);
    const cols = 12;
    const row = Math.floor(i / cols);
    const col = i % cols;
    return {
      x: 38 + col * 16 + (row % 2 ? 8 : 0) + (rand() - 0.5) * 5,
      y: 324 - row * 9.5 + (rand() - 0.5) * 3,
      rot: Math.round((rand() - 0.5) * 60),
      colour: CHIT_COLOURS[Math.floor(rand() * CHIT_COLOURS.length)],
    };
  }

  function chitSvg(i) {
    const s = slot(i);
    return `<g transform="translate(${s.x.toFixed(1)} ${s.y.toFixed(1)}) rotate(${s.rot})">
      <rect x="${-CHIT_W / 2}" y="${-CHIT_H / 2}" width="${CHIT_W}" height="${CHIT_H}" rx="2" fill="${s.colour}" stroke="#1B0E4D" stroke-width="1.2"/>
      <path d="M${-CHIT_W / 2} 0 L ${CHIT_W / 2} 0" stroke="#1B0E4D" stroke-width="1" opacity="0.3"/>
    </g>`;
  }

  function drawJar() {
    const count = Object.keys(entries).length;
    let chits = "";
    for (let i = 0; i < count; i++) chits += chitSvg(i);

    els.jar.innerHTML = `
      <defs><clipPath id="jar-inside"><path d="${JAR}"/></clipPath></defs>
      <path d="${JAR}" fill="rgba(255, 232, 206, 0.07)"/>
      <g clip-path="url(#jar-inside)" id="jar-chits">${chits}</g>
      <path d="${JAR}" fill="none" stroke="#FFE8CE" stroke-width="4" stroke-opacity="0.75" stroke-linejoin="round"/>
      <path d="M42 146 C 40 200, 40 250, 42 296" stroke="#ffffff" stroke-width="9" stroke-linecap="round" fill="none" opacity="0.22"/>
      <path d="M58 150 L 58 190" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.18"/>
      <rect x="74" y="48" width="112" height="10" rx="4" fill="#FFE8CE" opacity="0.5"/>
      <g class="jar-lid" id="jar-lid">
        <rect x="66" y="16" width="128" height="36" rx="7" fill="#E63C23" stroke="#1B0E4D" stroke-width="3"/>
        <path d="M80 22 L80 46 M94 22 L94 46 M108 22 L108 46 M122 22 L122 46 M136 22 L136 46 M150 22 L150 46 M164 22 L164 46 M178 22 L178 46"
          stroke="#1B0E4D" stroke-width="2.5" opacity="0.35"/>
        <rect x="70" y="19" width="120" height="6" rx="3" fill="#ffffff" opacity="0.25"/>
      </g>`;

    setCount(count);
    const opens = new Date(TimeUtils.nextBirthday() + 6 * 3600 * 1000); // a moment safely inside that IST day
    els.opens.textContent = `opens on 8 October ${opens.getUTCFullYear()}`;
  }

  function setCount(n) {
    els.countNum.textContent = n;
    els.countLabel.textContent = n === 1 ? "day written" : "days written";
  }

  // ---------- writing ----------
  function showToday() {
    const key = todayKey();
    els.date.textContent = prettyDate(key, true);
    els.text.value = entries[key] || "";
    els.seal.textContent = entries[key] ? "update" : "seal it";
  }

  // Jar-drawing coordinates -> position on screen
  function toScreen(x, y) {
    const r = els.jar.getBoundingClientRect();
    const k = r.width / 260;
    return { x: r.left + x * k, y: r.top + y * k, k };
  }

  /*
   * The sealing animation:
   *  1. the page folds in half, then in half again, into a small chit
   *  2. the jar's lid pops up
   *  3. the chit arcs over and drops into the jar, onto the pile
   *  4. the lid closes, the jar wobbles, and the count adds up: +1
   */
  async function sealAnimation(index) {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!window.gsap || reduced) {
      drawJar();
      return;
    }

    const page = els.text.getBoundingClientRect();
    const target = slot(index);
    const mouth = toScreen(130, 30);
    const rest = toScreen(target.x, target.y);
    const chitW = CHIT_W * rest.k;
    const chitH = CHIT_H * rest.k;

    const chit = document.createElement("div");
    chit.className = "goal-chit-fly";
    document.body.appendChild(chit);
    gsap.set(chit, { left: page.left, top: page.top, width: page.width, height: page.height, backgroundColor: "#FFE8CE" });

    const lid = document.getElementById("jar-lid");
    const tl = gsap.timeline();
    tl.to(els.text, { opacity: 0, duration: 0.2 })
      // fold, fold, fold
      .to(chit, { height: page.height / 2, top: page.top + page.height / 4, duration: 0.28, ease: "power2.in" })
      .to(chit, { width: page.width / 2, left: page.left + page.width / 4, duration: 0.28, ease: "power2.in" })
      .to(chit, {
        width: chitW * 2.2,
        height: chitH * 2.2,
        left: page.left + page.width / 2 - chitW * 1.1,
        top: page.top + page.height / 2 - chitH * 1.1,
        backgroundColor: target.colour,
        borderRadius: 3,
        duration: 0.3,
        ease: "power2.inOut",
      })
      // lid pops up
      .to(lid, { y: -46, rotation: -14, svgOrigin: "66 52", duration: 0.35, ease: "back.out(2)" }, "-=0.1")
      // arc over to the jar's mouth
      .to(chit, { left: mouth.x - chitW * 1.1, duration: 0.7, ease: "power1.inOut" })
      .to(chit, { top: Math.min(page.top, mouth.y) - 90, duration: 0.35, ease: "power2.out", rotation: 180 }, "<")
      .to(chit, { top: mouth.y - chitH * 1.1, duration: 0.35, ease: "power2.in", rotation: 360 }, ">")
      // drop onto the pile, shrinking to its real size
      .to(chit, {
        left: rest.x - chitW / 2,
        top: rest.y - chitH / 2,
        width: chitW,
        height: chitH,
        rotation: 360 + target.rot,
        duration: 0.6,
        ease: "bounce.out",
      })
      .add(() => {
        document.getElementById("jar-chits").insertAdjacentHTML("beforeend", chitSvg(index));
        chit.remove();
      })
      // lid closes, jar wobbles
      .to(lid, { y: 0, rotation: 0, svgOrigin: "66 52", duration: 0.3, ease: "power2.in" })
      .to(els.jar, { keyframes: { rotation: [0, -4, 3, -1.5, 0] }, duration: 0.7, ease: "power1.inOut", transformOrigin: "50% 100%" })
      .set(els.text, { opacity: 1 });

    await tl.then();
    countUp(index + 1);
  }

  // The count adds up: the number rolls to the new total, with a little "+1"
  function countUp(n) {
    const plus = document.createElement("span");
    plus.className = "goal-plus";
    plus.textContent = "+1";
    els.count.appendChild(plus);
    const counter = { v: n - 1 };
    gsap
      .timeline({ onComplete: () => plus.remove() })
      .fromTo(plus, { y: 0, opacity: 0 }, { y: -36, opacity: 1, duration: 0.5, ease: "power2.out" })
      .to(counter, {
        v: n,
        duration: 0.4,
        onUpdate: () => (els.countNum.textContent = Math.round(counter.v)),
        onComplete: () => setCount(n),
      }, "<")
      .fromTo(els.countNum, { scale: 1 }, { scale: 1.5, duration: 0.18, yoyo: true, repeat: 1, ease: "power2.out" }, "<")
      .to(plus, { opacity: 0, y: -56, duration: 0.4 }, "+=0.3");
  }

  async function onSubmit(e) {
    e.preventDefault();
    const text = els.text.value.trim();
    if (!text) {
      // nothing written: the card gives a little shake
      if (window.gsap) gsap.fromTo(els.form, { x: 0 }, { keyframes: { x: [0, -8, 8, -5, 5, 0] }, duration: 0.4 });
      return;
    }
    const key = todayKey();
    const isNew = !entries[key];
    els.seal.disabled = true;
    const ok = await save(key, text);
    els.seal.disabled = false;
    if (!ok) return;
    entries[key] = text;
    if (isNew) {
      els.seal.disabled = true;
      await sealAnimation(Object.keys(entries).length - 1);
      els.seal.disabled = false;
    }
    showToday();
  }

  // ---------- the birthday reveal ----------
  function showReveal() {
    const keys = Object.keys(entries).sort();
    const line = (window.NOTES && window.NOTES.birthdayReveal) || "";
    els.revealIntro.textContent = line;
    els.revealIntro.hidden = !line;
    els.entries.innerHTML = "";
    keys.forEach((key, i) => {
      const card = document.createElement("article");
      card.className = "goal-entry";
      card.style.setProperty("--tilt", (((i * 37) % 7) - 3) * 0.6 + "deg");
      card.innerHTML = `<p class="goal-entry-day"></p><p class="goal-entry-date"></p><p class="goal-entry-text"></p>`;
      card.querySelector(".goal-entry-day").textContent = `day ${i + 1}`;
      card.querySelector(".goal-entry-date").textContent = prettyDate(key, false);
      card.querySelector(".goal-entry-text").textContent = entries[key];
      els.entries.appendChild(card);
    });
  }

  function init() {
    els = {
      write: document.getElementById("goals-write-mode"),
      reveal: document.getElementById("goals-reveal-mode"),
      form: document.getElementById("goal-form"),
      date: document.getElementById("goal-date"),
      text: document.getElementById("goal-text"),
      seal: document.getElementById("goal-seal"),
      jar: document.getElementById("goal-jar"),
      count: document.getElementById("goal-count"),
      countNum: document.getElementById("goal-count-num"),
      countLabel: document.getElementById("goal-count-label"),
      opens: document.getElementById("goal-opens"),
      revealIntro: document.getElementById("goals-reveal-intro"),
      entries: document.getElementById("goals-entries"),
    };
    entries = Store.getGoals();

    const birthday = TimeUtils.isBirthdayToday();
    els.write.hidden = birthday;
    els.reveal.hidden = !birthday;
    if (birthday) {
      showReveal();
    } else {
      showToday();
      drawJar();
      els.form.addEventListener("submit", onSubmit);
    }
  }

  return { init };
})();
