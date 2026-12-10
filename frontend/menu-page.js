/**
 * Ember & Oak — Whole Menu Page Script
 * Renders Breakfast, Lunch, Dinner, Desserts, and Craft Drinks chapters from EMBER_MENU
 * with meal/dietary filtering, debounced search, and shared reservation note tagging.
 */
(function () {
  "use strict";

  const THEME_KEY = "eo-theme";
  const NOTES_STORAGE_KEY = "eo-saved-dishes";

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const icon = document.getElementById("themeIcon");
    if (icon) icon.className = theme === "dark" ? "bi bi-sun-fill" : "bi bi-moon-fill";
  }
  applyTheme(localStorage.getItem(THEME_KEY) || "light");

  document.getElementById("themeToggle")?.addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme") || "light";
    const next = cur === "dark" ? "light" : "dark";
    localStorage.setItem(THEME_KEY, next);
    applyTheme(next);
  });

  const footerYear = document.getElementById("footerYear");
  if (footerYear) footerYear.textContent = String(new Date().getFullYear());

  try {
    const authUser = JSON.parse(localStorage.getItem("eo-auth-user") || "null");
    const accBtn = document.getElementById("navAccountBtn");
    if (accBtn && authUser?.fullName) {
      accBtn.classList.add("is-signed-in");
      const label = `Account (${authUser.fullName})`;
      accBtn.setAttribute("title", label);
      accBtn.setAttribute("aria-label", label);
    }
  } catch { /* ignore */ }

  let toastTimer = null;
  function showToast(message, isError = false) {
    const toast = document.getElementById("eoToast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.toggle("err", isError);
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 3200);
  }

  function loadTaggedDishes() {
    try {
      const parsed = JSON.parse(localStorage.getItem(NOTES_STORAGE_KEY) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveTaggedDishes(list) {
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(list));
    updateTaggedBadge(list);
  }

  function updateTaggedBadge(list) {
    const el = document.getElementById("taggedSummaryBadge");
    if (!el) return;
    el.textContent = list.length === 1
      ? "1 dish tagged for table"
      : `${list.length} dishes tagged for table`;
  }

  const SECTIONS_META = [
    {
      id: "breakfast",
      title: "Morning Hearth & Breakfast",
      hours: "8:00 AM – 11:30 AM",
      match: d => d.course === "breakfast" || (d.meals.includes("breakfast") && d.course === "bread")
    },
    {
      id: "lunch",
      title: "Midday Diners & Bistro Lunch",
      hours: "12:00 PM – 3:30 PM",
      match: d => d.meals.includes("lunch") && d.course !== "breakfast" && d.course !== "dessert" && d.course !== "drink"
    },
    {
      id: "dinner",
      title: "Evening Wood-Fired Dinner & Starters",
      hours: "5:00 PM – 11:00 PM",
      match: d => d.meals.includes("dinner") && d.course !== "dessert" && d.course !== "drink"
    },
    {
      id: "dessert",
      title: "Flame-Torched Desserts",
      hours: "Served Lunch through Midnight",
      match: d => d.course === "dessert"
    },
    {
      id: "drink",
      title: "Smoked Bar & Espresso Craft",
      hours: "All Service Hours",
      match: d => d.course === "drink"
    }
  ];

  const menuList = window.EMBER_MENU || [];
  const countAllEl = document.getElementById("countAll");
  if (countAllEl) countAllEl.textContent = String(menuList.length);

  let activeMeal = "all";
  let activeDiet = "all";
  let searchTerm = "";
  let taggedDishes = loadTaggedDishes();
  updateTaggedBadge(taggedDishes);

  const sectionsContainer = document.getElementById("fullMenuSections");
  const emptyEl = document.getElementById("fullMenuEmpty");

  function createDishCard(dish, cardIndex = 0) {
    const col = document.createElement("div");
    col.className = "col-md-6 col-lg-4";

    const card = document.createElement("article");
    card.className = "menu-card";

    const imgWrap = document.createElement("div");
    imgWrap.className = "menu-card-img";
    const img = document.createElement("img");
    img.src = dish.image;
    img.alt = dish.alt;
    img.className = "menu-dish-photo";
    if (cardIndex >= 9) {
      img.loading = "lazy";
      img.decoding = "async";
    }
    imgWrap.appendChild(img);

    if (dish.badge) {
      const badge = document.createElement("div");
      badge.className = `menu-badge ${dish.badgeClass || ""}`.trim();
      badge.textContent = dish.badge;
      imgWrap.appendChild(badge);
    }

    const body = document.createElement("div");
    body.className = "menu-card-body d-flex flex-column";

    const header = document.createElement("div");
    header.className = "menu-card-header";
    const h3 = document.createElement("h3");
    h3.className = "dish-name";
    h3.textContent = dish.name;
    const price = document.createElement("span");
    price.className = "dish-price";
    price.textContent = `$${dish.price}`;
    header.appendChild(h3);
    header.appendChild(price);

    const desc = document.createElement("p");
    desc.className = "dish-desc";
    desc.textContent = dish.description;

    const pairingMeta = document.createElement("p");
    pairingMeta.className = "small text-muted mb-2";
    pairingMeta.textContent = `Kitchen time: ${dish.prepTime} · Pairs well with ${dish.pairing}`;

    const footerRow = document.createElement("div");
    footerRow.className = "dish-footer-row mt-auto";

    const tagsWrap = document.createElement("div");
    tagsWrap.className = "dish-tags";
    dish.tags.slice(0, 2).forEach(tagText => {
      const span = document.createElement("span");
      span.className = "dish-tag";
      span.textContent = tagText;
      tagsWrap.appendChild(span);
    });

    const isSaved = taggedDishes.includes(dish.name);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn-tag-dish" + (isSaved ? " selected" : "");
    btn.textContent = isSaved ? "✓ Tagged" : "+ Note";
    btn.addEventListener("click", () => {
      if (taggedDishes.includes(dish.name)) {
        taggedDishes = taggedDishes.filter(x => x !== dish.name);
        showToast(`Removed "${dish.name}" from table notes.`);
      } else {
        taggedDishes = [...taggedDishes, dish.name];
        showToast(`Added "${dish.name}" to your reservation notes.`);
      }
      saveTaggedDishes(taggedDishes);
      renderSections();
    });

    footerRow.appendChild(tagsWrap);
    footerRow.appendChild(btn);

    body.appendChild(header);
    body.appendChild(desc);
    body.appendChild(pairingMeta);
    body.appendChild(footerRow);

    card.appendChild(imgWrap);
    card.appendChild(body);
    col.appendChild(card);
    return col;
  }

  function dishMatchesFilters(dish, chapterId) {
    if (activeMeal !== "all" && chapterId !== activeMeal && !dish.meals.includes(activeMeal)) {
      return false;
    }
    if (activeDiet !== "all" && !dish.dietary.includes(activeDiet)) {
      return false;
    }
    if (searchTerm) {
      const haystack = `${dish.name} ${dish.description} ${dish.tags.join(" ")} ${dish.pairing}`.toLowerCase();
      if (!haystack.includes(searchTerm)) return false;
    }
    return true;
  }

  function renderSections() {
    if (!sectionsContainer) return;
    sectionsContainer.replaceChildren();

    let totalRendered = 0;
    const chaptersToShow = activeMeal === "all"
      ? SECTIONS_META
      : SECTIONS_META.filter(sec => sec.id === activeMeal);

    // Avoid duplicating items across Breakfast/Lunch/Dinner when "All Day" is active
    const seenInAllMode = new Set();

    chaptersToShow.forEach(chapter => {
      let items = menuList.filter(d => {
        if (!chapter.match(d)) return false;
        if (activeMeal === "all" && seenInAllMode.has(d.id)) return false;
        return dishMatchesFilters(d, chapter.id);
      });

      if (items.length === 0) return;
      if (activeMeal === "all") {
        items.forEach(d => seenInAllMode.add(d.id));
      }

      const sectionEl = document.createElement("section");
      sectionEl.className = "full-menu-chapter mb-5";
      sectionEl.id = `chapter-${chapter.id}`;

      const head = document.createElement("div");
      head.className = "full-menu-chapter-head";
      const h2 = document.createElement("h2");
      h2.className = "h3 mb-1";
      h2.textContent = chapter.title;
      const hours = document.createElement("span");
      hours.className = "full-menu-hours";
      hours.textContent = `${chapter.hours} · ${items.length} ${items.length === 1 ? "selection" : "selections"}`;
      head.appendChild(h2);
      head.appendChild(hours);

      const grid = document.createElement("div");
      grid.className = "row g-4";
      items.forEach(dish => {
        grid.appendChild(createDishCard(dish, totalRendered));
        totalRendered += 1;
      });

      sectionEl.appendChild(head);
      sectionEl.appendChild(grid);
      sectionsContainer.appendChild(sectionEl);
    });

    emptyEl?.classList.toggle("d-none", totalRendered > 0);
  }

  document.getElementById("fullMealFilters")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-pill");
    if (!btn) return;
    document.querySelectorAll("#fullMealFilters .filter-pill").forEach(p => p.classList.remove("active"));
    btn.classList.add("active");
    activeMeal = btn.getAttribute("data-meal") || "all";
    renderSections();
  });

  document.getElementById("dietaryFilters")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".btn-tag-dish");
    if (!btn) return;
    document.querySelectorAll("#dietaryFilters .btn-tag-dish").forEach(b => b.classList.remove("selected"));
    btn.classList.add("selected");
    activeDiet = btn.getAttribute("data-diet") || "all";
    renderSections();
  });

  let debounceTimer = null;
  document.getElementById("fullMenuSearch")?.addEventListener("input", (e) => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      searchTerm = e.target.value.trim().toLowerCase();
      renderSections();
    }, 180);
  });

  // Check URL hash or query (?meal=breakfast)
  const urlMeal = new URLSearchParams(window.location.search).get("meal");
  if (urlMeal && ["breakfast", "lunch", "dinner", "dessert", "drink"].includes(urlMeal)) {
    activeMeal = urlMeal;
    document.querySelectorAll("#fullMealFilters .filter-pill").forEach(p => {
      p.classList.toggle("active", p.getAttribute("data-meal") === urlMeal);
    });
  }

  renderSections();
})();
