/*
 * THE COVER (index.html)
 * - On arrival, the poster is "pasted up": the title drops in, then each picture
 *   lands on the poster one after another, and the drawing of you two goes on last.
 * - "enter" plays the poster out and opens the main site (site.html).
 * - Your note comes from content/notes.js (NOTES.cover), written in edit mode (?edit).
 */
(function () {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  Stars.init();

  const pieces = [...document.querySelectorAll(".piece:not(.centre)")];
  const centre = document.querySelector(".piece.centre");
  const enter = document.getElementById("enter");
  const door = document.getElementById("cover-door");
  const editing = new URLSearchParams(location.search).has("edit");

  // The password: until it's typed on this device, the password box sits where
  // the enter ticket is. Once it's right, your note appears and so does "enter".
  enter.hidden = true;
  Lock.ready({ mount: door, editing }).then(async () => {
    const wasAsked = !!door.dataset.asked;
    await Store.connect(); // your note as saved online (edit mode on the live site)
    Notes.init();
    enter.hidden = false;
    if (wasAsked && window.gsap && !reduced) {
      gsap.from(".cover-note, .enter-ticket", { y: 24, opacity: 0, duration: 0.7, stagger: 0.12, ease: "power3.out" });
    }
  });

  if (window.gsap && !reduced) {
    const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
    tl.from(".poster-sheet", { y: 40, opacity: 0, duration: 0.9 })
      .from(".poster-top", { opacity: 0, duration: 0.5 }, "-=0.4")
      .from(".poster-title", { y: -30, opacity: 0, scale: 1.08, duration: 0.8, ease: "back.out(1.6)" }, "-=0.3")
      // each picture drops onto the poster from a little above, slightly turned
      .from(pieces, {
        opacity: 0,
        y: () => -30 - Math.random() * 40,
        rotate: () => (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 8),
        scale: 1.12,
        duration: 0.6,
        stagger: 0.09,
        ease: "back.out(1.4)",
      }, "-=0.3")
      // and the two of you last, pressed on firmly
      .from(centre, { opacity: 0, scale: 1.25, duration: 0.7, ease: "back.out(1.8)" }, "-=0.15")
      .from(".poster-rule, .cover-note, .cover-door, .enter-ticket", { y: 24, opacity: 0, duration: 0.7, stagger: 0.12 }, "-=0.3");
    // Safety net: if the browser pauses animations (some do for a while), show the finished poster anyway
    setTimeout(() => tl.progress(1), 6000);
  }

  // Enter: the poster lifts away, then the main site opens
  enter.addEventListener("click", (e) => {
    if (!window.gsap || reduced || e.metaKey || e.ctrlKey) return; // let the link work normally
    e.preventDefault();
    const go = () => (location.href = enter.href);
    setTimeout(go, 1500); // in case the animation is paused, still go
    gsap.timeline({ onComplete: go })
      .to(enter, { scale: 0.92, duration: 0.12, ease: "power2.in" })
      .to(enter, { scale: 1, duration: 0.2, ease: "power2.out" })
      .to(".cover > *", { y: -40, opacity: 0, duration: 0.6, stagger: 0.06, ease: "power2.in" }, "-=0.05");
  });

  // Coming back with the browser's back button: show the cover again, not the faded-out one
  window.addEventListener("pageshow", (e) => {
    if (e.persisted && window.gsap) gsap.set(".cover > *, .enter-ticket", { clearProps: "all" });
  });
})();
