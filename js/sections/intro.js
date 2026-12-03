/*
 * SECTION 1: BIRTHDAY INTRODUCTION
 *
 * Every day except 8 October: the countdown. No message, no "Happy Birthday".
 * On 8 October (every year, IST): "Happy Birthday" + the letter.
 *
 * The numbers are "odometers": each digit is a little strip of 0-9
 * that slides up or down to show the right digit, so changes roll smoothly.
 */
window.IntroSection = (function () {
  const countdownMode = document.getElementById("intro-countdown-mode");
  const birthdayMode = document.getElementById("intro-birthday-mode");
  const odometers = {}; // unit name -> list of digit strips
  let mode = null;

  function isBirthday() {
    return TimeUtils.isBirthdayToday();
  }

  function buildOdometer(el) {
    const count = Number(el.dataset.digits);
    const strips = [];
    for (let i = 0; i < count; i++) {
      const digit = document.createElement("span");
      digit.className = "digit";
      const strip = document.createElement("span");
      strip.className = "digit-strip";
      strip.innerHTML = "0123456789".split("").map((n) => `<span>${n}</span>`).join("");
      digit.appendChild(strip);
      el.appendChild(digit);
      strips.push(strip);
    }
    odometers[el.dataset.unit] = { el, strips };
  }

  function setOdometer(unit, value) {
    const { el, strips } = odometers[unit];
    const text = String(value).padStart(strips.length, "0").slice(-strips.length);
    el.setAttribute("aria-label", `${Number(text)} ${unit}`);
    strips.forEach((strip, i) => {
      strip.style.transform = `translateY(-${Number(text[i]) * 10}%)`;
    });
  }

  function renderCountdown() {
    const now = Date.now();
    const t = TimeUtils.breakdown(TimeUtils.nextBirthday(now) - now);
    setOdometer("days", t.days);
    setOdometer("hours", t.hours);
    setOdometer("minutes", t.minutes);
    setOdometer("seconds", t.seconds);
  }

  function update() {
    const next = isBirthday() ? "birthday" : "countdown";
    if (next !== mode) {
      mode = next;
      countdownMode.hidden = mode !== "countdown";
      birthdayMode.hidden = mode !== "birthday";
      document.body.classList.toggle("is-birthday", mode === "birthday");
    }
    if (mode === "countdown") renderCountdown();
  }

  function init() {
    countdownMode.querySelectorAll(".odometer").forEach(buildOdometer);
    update();
    setInterval(update, 1000);
  }

  return { init };
})();
