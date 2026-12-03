/*
 * SITE SETTINGS
 * -------------
 * Everything personal that might need changing lives here,
 * so you never have to dig through the rest of the code.
 */
window.SITE_CONFIG = {
  name: "Rujuta",

  // Birthday: month is 1-12 (10 = October)
  birthday: { month: 10, day: 8 },

  // India Standard Time is always UTC+5:30 (India has no daylight saving).
  // All "midnight" moments on the site happen at midnight IST.
  timezoneOffsetMinutes: 330,

  // The day Rujuta first sees the site. This is "day 1" for the daily
  // fortune and the daily song. Format: YYYY-MM-DD.
  // PLACEHOLDER: change this to the real launch date.
  // (Set 10 days in the past for now, so the record shelf has songs to show while we build.)
  launchDate: "2026-11-24",

  // Shuffle seeds: any number. Changing one changes the random order
  // of fortunes or songs (only change before launch!).
  fortuneSeed: 8102026,
  songSeed: 1082026,

  // ONLINE STORAGE (Supabase). Paste the two values from Supabase >
  // Project Settings > API here. Leave them empty to keep everything on this device.
  // The anon key is meant to be public: the database's own rules (supabase/setup.sql)
  // decide who can see and change what.
  supabase: {
    url: "",
    anonKey: "",
  },
};
