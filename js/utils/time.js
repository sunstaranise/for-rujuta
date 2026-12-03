/*
 * TIME HELPERS (always in India Standard Time)
 * --------------------------------------------
 * A visitor's phone might be set to any timezone, so we never trust
 * the device's local clock settings. Instead we take the current moment
 * and shift it to IST ourselves.
 */
window.TimeUtils = (function () {
  const cfg = window.SITE_CONFIG;
  const OFFSET_MS = cfg.timezoneOffsetMinutes * 60 * 1000;
  const DAY_MS = 24 * 60 * 60 * 1000;

  // Today's date in IST, as plain numbers: { year, month (1-12), day }
  function todayIST(now = Date.now()) {
    const shifted = new Date(now + OFFSET_MS);
    return {
      year: shifted.getUTCFullYear(),
      month: shifted.getUTCMonth() + 1,
      day: shifted.getUTCDate(),
    };
  }

  // The exact moment of midnight IST on a given date, as a timestamp.
  function midnightIST(year, month, day) {
    return Date.UTC(year, month - 1, day) - OFFSET_MS;
  }

  function isBirthdayToday(now = Date.now()) {
    const t = todayIST(now);
    return t.month === cfg.birthday.month && t.day === cfg.birthday.day;
  }

  // The next birthday that hasn't started yet.
  function nextBirthday(now = Date.now()) {
    const t = todayIST(now);
    const { month, day } = cfg.birthday;
    let target = midnightIST(t.year, month, day);
    if (target <= now) target = midnightIST(t.year + 1, month, day);
    return target;
  }

  // Split a number of milliseconds into days / hours / minutes / seconds.
  function breakdown(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    return {
      days: Math.floor(total / 86400),
      hours: Math.floor((total % 86400) / 3600),
      minutes: Math.floor((total % 3600) / 60),
      seconds: total % 60,
    };
  }

  // How many days since launch? Launch day = 0, the next day = 1, ...
  // Before launch it stays at 0.
  function dayIndex(now = Date.now()) {
    const [y, m, d] = cfg.launchDate.split("-").map(Number);
    const launch = midnightIST(y, m, d);
    const t = todayIST(now);
    const today = midnightIST(t.year, t.month, t.day);
    return Math.max(0, Math.round((today - launch) / DAY_MS));
  }

  return { todayIST, isBirthdayToday, nextBirthday, breakdown, dayIndex };
})();
