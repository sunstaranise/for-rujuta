/*
 * PEEKING CATS
 * ------------
 * Every element with data-cat="<section>" becomes a note card with a cat
 * peeking over its top edge, busy with an activity that fits the section:
 *   intro   -> napping (waiting for the big day)
 *   fortune -> snacking on a tiny fortune cookie
 *   film    -> taking a photo
 *   jukebox -> listening to music on silver headphones
 *   wall    -> painting
 *
 * The breeds are shuffled on every visit, so each section gets a different
 * cat each time. Tapping a cat makes it duck behind the card and a new breed pops up.
 *
 * The cats are drawn in code (SVG), so no image files are needed.
 * Drawing grid: 200 wide x 180 tall. The top edge of the note card is at y = 168:
 * the cat's head is clipped there (so it looks like it's behind the card),
 * while the paws and props are drawn over the card's edge.
 */
window.Cats = (function () {
  const LINE = "#2a1f1c"; // outline colour for every cat

  const BREEDS = [
    { name: "orange tabby", fur: "#E08A3C", shade: "#A95A1E", muzzle: "#F6D7A8", eyes: "#8DB255", pattern: "tabby" },
    { name: "tuxedo", fur: "#26222A", shade: "#121014", muzzle: "#F7F2EA", paw: "#F7F2EA", eyes: "#E8C547", pattern: "tuxedo" },
    { name: "siamese", fur: "#F1E3CC", shade: "#5A3E30", muzzle: null, eyes: "#5B9BD5", pattern: "points" },
    { name: "calico", fur: "#FBF4EA", shade: "#2B2526", muzzle: "#FBF4EA", eyes: "#C9A23A", pattern: "calico" },
    { name: "british shorthair", fur: "#8C97A6", shade: "#66707E", muzzle: "#A3ADBA", eyes: "#E39B3B", pattern: "solid", cheeks: true },
    { name: "scottish fold", fur: "#CDB79A", shade: "#9C8466", muzzle: "#EDE0CC", eyes: "#C98B3A", pattern: "tabby", ears: "fold" },
    { name: "sphynx", fur: "#E9B8A8", shade: "#C08877", muzzle: "#F2CDBF", eyes: "#9CC46A", pattern: "wrinkles", ears: "big" },
    { name: "persian", fur: "#F7F2EA", shade: "#C9BFB1", muzzle: "#FFFFFF", eyes: "#4F8FCB", pattern: "solid", fluff: true },
    { name: "black cat", fur: "#232026", shade: "#0F0D10", muzzle: "#2F2B33", eyes: "#F0C33C", pattern: "solid" },
    { name: "russian blue", fur: "#6F7E8E", shade: "#56636F", muzzle: "#7F8D9C", eyes: "#7BC47F", pattern: "solid", ears: "big" },
    { name: "maine coon", fur: "#8A6A4A", shade: "#4E3826", muzzle: "#E8D8C0", eyes: "#D9A13A", pattern: "tabby", ears: "tufts", fluff: true },
    { name: "bengal", fur: "#D9A35B", shade: "#6B4423", muzzle: "#F3DDB4", eyes: "#7DAE4C", pattern: "spots" },
  ];

  const ACTIVITIES = {
    intro: "napping",
    fortune: "snacking",
    film: "taking a photo",
    jukebox: "listening",
    wall: "painting",
    goals: "writing",
  };

  let uid = 0;

  // ---------- drawing helpers ----------
  const HEAD = "M40 110 C 38 70, 70 52, 100 52 C 130 52, 162 70, 160 110 C 158 145, 130 158, 100 158 C 70 158, 42 145, 40 110 Z";

  function mirror(svg) {
    return `<g transform="translate(200 0) scale(-1 1)">${svg}</g>`;
  }

  function ears(b) {
    const innerPink = b.pattern === "points" ? b.shade : "#E9A0A0";
    const earFill = b.pattern === "points" ? b.shade : b.fur;
    let one;
    if (b.ears === "fold") {
      one = `<path d="M54 74 C 54 52, 76 46, 90 58 C 80 62, 66 66, 54 74 Z" fill="${earFill}" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/>`;
    } else if (b.ears === "big") {
      one = `<path d="M48 88 L 34 8 L 98 56 Z" fill="${earFill}" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/>
             <path d="M55 78 L 46 28 L 84 58 Z" fill="${innerPink}" opacity="0.8"/>`;
    } else {
      one = `<path d="M50 84 L 46 24 L 94 58 Z" fill="${earFill}" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/>
             <path d="M56 75 L 54 40 L 82 60 Z" fill="${innerPink}" opacity="0.8"/>`;
      if (b.ears === "tufts") {
        one += `<path d="M46 24 L 42 8 M46 24 L 52 10" stroke="${b.shade}" stroke-width="3" stroke-linecap="round"/>`;
      }
    }
    // the calico's ears match its patches
    if (b.pattern === "calico") {
      return one.replace(`fill="${b.fur}"`, `fill="#E08A3C"`) + mirror(one.replace(`fill="${b.fur}"`, `fill="#2B2526"`));
    }
    return one + mirror(one);
  }

  function fluff(b) {
    if (!b.fluff) return "";
    const one = `<path d="M50 100 L 26 112 L 42 118 L 26 132 L 48 132 L 38 148 L 62 140 Z" fill="${b.fur}" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/>`;
    return one + mirror(one);
  }

  function pattern(b, clipId) {
    let inner = "";
    switch (b.pattern) {
      case "tabby":
        inner = `<path d="M88 60 L 92 80 M100 56 L 100 80 M112 60 L 108 80" stroke="${b.shade}" stroke-width="5" stroke-linecap="round" fill="none"/>
                 <path d="M40 102 L 60 106 M42 116 L 60 114" stroke="${b.shade}" stroke-width="5" stroke-linecap="round"/>
                 <path d="M160 102 L 140 106 M158 116 L 140 114" stroke="${b.shade}" stroke-width="5" stroke-linecap="round"/>`;
        break;
      case "points":
        inner = `<ellipse cx="100" cy="116" rx="44" ry="36" fill="${b.shade}" opacity="0.85"/>`;
        break;
      case "calico":
        inner = `<path d="M30 120 C 30 70, 60 46, 96 50 C 92 78, 74 100, 34 128 Z" fill="#E08A3C"/>
                 <path d="M104 48 C 134 48, 170 64, 170 104 C 146 98, 120 82, 104 48 Z" fill="#2B2526"/>`;
        break;
      case "spots":
        inner = [[80, 72, 4], [96, 64, 3], [116, 68, 4], [126, 82, 3], [70, 86, 3], [56, 110, 3.5], [144, 108, 3.5], [134, 94, 3], [62, 132, 3], [138, 134, 3]]
          .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${b.shade}"/>`)
          .join("");
        break;
      case "wrinkles":
        inner = `<path d="M84 68 Q 100 62 116 68 M88 77 Q 100 72 112 77" stroke="${b.shade}" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
        break;
    }
    return inner ? `<g clip-path="url(#${clipId})">${inner}</g>` : "";
  }

  function eyes(b, mode) {
    const one = (cx, m) => {
      if (m === "sleep") return `<path d="M${cx - 11} 102 Q ${cx} 111, ${cx + 11} 102" stroke="${LINE}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
      if (m === "happy") return `<path d="M${cx - 10} 106 Q ${cx} 94, ${cx + 10} 106" stroke="${LINE}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
      return `<g class="cat-eye">
        <ellipse cx="${cx}" cy="102" rx="11" ry="12.5" fill="${b.eyes}" stroke="${LINE}" stroke-width="2.5"/>
        <ellipse cx="${cx}" cy="103" rx="4" ry="9" fill="#1b1414"/>
        <circle cx="${cx + 3.5}" cy="97" r="3" fill="#fff"/>
      </g>`;
    };
    if (mode === "wink") return one(78, "sleep") + one(122, "open");
    return one(78, mode) + one(122, mode);
  }

  function face(b, opts) {
    const muzzle = b.muzzle ? `<ellipse cx="100" cy="128" rx="27" ry="17" fill="${b.muzzle}"/>` : "";
    const cheeks = b.cheeks ? `<ellipse cx="66" cy="128" rx="16" ry="12" fill="${b.fur}" opacity="0.9"/><ellipse cx="134" cy="128" rx="16" ry="12" fill="${b.fur}" opacity="0.9"/>` : "";
    const tongue = opts.tongue ? `<path d="M96 133 Q 100 143 104 133 Z" fill="#E0707A" stroke="${LINE}" stroke-width="1.5"/>` : "";
    const whisker = `<path d="M74 126 L 34 120 M74 131 L 32 133" stroke="${LINE}" stroke-width="1.6" stroke-linecap="round" opacity="0.55"/>`;
    return `${cheeks}${muzzle}
      <ellipse cx="66" cy="124" rx="8" ry="5" fill="#E98A8A" opacity="0.35"/>
      <ellipse cx="134" cy="124" rx="8" ry="5" fill="#E98A8A" opacity="0.35"/>
      ${eyes(b, opts.eyes)}
      <path d="M93 119 L 107 119 L 100 127 Z" fill="#D9777F" stroke="${LINE}" stroke-width="1.5" stroke-linejoin="round"/>
      ${tongue}
      <path d="M100 127 Q 100 135, 91 134 M100 127 Q 100 135, 109 134" stroke="${LINE}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      ${whisker}${mirror(whisker)}`;
  }

  function paw(b, cx, cy, rot = 0) {
    const fill = b.paw || (b.pattern === "points" ? b.shade : b.fur);
    return `<g transform="rotate(${rot} ${cx} ${cy})">
      <ellipse cx="${cx}" cy="${cy}" rx="17" ry="11" fill="${fill}" stroke="${LINE}" stroke-width="3"/>
      <path d="M${cx - 6} ${cy - 3} L ${cx - 6} ${cy + 5} M${cx} ${cy - 4} L ${cx} ${cy + 6} M${cx + 6} ${cy - 3} L ${cx + 6} ${cy + 5}" stroke="${LINE}" stroke-width="1.6" stroke-linecap="round" opacity="0.6"/>
    </g>`;
  }

  const restingPaws = (b) => paw(b, 68, 168) + paw(b, 132, 168);

  // ---------- activities: what's on top of the head, and what's in the paws ----------
  function activity(name, b) {
    switch (name) {
      case "napping":
        return {
          eyes: "sleep",
          head: "",
          above: `<g class="cat-zzz" font-family="Chewy, cursive" fill="#FFF3B0">
              <text x="150" y="52" font-size="18">z</text>
              <text x="164" y="34" font-size="24">z</text>
              <text x="180" y="14" font-size="30">Z</text>
            </g>`,
          front: restingPaws(b),
        };
      case "snacking":
        return {
          eyes: "open",
          head: "",
          front: `<g class="cat-snack">
              <path d="M76 146 C 78 128, 94 122, 100 124 C 106 122, 122 128, 124 146 C 114 152, 104 146, 100 140 C 96 146, 86 152, 76 146 Z" fill="#F6BC3F" stroke="${LINE}" stroke-width="2.5" stroke-linejoin="round"/>
              <path d="M100 126 L 100 140" stroke="#935D27" stroke-width="2" opacity="0.6"/>
              ${paw(b, 78, 150, -30)}${paw(b, 122, 150, 30)}
            </g>
            <g class="cat-crumbs" fill="#C28311">
              <circle cx="92" cy="160" r="2.2"/><circle cx="108" cy="164" r="1.8"/><circle cx="100" cy="158" r="1.5"/>
            </g>`,
        };
      case "taking a photo":
        return {
          eyes: "wink",
          head: "",
          front: `<g class="cat-camera">
              <rect x="112" y="80" width="20" height="10" rx="3" fill="#3a3640" stroke="${LINE}" stroke-width="2.5"/>
              <rect x="94" y="88" width="76" height="46" rx="8" fill="#3a3640" stroke="${LINE}" stroke-width="3"/>
              <rect x="94" y="100" width="76" height="8" fill="#C9CDD3"/>
              <circle cx="128" cy="111" r="17" fill="#C9CDD3" stroke="${LINE}" stroke-width="3"/>
              <circle cx="128" cy="111" r="10" fill="#1b1414"/>
              <circle cx="132" cy="107" r="3" fill="#fff" opacity="0.8"/>
              <rect class="cat-flash" x="150" y="92" width="14" height="7" rx="2" fill="#FFF3B0"/>
              <g class="cat-flash-burst" stroke="#FFF3B0" stroke-width="3" stroke-linecap="round">
                <path d="M172 84 L 184 72 M176 96 L 192 96 M170 76 L 172 62"/>
              </g>
              ${paw(b, 96, 132, -20)}${paw(b, 170, 120, 70)}
            </g>`,
        };
      case "listening":
        return {
          eyes: "happy",
          head: `<path d="M42 100 C 40 26, 160 26, 158 100" stroke="#C9CDD3" stroke-width="9" fill="none" stroke-linecap="round"/>
                 <path d="M42 100 C 40 26, 160 26, 158 100" stroke="#ffffff" stroke-width="2.5" fill="none" opacity="0.6"/>
                 <rect x="26" y="88" width="24" height="40" rx="10" fill="#BA315A" stroke="${LINE}" stroke-width="3"/>
                 <rect x="150" y="88" width="24" height="40" rx="10" fill="#BA315A" stroke="${LINE}" stroke-width="3"/>
                 <rect x="31" y="94" width="5" height="26" rx="2.5" fill="#fff" opacity="0.35"/>`,
          above: `<g class="cat-notes" fill="#FFF3E6" font-family="serif">
              <text class="cat-note-1" x="12" y="54" font-size="26">&#9834;</text>
              <text class="cat-note-2" x="172" y="44" font-size="22">&#9835;</text>
            </g>`,
          front: restingPaws(b),
        };
      case "painting":
        return {
          eyes: "open",
          tongue: true,
          head: `<g transform="rotate(-14 90 54)">
                   <ellipse cx="90" cy="56" rx="38" ry="12" fill="#BA315A" stroke="${LINE}" stroke-width="3"/>
                   <path d="M88 44 L 90 34" stroke="${LINE}" stroke-width="4" stroke-linecap="round"/>
                 </g>`,
          front: `${paw(b, 66, 168)}
            <g class="cat-brush">
              <path d="M150 128 L 178 64" stroke="#935D27" stroke-width="6" stroke-linecap="round"/>
              <path d="M176 70 L 182 56" stroke="#C9CDD3" stroke-width="7"/>
              <ellipse cx="184" cy="50" rx="6" ry="10" fill="#DE7115" stroke="${LINE}" stroke-width="2" transform="rotate(24 184 50)"/>
              ${paw(b, 150, 132, -40)}
            </g>`,
        };
      case "writing":
        return {
          eyes: "open",
          head: "",
          front: `${paw(b, 66, 168)}
            <g class="cat-pencil">
              <path d="M140 172 L 176 104" stroke="#F6BC3F" stroke-width="9" stroke-linecap="butt"/>
              <path d="M140 172 L 176 104" stroke="${LINE}" stroke-width="9" stroke-opacity="0.15" stroke-dasharray="0 3 9 30"/>
              <path d="M176 104 L 182 93" stroke="#E63C23" stroke-width="9"/>
              <path d="M140 172 L 136 180 L 144 176 Z" fill="${LINE}"/>
              ${paw(b, 148, 158, -30)}
            </g>`,
        };
    }
    return { eyes: "open", head: "", front: restingPaws(b) };
  }

  function drawCat(b, activityName) {
    const id = ++uid;
    const headClip = `cat-head-${id}`;
    const cardClip = `cat-card-${id}`;
    const a = activity(activityName, b);
    const shoulders = `<path d="M14 200 C 20 156, 60 138, 100 138 C 140 138, 180 156, 186 200 Z" fill="${b.pattern === "points" ? b.shade : b.fur}" stroke="${LINE}" stroke-width="3"/>`;
    const chest = b.pattern === "tuxedo" ? `<path d="M74 200 C 80 160, 120 160, 126 200 Z" fill="${b.muzzle}"/>` : "";

    return `<svg class="cat-svg" viewBox="0 0 200 180" aria-hidden="true">
      <defs>
        <clipPath id="${headClip}"><path d="${HEAD}"/></clipPath>
        <clipPath id="${cardClip}"><rect x="-40" y="-60" width="280" height="228"/></clipPath>
      </defs>
      <g clip-path="url(#${cardClip})">
        <g class="cat-body">
          ${a.above || ""}
          <g class="cat-head-group">
            ${shoulders}${chest}
            ${ears(b)}
            ${fluff(b)}
            <path d="${HEAD}" fill="${b.fur}" stroke="${LINE}" stroke-width="3"/>
            ${pattern(b, headClip)}
            ${face(b, a)}
            ${a.head}
          </g>
        </g>
      </g>
      <g class="cat-front">${a.front}</g>
    </svg>`;
  }

  // ---------- building the note cards ----------
  let order = [];
  let next = 0;
  function nextBreed() {
    const b = BREEDS[order[next % order.length]];
    next++;
    return b;
  }

  function fill(card, section) {
    const breed = nextBreed();
    const act = ACTIVITIES[section] || "napping";
    card.dataset.activity = act;
    card.querySelector(".cat-stage").innerHTML = drawCat(breed, act);
  }

  // Pop up: the head rises from behind the card with a soft bounce, then the paws grab the edge
  function popUp(card) {
    if (!window.gsap) return;
    const body = card.querySelector(".cat-body");
    const front = card.querySelector(".cat-front");
    gsap.killTweensOf([body, front]);
    return gsap
      .timeline()
      .fromTo(body, { y: 175 }, { y: 0, duration: 0.9, ease: "back.out(1.5)" })
      .fromTo(front, { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: "power2.out" }, "-=0.55");
  }

  function duck(card) {
    if (!window.gsap) return Promise.resolve();
    const body = card.querySelector(".cat-body");
    const front = card.querySelector(".cat-front");
    return gsap
      .timeline()
      .to(front, { y: 26, opacity: 0, duration: 0.25, ease: "power2.in" })
      .to(body, { y: 175, duration: 0.4, ease: "power2.in" }, "-=0.1")
      .then();
  }

  function build(card) {
    const section = card.dataset.cat;
    card.classList.add("cat-note");
    card.innerHTML = `
      <button type="button" class="cat-stage" aria-label="A cat. Tap for a different one."></button>
      <div class="cat-card">
        <p class="cat-text" data-note="cats.${section}"></p>
      </div>`;
    fill(card, section);

    // Tap the cat: it ducks, and a different breed pops up
    card.querySelector(".cat-stage").addEventListener("click", async () => {
      if (card.dataset.busy) return;
      card.dataset.busy = "1";
      await duck(card);
      fill(card, section);
      if (window.gsap) gsap.set(card.querySelector(".cat-body"), { y: 175 });
      await popUp(card);
      delete card.dataset.busy;
    });
  }

  function init() {
    // a fresh breed order on every visit
    order = BREEDS.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    document.querySelectorAll("[data-cat]").forEach(build);
  }

  return { init, popUp };
})();
