/*
 * THE LOGIN GATE
 * --------------
 * Only shown in online mode, and only until she has logged in once on a device
 * (the login is remembered on that device after that).
 * Nothing personal is loaded until the login succeeds: the photos, wall, jar
 * and notes all come from Supabase, which refuses anyone not logged in.
 */
window.Gate = (function () {
  function show() {
    return new Promise((resolve) => {
      document.body.classList.add("is-locked");
      const gate = document.createElement("div");
      gate.className = "gate";
      gate.innerHTML = `
        <form class="gate-card">
          <svg class="gate-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.6 5.6 21.1 7 14l-5.3-5 7.2-.9z"/></svg>
          <label>email<input type="email" name="email" autocomplete="username" required></label>
          <label>password<input type="password" name="password" autocomplete="current-password" required></label>
          <button type="submit">open</button>
          <p class="gate-error" aria-live="polite"></p>
        </form>`;
      document.body.appendChild(gate);
      const form = gate.querySelector("form");
      const error = gate.querySelector(".gate-error");
      const button = gate.querySelector("button");
      form.email.focus();

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        error.textContent = "";
        button.disabled = true;
        try {
          await Store.signIn(form.email.value.trim(), form.password.value);
          gate.classList.add("is-leaving");
          setTimeout(() => gate.remove(), 700);
          document.body.classList.remove("is-locked");
          resolve();
        } catch (err) {
          error.textContent = "that didn't work, try again";
          button.disabled = false;
          form.password.select();
        }
      });
    });
  }

  // Shown if the online data can't be loaded (no internet, for example)
  function fail() {
    const box = document.createElement("div");
    box.className = "gate";
    box.innerHTML = `<div class="gate-card"><p class="gate-error">couldn't load the site. check the internet and refresh.</p></div>`;
    document.body.appendChild(box);
  }

  return { show, fail };
})();
