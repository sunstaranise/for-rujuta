/*
 * SECTION 2: one fortune per day.
 * The fortunes are shuffled once (fixed seed), then "dealt" one per day
 * from the launch date. Same day = same fortune on every device.
 * After every fortune has been used, a fresh shuffle starts.
 *
 * Tap the cookie -> it trembles, snaps into two halves that fall apart,
 * and the paper slip slides out from between them with the fortune
 * handwritten on it.
 * Once opened, the same fortune stays for the rest of the day (remembered on this device).
 * Coming back later that day, the cookie cracks open again by itself
 * when it scrolls into view, so the animation is never lost.
 */
window.FortuneSection = (function () {
  const cfg = window.SITE_CONFIG;
  const STORAGE_KEY = "fortune-opened-day";

  function todaysFortune() {
    const list = window.FORTUNES;
    const day = TimeUtils.dayIndex();
    const cycle = Math.floor(day / list.length); // which pass through the deck
    const order = RandomUtils.shuffledOrder(list.length, cfg.fortuneSeed + cycle);
    return list[order[day % list.length]];
  }

  function todayKey() {
    const t = TimeUtils.todayIST();
    return `${t.year}-${t.month}-${t.day}`;
  }

  function init() {
    const cookie = document.getElementById("cookie");
    const left = cookie.querySelector(".cookie-left");
    const right = cookie.querySelector(".cookie-right");
    const slip = document.getElementById("fortune-slip");
    const hint = document.getElementById("fortune-hint");

    document.getElementById("fortune-text").textContent = todaysFortune();

    // GSAP takes over the slip's position/size from the CSS starting state
    if (window.gsap) {
      gsap.set(slip, { xPercent: -50, yPercent: -50, scaleX: 0.15, scaleY: 0.6, opacity: 0 });
    }

    function showOpen(animate) {
      if (cookie.classList.contains("is-open")) return;
      cookie.classList.add("is-open");
      cookie.setAttribute("aria-label", "Today's fortune cookie, opened");
      slip.classList.add("is-out");
      hint.textContent = "a new one tomorrow";

      const opened = {
        left: { rotation: -32, x: "-38%", y: "18%" },
        right: { rotation: 32, x: "38%", y: "18%" },
        slip: { opacity: 1, scaleX: 1, scaleY: 1, y: -50, rotation: -2 },
      };

      if (!window.gsap) {
        document.body.classList.add("no-motion");
        return;
      }
      if (!animate) {
        gsap.set(left, opened.left);
        gsap.set(right, opened.right);
        gsap.set(slip, opened.slip);
        return;
      }

      gsap.timeline()
        // a nervous little tremble before it gives way
        .to(cookie, { x: 3, duration: 0.05, repeat: 7, yoyo: true, ease: "none" })
        .set(cookie, { x: 0 })
        // snap: the halves split and fall apart
        .to(left, { ...opened.left, duration: 0.9, ease: "power3.out" })
        .to(right, { ...opened.right, duration: 0.9, ease: "power3.out" }, "<")
        // the slip slides out from between them and unfurls
        .to(slip, { ...opened.slip, duration: 1.1, ease: "power2.out" }, "-=0.65");
    }

    if (localStorage.getItem(STORAGE_KEY) === todayKey()) {
      // Wait until the cookie is actually on screen, then crack it open
      if (window.gsap && "IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const watcher = new IntersectionObserver((seen) => {
          if (!seen[0].isIntersecting) return;
          watcher.disconnect();
          setTimeout(() => showOpen(true), 300);
        }, { threshold: 0.6 });
        watcher.observe(cookie);
      } else {
        showOpen(false);
      }
    }

    cookie.addEventListener("click", () => {
      if (cookie.classList.contains("is-open")) return;
      localStorage.setItem(STORAGE_KEY, todayKey());
      showOpen(true);
    });
  }

  return { init, todaysFortune };
})();
