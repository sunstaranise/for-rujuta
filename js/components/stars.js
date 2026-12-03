/*
 * STARS EVERYWHERE
 * ----------------
 * Every section marked with data-stars gets three layers of stars:
 *   far  = small, faint, moves slowly while scrolling
 *   mid  = medium
 *   near = big, bold, moves fastest
 * Moving at different speeds is what creates the feeling of depth (parallax).
 * Each section picks its own star colours via the CSS variable --star-colors.
 * Positions use a fixed seed, so the stars don't jump around on refresh.
 */
window.Stars = (function () {
  const STAR_PATH =
    "M12 1.5l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.6 5.6 21.1 7 14l-5.3-5 7.2-.9z";

  const LAYERS = [
    { name: "far",  count: 26, min: 8,  max: 14, opacity: 0.55, depth: 0.15 },
    { name: "mid",  count: 16, min: 16, max: 26, opacity: 0.85, depth: 0.35 },
    { name: "near", count: 8,  min: 30, max: 46, opacity: 1,    depth: 0.6 },
  ];

  function colorsFor(section) {
    const raw = getComputedStyle(section).getPropertyValue("--star-colors");
    const list = raw.split(",").map((c) => c.trim()).filter(Boolean);
    return list.length ? list : ["#2f5fd0"];
  }

  // Outline colour for the stars; a section can set --star-stroke: none for clean stars
  function strokeFor(section) {
    return getComputedStyle(section).getPropertyValue("--star-stroke").trim() || "rgba(0,0,0,0.5)";
  }

  function makeLayer(layerDef, colors, rand, stroke) {
    const layer = document.createElement("div");
    layer.className = "stars stars-" + layerDef.name;
    layer.dataset.depth = layerDef.depth;
    layer.setAttribute("aria-hidden", "true");
    layer.style.opacity = layerDef.opacity;

    for (let i = 0; i < layerDef.count; i++) {
      const size = layerDef.min + rand() * (layerDef.max - layerDef.min);
      const color = colors[Math.floor(rand() * colors.length)];
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("width", size);
      svg.setAttribute("height", size);
      svg.style.left = (rand() * 100).toFixed(2) + "%";
      svg.style.top = (rand() * 100).toFixed(2) + "%";
      svg.style.rotate = Math.round(rand() * 60 - 30) + "deg";
      if (rand() < 0.3) {
        svg.classList.add("twinkle");
        svg.style.animationDelay = (rand() * 3).toFixed(2) + "s";
      }
      svg.innerHTML = `<path d="${STAR_PATH}" fill="${color}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>`;
      layer.appendChild(svg);
    }
    return layer;
  }

  function init() {
    document.querySelectorAll("[data-stars]").forEach((section, i) => {
      const rand = RandomUtils.seeded(1000 + i * 77);
      const colors = colorsFor(section);
      const stroke = strokeFor(section);
      // Insert far layer first so near stars are drawn on top
      LAYERS.slice().reverse().forEach((def) => section.prepend(makeLayer(def, colors, rand, stroke)));
    });
  }

  return { init };
})();
