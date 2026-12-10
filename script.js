(() => {
  const root = document.documentElement;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Theme toggle ---------- */
  const toggle = document.getElementById("themeToggle");

  function applyTheme(theme, animate) {
    if (animate) {
      root.classList.add("theme-transition");
      toggle.classList.add("spin");
      clearTimeout(applyTheme.t);
      applyTheme.t = setTimeout(() => {
        root.classList.remove("theme-transition");
        toggle.classList.remove("spin");
      }, 550);
    }
    root.setAttribute("data-theme", theme);
    const dark = theme === "dark";
    toggle.setAttribute("aria-checked", String(dark));
    toggle.setAttribute("aria-label", dark ? "Dark mode on. Switch to light mode" : "Light mode on. Switch to dark mode");
  }

  applyTheme(root.getAttribute("data-theme") || "dark", false);

  toggle.addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(next, true);
    localStorage.setItem("nova-theme", next);
  });

  // Follow OS changes only while the user hasn't chosen explicitly
  matchMedia("(prefers-color-scheme: light)").addEventListener("change", (e) => {
    if (!localStorage.getItem("nova-theme")) applyTheme(e.matches ? "light" : "dark", true);
  });

  /* ---------- Fade-in on scroll ---------- */
  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        el.classList.add("in-view");
        // after the entrance finishes, release transform so hover tilt works
        el.addEventListener("animationend", () => el.classList.add("done"), { once: true });
        io.unobserve(el);
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("in-view", "done"));
  }

  /* ---------- Card hover: 3D tilt + cursor spotlight ---------- */
  const cards = document.querySelectorAll(".card");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;

  if (finePointer && !reduceMotion) {
    cards.forEach((card) => {
      let frame;
      card.addEventListener("pointermove", (e) => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          const r = card.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width;
          const y = (e.clientY - r.top) / r.height;
          card.style.setProperty("--mx", `${x * 100}%`);
          card.style.setProperty("--my", `${y * 100}%`);
          card.style.setProperty("--ry", `${(x - 0.5) * 10}deg`);
          card.style.setProperty("--rx", `${(0.5 - y) * 10}deg`);
        });
      });
      card.addEventListener("pointerleave", () => {
        cancelAnimationFrame(frame);
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
      });
    });
  }

  /* ---------- Category filter ---------- */
  const chips = document.querySelectorAll(".chip");
  const ease = "cubic-bezier(.22, 1, .36, 1)";
  let filterTimer;

  // 1) fade out cards being removed, 2) change layout, 3) FLIP the rest into place
  function runFilter(filter) {
    clearTimeout(filterTimer);
    const matches = (c) => filter === "all" || c.dataset.category === filter;
    let leaving = false;
    cards.forEach((c) => {
      if (!matches(c) && !c.classList.contains("is-gone")) { c.classList.add("is-hidden"); leaving = true; }
    });

    filterTimer = setTimeout(() => {
      const before = new Map([...cards].map((c) => [c, c.getBoundingClientRect()]));
      cards.forEach((c) => {
        const show = matches(c);
        c.classList.toggle("is-gone", !show);
        c.classList.toggle("is-hidden", !show);
      });
      if (reduceMotion) return;
      cards.forEach((c) => {
        if (!matches(c)) return;
        const b = before.get(c);
        const a = c.getBoundingClientRect();
        if (b.width === 0) {
          c.animate([{ opacity: 0, transform: "scale(.92)" }, { opacity: 1, transform: "none" }], { duration: 450, easing: ease });
        } else if (b.left !== a.left || b.top !== a.top) {
          c.animate([{ transform: `translate(${b.left - a.left}px, ${b.top - a.top}px)` }, { transform: "none" }], { duration: 500, easing: ease });
        }
      });
    }, leaving && !reduceMotion ? 300 : 0);
  }

  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      chips.forEach((c) => {
        const on = c === chip;
        c.classList.toggle("active", on);
        c.setAttribute("aria-selected", String(on));
      });
      runFilter(chip.dataset.filter);
    });
  });

  /* ---------- Favourites + cart ---------- */
  const toast = document.getElementById("toast");
  const cartCount = document.getElementById("cartCount");
  const cartBtn = document.querySelector(".cart");
  let count = 0;

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(showToast.t);
    showToast.t = setTimeout(() => toast.classList.remove("show"), 1800);
  }

  document.querySelectorAll(".fav").forEach((btn) => {
    btn.addEventListener("click", () => {
      const on = btn.getAttribute("aria-pressed") !== "true";
      btn.setAttribute("aria-pressed", String(on));
      const name = btn.closest(".card").querySelector("h3").textContent;
      showToast(on ? `♥ ${name} saved` : `${name} removed from favourites`);
    });
  });

  document.querySelectorAll(".add").forEach((btn) => {
    btn.addEventListener("click", () => {
      count++;
      cartCount.textContent = count;
      cartCount.classList.add("show");
      cartCount.classList.remove("bump");
      void cartCount.offsetWidth; // restart animation
      cartCount.classList.add("bump");
      cartBtn.setAttribute("aria-label", `Cart, ${count} item${count === 1 ? "" : "s"}`);
      btn.classList.remove("added");
      void btn.offsetWidth;
      btn.classList.add("added");
      showToast(`${btn.closest(".card").querySelector("h3").textContent} added to cart`);
    });
  });
})();
