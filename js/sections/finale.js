/*
 * THE END OF THE PAGE: two cats
 * A black cat and an orange cat sitting side by side, their tails curling
 * into a heart between them, little hearts floating up. Your line underneath.
 * Drawn in code (SVG), in the same style as the peeking cats (js/components/cats.js).
 */
window.FinaleSection = (function () {
  const LINE = "#2a1f1c";
  const BLACK = { fur: "#232026", shade: "#0F0D10", eyes: "#F0C33C", whisker: "#bdb3a8", chest: null, line: "#6a6272" };
  const ORANGE = { fur: "#E08A3C", shade: "#A95A1E", eyes: "#8DB255", whisker: LINE, chest: "#F6D7A8", tabby: true, line: LINE };

  // ---------- one head, drawn on the cats' 200-wide grid (centre x = 100) ----------
  function mirror(svg) {
    return `<g transform="translate(200 0) scale(-1 1)">${svg}</g>`;
  }

  function head(b, eyesOpen) {
    const ear = `<path d="M50 84 L 46 24 L 94 58 Z" fill="${b.fur}" stroke="${b.line}" stroke-width="3" stroke-linejoin="round"/>
                 <path d="M56 75 L 54 40 L 82 60 Z" fill="#E9A0A0" opacity="0.8"/>`;
    const stripes = b.tabby
      ? `<path d="M88 60 L 92 78 M100 56 L 100 78 M112 60 L 108 78" stroke="${b.shade}" stroke-width="5" stroke-linecap="round"/>
         <path d="M42 102 L 60 106 M44 116 L 60 114" stroke="${b.shade}" stroke-width="5" stroke-linecap="round"/>
         <path d="M158 102 L 140 106 M156 116 L 140 114" stroke="${b.shade}" stroke-width="5" stroke-linecap="round"/>`
      : "";
    const eye = (cx) =>
      eyesOpen
        ? `<g class="finale-eye" style="transform-origin:${cx}px 102px">
             <ellipse cx="${cx}" cy="102" rx="11" ry="12.5" fill="${b.eyes}" stroke="${LINE}" stroke-width="2.5"/>
             <ellipse cx="${cx + 2}" cy="103" rx="4" ry="9" fill="#1b1414"/>
             <circle cx="${cx + 5}" cy="97" r="3" fill="#fff"/>
           </g>`
        : `<path d="M${cx - 10} 106 Q ${cx} 94, ${cx + 10} 106" stroke="${LINE}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
    const whisker = `<path d="M74 126 L 34 120 M74 131 L 32 133" stroke="${b.whisker}" stroke-width="1.6" stroke-linecap="round" opacity="0.6"/>`;
    const muzzle = b.chest ? `<ellipse cx="100" cy="128" rx="27" ry="17" fill="${b.chest}"/>` : "";
    return `${ear}${mirror(ear)}
      <path d="M40 110 C 38 70, 70 52, 100 52 C 130 52, 162 70, 160 110 C 158 145, 130 158, 100 158 C 70 158, 42 145, 40 110 Z" fill="${b.fur}" stroke="${b.line}" stroke-width="3.5"/>
      ${stripes}${muzzle}
      <ellipse cx="66" cy="124" rx="9" ry="5.5" fill="#E98A8A" opacity="0.5"/>
      <ellipse cx="134" cy="124" rx="9" ry="5.5" fill="#E98A8A" opacity="0.5"/>
      ${eye(78)}${eye(122)}
      <path d="M93 119 L 107 119 L 100 127 Z" fill="#D9777F" stroke="${LINE}" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M100 127 Q 100 135, 91 134 M100 127 Q 100 135, 109 134" stroke="${b.chest ? LINE : b.whisker}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      ${whisker}${mirror(whisker)}`;
  }

  // ---------- one sitting cat, centred at x = cx ----------
  function cat(b, cx, tilt, eyesOpen) {
    const body = `<path d="M${cx - 44} 150 C ${cx - 82} 204, ${cx - 76} 292, ${cx} 294 C ${cx + 76} 292, ${cx + 82} 204, ${cx + 44} 150 Z" fill="${b.fur}" stroke="${b.line}" stroke-width="3.5" stroke-linejoin="round"/>`;
    const chest = b.chest ? `<ellipse cx="${cx}" cy="228" rx="25" ry="42" fill="${b.chest}" opacity="0.9"/>` : "";
    const stripes = b.tabby
      ? `<path d="M${cx - 62} 214 q 12 5 20 1 M${cx - 66} 238 q 13 5 22 1 M${cx - 62} 262 q 12 4 20 0
                 M${cx + 62} 214 q -12 5 -20 1 M${cx + 66} 238 q -13 5 -22 1 M${cx + 62} 262 q -12 4 -20 0"
               stroke="${b.shade}" stroke-width="5" fill="none" stroke-linecap="round"/>`
      : "";
    const paw = (x) => `<ellipse cx="${x}" cy="291" rx="17" ry="10" fill="${b.fur}" stroke="${b.line}" stroke-width="3"/>
      <path d="M${x - 6} 287 L ${x - 6} 294 M${x} 286 L ${x} 295 M${x + 6} 287 L ${x + 6} 294" stroke="${b.chest ? LINE : b.whisker}" stroke-width="1.6" stroke-linecap="round" opacity="0.6"/>`;
    return `<g class="finale-cat">
      <g class="finale-body">${body}${chest}${stripes}${paw(cx - 20)}${paw(cx + 20)}</g>
      <g transform="rotate(${tilt} ${cx} 128)"><g transform="translate(${cx - 85} 30) scale(0.85)">${head(b, eyesOpen)}</g></g>
    </g>`;
  }

  // ---------- the tails, meeting in a heart ----------
  function tail(b, d) {
    const rings = b.tabby ? `<path d="${d}" stroke="${b.shade}" stroke-width="13" stroke-dasharray="7 15" fill="none"/>` : "";
    return `<path d="${d}" stroke="${b.line}" stroke-width="20" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${d}" stroke="${b.fur}" stroke-width="13" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${rings}`;
  }

  function drawing() {
    const leftHalf = "M160 292 C 200 302, 228 298, 240 282 C 214 262, 192 238, 196 214 C 200 192, 230 190, 240 214";
    const rightHalf = "M320 292 C 280 302, 252 298, 240 282 C 266 262, 288 238, 284 214 C 280 192, 250 190, 240 214";
    const heart = (x, y, s, cls) =>
      `<path class="${cls}" transform="translate(${x} ${y}) scale(${s})" d="M0 6 C -6 -2, -14 2, -10 9 L 0 18 L 10 9 C 14 2, 6 -2, 0 6 Z" fill="#E86A7A"/>`;
    return `
      <defs>
        <radialGradient id="finale-glow" cx="50%" cy="55%" r="50%">
          <stop offset="0" stop-color="#ffe8ce" stop-opacity="0.2"/>
          <stop offset="1" stop-color="#ffe8ce" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <ellipse cx="240" cy="190" rx="240" ry="150" fill="url(#finale-glow)"/>
      <ellipse cx="240" cy="298" rx="190" ry="12" fill="#000" opacity="0.28"/>
      ${cat(BLACK, 110, 10, true)}
      ${cat(ORANGE, 370, -10, false)}
      ${tail(BLACK, leftHalf)}
      ${tail(ORANGE, rightHalf)}
      <g class="finale-hearts">
        ${heart(240, 120, 1.2, "finale-heart h1")}
        ${heart(224, 140, 0.8, "finale-heart h2")}
        ${heart(258, 146, 0.9, "finale-heart h3")}
      </g>`;
  }

  function init() {
    const svg = document.getElementById("finale-cats");
    const section = document.getElementById("finale");
    if (!svg || !section) return;
    svg.innerHTML = drawing();

    // they come in when she reaches the end
    if (!("IntersectionObserver" in window)) return section.classList.add("is-in");
    const watch = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        section.classList.add("is-in");
        watch.disconnect();
      }
    }, { threshold: 0.25 });
    watch.observe(section);
  }

  return { init };
})();
