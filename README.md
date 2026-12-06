# For Rujuta: birthday website

A single scrolling page with five interactive sections. Plain HTML, CSS and JavaScript: no build tools needed.

## How to open it
Run `python server.py` in this folder, then open http://localhost:5500

## Writing your personal notes
Open http://localhost:5500/site.html?edit, click any dashed box, type, and press **Save** (or Ctrl+S).
Your words are saved into `content/notes.js`.

## The password lock
Your notes and the Darkroom photos are scrambled with a password only you and Rujuta know
(`js/utils/lock.js`). GitHub only ever stores the scrambled versions: `content/notes.js` and
`assets/photos/*.bin` are unreadable without the password. You choose it the first time you
open edit mode; she types it once per device, on the cover. The password is never sent anywhere.

## Online saving (Supabase)
Her wall, saved walls, pictures, jar entries and songs, and your notes and Darkroom photos,
are saved online, scrambled with the password first (`js/utils/store.js`). You see her changes,
she sees yours, and nothing is lost if she clears her browser. The database only answers to a
secret made from the password (`supabase/setup.sql`). Edit mode works on the live site too:
`https://sunstaranise.github.io/for-rujuta/site.html?edit`, and Save puts it on the site straight away.

## Where things live
| Folder / file | What's in it |
|---|---|
| `index.html` | The cover page (the vintage poster): the first thing she sees |
| `site.html` | The main site: every section in order (the cover's "enter" button leads here) |
| `js/config.js` | **Personal settings**: name, birthday, launch date |
| `content/` | Fortunes, songs, and your personal notes (`notes.js`) |
| `css/base.css` | Styles shared by every section |
| `css/sections/` | One file per section: its colours, fonts and layout |
| `js/sections/` | One file per section: what it does |
| `js/components/` | Pieces used everywhere: stars |
| `js/animations.js` | Smooth scrolling, colour blending between sections, scroll animations |
| `js/utils/` | Helpers: IST dates, fixed "random" shuffles |
| `assets/photos/` | Darkroom photos, password-locked (`.bin`) |
| `assets/images/` | Textures, artwork, cute extras (to add) |

## Status
Skeleton only. Fonts are temporary stand-ins; interactions come one section at a time.
