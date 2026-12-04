# For Rujuta: birthday website

A single scrolling page with five interactive sections. Plain HTML, CSS and JavaScript: no build tools needed.

## How to open it
Run `python server.py` in this folder, then open http://localhost:5500

## Writing your personal notes
Open http://localhost:5500/site.html?edit, click any dashed box, type, and press **Save** (or Ctrl+S).
Your words are saved into `content/notes.js`.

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
| `assets/photos/` | Film roll photos (to add) |
| `assets/images/` | Textures, artwork, cute extras (to add) |

## Status
Skeleton only. Fonts are temporary stand-ins; interactions come one section at a time.
