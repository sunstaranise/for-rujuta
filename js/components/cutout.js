/*
 * CUT-OUT LETTERS (from the magazine cut-out alphabet inspiration)
 * ----------------------------------------------------------------
 * Turns text into mismatched letters, each on its own scrap of paper,
 * with a different font, colour, size and tilt, and slightly ragged edges.
 * Used in the fortune cookie section (title + the fortune itself).
 *
 * Any element with data-cutout="some text" is converted automatically.
 * A fixed seed keeps the look the same on every visit.
 */
window.Cutout = (function () {
  // Paper colours: Electric palette + the colours of the dark-stars inspiration
  const PAPERS = [
    { bg: "#F6BC3F", ink: "#2E2322" },
    { bg: "#FFE8CE", ink: "#2E2322" },
    { bg: "#5C30FF", ink: "#FFE8CE" },
    { bg: "#5A8DCF", ink: "#FFE8CE" },
    { bg: "#8EB6A3", ink: "#2E2322" },
    { bg: "#DC9560", ink: "#2E2322" },
    { bg: "#ED5A5A", ink: "#FFE8CE" },
    { bg: "#FDF3E0", ink: "#5C30FF" },
    { bg: "#2E2322", ink: "#F6BC3F" },
  ];

  const FONTS = [
    { family: '"Bodoni Moda", serif', weight: 900 },
    { family: '"Bodoni Moda", serif', weight: 400, style: "italic" },
    { family: '"Anton", sans-serif', weight: 400 },
    { family: '"Shrikhand", cursive', weight: 400 },
    { family: '"Londrina Solid", sans-serif', weight: 900 },
    { family: '"Ultra", serif', weight: 400 },
    { family: '"Josefin Sans", sans-serif', weight: 600 },
    { family: '"Chewy", cursive', weight: 400 },
    { family: '"Courier New", monospace', weight: 700 },
  ];

  // A slightly irregular four-sided shape, like a scrap cut with scissors
  function raggedClip(rand) {
    const j = () => (rand() * 9).toFixed(1);
    return `polygon(${j()}% ${j()}%, ${100 - j()}% ${j()}%, ${100 - j()}% ${100 - j()}%, ${j()}% ${100 - j()}%)`;
  }

  function render(el, text, seed) {
    const rand = RandomUtils.seeded(seed);
    el.textContent = "";
    el.setAttribute("aria-label", text);
    el.classList.add("cutout-text");

    text.split(" ").forEach((word, w) => {
      const wordEl = document.createElement("span");
      wordEl.className = "cutout-word";
      wordEl.setAttribute("aria-hidden", "true");

      for (const ch of word) {
        const paper = PAPERS[Math.floor(rand() * PAPERS.length)];
        const font = FONTS[Math.floor(rand() * FONTS.length)];
        const letter = document.createElement("span");
        letter.className = "cutout-letter";
        letter.textContent = rand() > 0.45 ? ch.toUpperCase() : ch.toLowerCase();
        letter.style.background = paper.bg;
        letter.style.color = paper.ink;
        letter.style.fontFamily = font.family;
        letter.style.fontWeight = font.weight;
        if (font.style) letter.style.fontStyle = font.style;
        letter.style.fontSize = (0.8 + rand() * 0.45).toFixed(2) + "em";
        letter.style.rotate = (rand() * 14 - 7).toFixed(1) + "deg";
        letter.style.translate = `0 ${(rand() * 0.12 - 0.06).toFixed(2)}em`;
        letter.style.clipPath = raggedClip(rand);
        wordEl.appendChild(letter);
      }
      el.appendChild(wordEl);
    });
  }

  function init() {
    document.querySelectorAll("[data-cutout]").forEach((el, i) => {
      render(el, el.dataset.cutout, 700 + i * 41);
    });
  }

  return { init, render };
})();
