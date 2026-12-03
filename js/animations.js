/*
 * MOTION (uses GSAP + ScrollTrigger + Lenis)
 * ------------------------------------------
 * Global, for the whole page:
 *   - Lenis smooth scrolling (soft, gliding scroll instead of jumpy steps)
 *   - Colour flow: the page colour blends gradually into each section's colour
 *   - Stars drift at three depths (parallax)
 *
 * Per section: each section gets its OWN kind of motion, designed with it.
 * Sections not yet redesigned have no scroll animation on purpose.
 *
 * If the libraries fail to load, or the device asks for reduced motion,
 * none of this runs and everything simply shows normally.
 */
window.Animations = (function () {
  function init() {
    if (!window.gsap || !window.ScrollTrigger) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

    gsap.registerPlugin(ScrollTrigger);
    colourFlow(); // always on: it's colour, not movement
    if (reduced) return;

    smoothScroll();
    starsParallax();
    intro();
    fortune();
    film();
    jukebox();
    cats();

    // Fonts change the size of things once loaded, so re-measure
    window.addEventListener("load", () => ScrollTrigger.refresh());
  }

  function smoothScroll() {
    if (!window.Lenis) return;
    const lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
    window.lenis = lenis; // so other parts of the page can scroll it
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // The page colour blends from one section's data-bg to the next while you scroll
  function colourFlow() {
    const sections = gsap.utils.toArray(".section[data-bg]");
    if (!sections.length) return;
    gsap.set(document.body, { backgroundColor: sections[0].dataset.bg });

    sections.forEach((section, i) => {
      if (i === 0) return;
      gsap.fromTo(
        document.body,
        { backgroundColor: sections[i - 1].dataset.bg },
        {
          backgroundColor: section.dataset.bg,
          ease: "none",
          immediateRender: false,
          scrollTrigger: { trigger: section, start: "top 85%", end: "top 15%", scrub: true },
        }
      );
    });
  }

  // Near stars move further than far stars
  function starsParallax() {
    document.querySelectorAll(".section").forEach((section) => {
      section.querySelectorAll(".stars").forEach((layer) => {
        const depth = parseFloat(layer.dataset.depth) || 0.2;
        gsap.fromTo(
          layer,
          { y: depth * 300 },
          {
            y: -depth * 300,
            ease: "none",
            scrollTrigger: { trigger: section, start: "top bottom", end: "bottom top", scrub: true },
          }
        );
      });
    });
  }

  /*
   * SECTION 1: calm and elegant.
   * The hairlines draw across, the number rises out of a soft blur,
   * and the script word writes itself on from left to right.
   * Scrolling away, the whole poster gently recedes.
   */
  function intro() {
    const writeOn = { clipPath: "inset(0% 100% 0% 0%)" };
    const written = { clipPath: "inset(0% 0% 0% 0%)", duration: 1.8, ease: "power2.inOut" };

    const tl = gsap.timeline({ delay: 0.15, defaults: { ease: "power3.out" } });
    tl.from(".frame-line", { scaleX: 0, duration: 1.6, ease: "power3.inOut", stagger: 0.15 })
      .from(".corner", { opacity: 0, y: 8, duration: 0.9, stagger: 0.08 }, "-=1.1");

    if (document.body.classList.contains("is-birthday")) {
      tl.from(".bday-happy", { y: 70, opacity: 0, filter: "blur(14px)", duration: 1.6 }, "-=0.9")
        .fromTo(".bday-script", writeOn, written, "-=0.8")
        .from(".bday-name", { opacity: 0, letterSpacing: "1.2em", duration: 1.4 }, "-=0.8")
        .from(".letter", { y: 40, opacity: 0, duration: 1.2 }, "-=0.8");
    } else {
      tl.from(".intro-kicker", { opacity: 0, letterSpacing: "1em", duration: 1.2 }, "-=0.9")
        .from(".intro-hero .odometer", { y: 70, opacity: 0, filter: "blur(14px)", duration: 1.6 }, "-=0.9")
        .fromTo(".intro-script", writeOn, written, "-=0.8")
        .from(".clock-unit", { y: 24, opacity: 0, duration: 1, stagger: 0.12 }, "-=1.2")
        .from(".intro-tag", { opacity: 0, duration: 1.2 }, "-=0.6");
    }

    // Scrolling away: the poster recedes softly
    gsap.to(".intro-inner", {
      scale: 0.9,
      opacity: 0,
      y: -40,
      ease: "none",
      scrollTrigger: { trigger: "#intro", start: "55% center", end: "bottom top", scrub: true },
    });
    gsap.to(".poster-frame", {
      opacity: 0,
      ease: "none",
      scrollTrigger: { trigger: "#intro", start: "60% center", end: "bottom 30%", scrub: true },
    });
  }

  /*
   * SECTION 2: the cut-out letters get stuck down one by one, like a collage being made.
   */
  function fortune() {
    gsap.from("#fortune .section-title .cutout-letter", {
      opacity: 0,
      scale: 1.6,
      rotation: () => gsap.utils.random(-25, 25),
      duration: 0.5,
      ease: "power2.out",
      stagger: 0.05,
      scrollTrigger: { trigger: "#fortune .section-title", start: "top 85%", once: true },
    });
  }

  /*
   * SECTION 3: the five strips unravel across the screen as you scroll,
   * alternating from the left and from the right, and drift sideways with the scroll.
   */
  function film() {
    gsap.utils.toArray(".film-strip").forEach((strip, i) => {
      const fromLeft = i % 2 === 0;
      gsap.fromTo(
        strip,
        { clipPath: fromLeft ? "inset(0% 100% 0% 0%)" : "inset(0% 0% 0% 100%)" },
        {
          clipPath: "inset(0% 0% 0% 0%)",
          ease: "none",
          scrollTrigger: { trigger: strip, start: "top 95%", end: "top 45%", scrub: true },
        }
      );
      gsap.fromTo(
        strip,
        { x: fromLeft ? -60 : 60 },
        {
          x: fromLeft ? 60 : -60,
          ease: "none",
          scrollTrigger: { trigger: "#film", start: "top bottom", end: "bottom top", scrub: true },
        }
      );
    });
  }

  /*
   * SECTION 4: the jukebox "powers on" as it comes into view: the tubes and
   * the light behind it fade up from dark.
   */
  function jukebox() {
    gsap.from([".jb-tubes", ".jb-spotlight"], {
      opacity: 0.1,
      duration: 1.6,
      ease: "power2.inOut",
      stagger: 0.2,
      scrollTrigger: { trigger: ".jukebox", start: "top 75%", toggleActions: "play none none reverse" },
    });
  }

  /*
   * CATS: each cat waits hidden behind its note card, pops up with a soft bounce
   * when the card scrolls into view, and ducks back down if you scroll back above it.
   */
  function cats() {
    document.querySelectorAll(".cat-note").forEach((card) => {
      gsap.set(card.querySelector(".cat-body"), { y: 175 });
      gsap.set(card.querySelector(".cat-front"), { opacity: 0 });
      ScrollTrigger.create({
        trigger: card,
        start: "top 85%",
        onEnter: () => Cats.popUp(card),
        onLeaveBack: () => {
          gsap.to(card.querySelector(".cat-front"), { opacity: 0, y: 26, duration: 0.2 });
          gsap.to(card.querySelector(".cat-body"), { y: 175, duration: 0.4, ease: "power2.in" });
        },
      });
    });
  }

  return { init };
})();
