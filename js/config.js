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
  // Shared with her on 6 December 2026, so that's day 1.
  launchDate: "2026-12-06",

  // Shuffle seeds: any number. Changing one changes the random order
  // of fortunes or songs (only change before launch!).
  fortuneSeed: 8102026,
  songSeed: 1082026,

  // ONLINE STORAGE (Supabase): her wall, jar and songs, and your notes and photos,
  // shared between you and saved safely. Everything is scrambled with the password
  // before it goes there. This key is meant to be public (never put the secret key here):
  // the database's own rules (supabase/setup.sql) decide who can get in.
  supabase: {
    url: "https://xrkkazqzidwpdtyvezaj.supabase.co",
    anonKey: "sb_publishable_LHqEvqYSFS-rd_x6tAoJxg_MbSCGtAO",
  },
};
