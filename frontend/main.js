/**
 * Ember & Oak — Main JavaScript
 * Wood-Fired Kitchen & Bar Landing Page
 */

"use strict";

/* ─── 1. DARK MODE TOGGLE ─────────────────────────────────────────── */
(function initTheme() {
  const saved = localStorage.getItem("eo-theme") || "light";
  document.documentElement.setAttribute("data-theme", saved);
  updateThemeIcon(saved);
})();

function updateThemeIcon(theme) {
  const icon = document.getElementById("themeIcon");
  if (!icon) return;
  icon.className = theme === "dark" ? "bi bi-sun-fill" : "bi bi-moon-fill";
}

document.getElementById("themeToggle")?.addEventListener("click", () => {
  const html = document.documentElement;
  const current = html.getAttribute("data-theme") || "light";
  const next = current === "dark" ? "light" : "dark";
  html.setAttribute("data-theme", next);
  localStorage.setItem("eo-theme", next);
  updateThemeIcon(next);
});


/* ─── 2. STICKY NAVBAR ────────────────────────────────────────────── */
(function initNavbar() {
  const nav = document.getElementById("mainNav");
  if (!nav) return;
  if (nav.dataset.alwaysScrolled === "true") {
    nav.classList.add("scrolled");
    return;
  }

  const onScroll = () => {
    nav.classList.toggle("scrolled", window.scrollY > 60);
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll(); // run on load
})();


/* ─── 3. SMOOTH SCROLL & ACTIVE NAV LINKS ────────────────────────── */
(function initNavLinks() {
  // Smooth scroll for anchor links (backup for browsers without CSS support)
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener("click", function (e) {
      const target = document.querySelector(this.getAttribute("href"));
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: "smooth", block: "start" });

      // Close mobile nav if open
      const navCollapse = document.getElementById("navMenu");
      if (navCollapse?.classList.contains("show")) {
        const toggler = document.querySelector(".navbar-toggler");
        toggler?.click();
      }
    });
  });

  // Active link highlighting on scroll
  const sections = document.querySelectorAll("section[id]");
  const navLinks = document.querySelectorAll(".nav-link");

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          navLinks.forEach(link => {
            link.classList.toggle(
              "active",
              link.getAttribute("href") === `#${entry.target.id}`
            );
          });
        }
      });
    },
    { threshold: 0.4, rootMargin: "-80px 0px -40% 0px" }
  );

  sections.forEach(s => observer.observe(s));
})();


/* ─── 4. TODAY'S SPECIAL BADGE ───────────────────────────────────── */
(function initTodaySpecial() {
  const badge = document.getElementById("todaySpecialBadge");
  const specialText = document.getElementById("specialText");
  if (!badge || !specialText) return;

  const specials = {
    0: null, // Sunday
    1: null, // Monday – closed
    2: { text: "Tuesday Chalkboard: Fire-roasted lamb chops with mint gremolata — 14 orders tonight", show: true },
    3: { text: "Wednesday Chalkboard: Wild mushroom risotto finished with black truffle oil", show: true },
    4: { text: "Thursday Chalkboard: Slow-braised short rib over polenta — 12 orders tonight", show: true },
    5: { text: "Friday Chalkboard: Whole wood-roasted sea bass with charred Meyer lemon", show: true },
    6: { text: "Saturday Chalkboard: Dry-aged Cote de Boeuf for two — ask your server", show: true },
  };

  const today = new Date().getDay();
  const special = specials[today];

  if (special && special.show) {
    specialText.textContent = special.text;
    badge.classList.remove("d-none");
    badge.style.display = "inline-flex";
  }
})();


/* ─── 5. GALLERY LIGHTBOX & TOAST ────────────────────────────────── */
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

(function initGallery() {
  const allItems = Array.from(document.querySelectorAll(".gallery-item"));
  const filterWrap = document.getElementById("galleryFilters");
  const modalPhoto = document.getElementById("modalPhoto");
  const modalCaption = document.getElementById("modalCaption");
  const galleryCounter = document.getElementById("galleryCounter");
  const prevBtn = document.getElementById("prevImg");
  const nextBtn = document.getElementById("nextImg");

  if (allItems.length === 0) return;

  let activeList = allItems;
  let currentIndex = 0;

  function showImage(index) {
    const total = activeList.length;
    if (total === 0) return;
    currentIndex = ((index % total) + total) % total;
    const item = activeList[currentIndex];
    const src = item.getAttribute("data-src") || "";
    const caption = item.getAttribute("data-caption") || "";

    if (modalPhoto) {
      modalPhoto.src = src;
      modalPhoto.alt = caption;
    }
    if (modalCaption) modalCaption.textContent = caption;
    if (galleryCounter) galleryCounter.textContent = `${currentIndex + 1} / ${total}`;

    const modalEl = document.getElementById("galleryModal");
    if (modalEl) modalEl.setAttribute("aria-label", `Gallery image ${currentIndex + 1} of ${total}: ${caption}`);
  }

  allItems.forEach((item) => {
    const openItem = () => {
      const idx = activeList.indexOf(item);
      showImage(idx >= 0 ? idx : 0);
    };
    item.addEventListener("click", openItem);
    item.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openItem();
      }
    });
  });

  filterWrap?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-gallery-filter]");
    if (!btn) return;
    const cat = btn.getAttribute("data-gallery-filter") || "all";
    filterWrap.querySelectorAll("[data-gallery-filter]").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");

    activeList = [];
    allItems.forEach(item => {
      const show = cat === "all" || item.getAttribute("data-gallery-cat") === cat;
      item.classList.toggle("d-none", !show);
      if (show) {
        item.classList.add("visible");
        activeList.push(item);
      }
    });
  });

  prevBtn?.addEventListener("click", () => showImage(currentIndex - 1));
  nextBtn?.addEventListener("click", () => showImage(currentIndex + 1));

  document.getElementById("galleryModal")?.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft")  showImage(currentIndex - 1);
    if (e.key === "ArrowRight") showImage(currentIndex + 1);
  });
})();


/* ─── 5B. SHARED MENU CATALOG RENDERER, FILTER, SEARCH & TAGGING ─── */
const NOTES_STORAGE_KEY = "eo-saved-dishes";
const CURATED_STORAGE_KEY = "eo-curated-booking";

function getSavedDishNotes() {
  try {
    const parsed = JSON.parse(localStorage.getItem(NOTES_STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function setSavedDishNotes(list) {
  localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(list));
}

function syncNotesTextareaFromSaved(savedList) {
  const notesField = document.getElementById("notes");
  const charCount = document.getElementById("charCount");
  if (!notesField) return;
  notesField.value = savedList.length > 0 ? `Interested in: ${savedList.join("; ")}` : "";
  if (charCount) charCount.textContent = String(notesField.value.length);
}

(function initMenuFeatures() {
  const filterWrap = document.getElementById("menuFilters");
  const searchInput = document.getElementById("menuSearch");
  const menuGrid = document.getElementById("menuGrid");
  const emptyState = document.getElementById("menuEmptyState");
  const expandBtn = document.getElementById("toggleExpandMenuBtn");
  const expandBar = document.getElementById("menuExpandBar");
  if (!menuGrid) return;

  const catalog = Array.isArray(window.EMBER_MENU) ? window.EMBER_MENU : [];
  if (searchInput) searchInput.placeholder = `Search all ${catalog.length} dishes...`;
  let activeCategory = "all";
  let searchTerm = "";
  let showAllExpanded = false;

  function renderCatalogCards() {
    const savedList = getSavedDishNotes();
    menuGrid.replaceChildren();

    catalog.forEach(dish => {
      const col = document.createElement("div");
      const cats = [
        ...dish.meals,
        dish.course,
        ...(dish.course === "bread" ? ["drink"] : []),
        ...dish.dietary
      ];
      col.className = "col-md-6 col-lg-4 menu-col";
      col.setAttribute("data-category", Array.from(new Set(cats)).join(" "));
      col.setAttribute("data-dish", dish.name);
      col.setAttribute("data-featured", dish.featured ? "true" : "false");

      const card = document.createElement("article");
      card.className = "menu-card";

      const imgWrap = document.createElement("div");
      imgWrap.className = "menu-card-img";
      const img = document.createElement("img");
      img.src = dish.image;
      img.alt = dish.alt;
      img.className = "menu-dish-photo";
      img.decoding = "async";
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

      const footerRow = document.createElement("div");
      footerRow.className = "dish-footer-row mt-auto";

      const tagsWrap = document.createElement("div");
      tagsWrap.className = "dish-tags";
      dish.tags.slice(0, 2).forEach(t => {
        const span = document.createElement("span");
        span.className = "dish-tag";
        span.textContent = t;
        tagsWrap.appendChild(span);
      });

      const isSelected = savedList.includes(dish.name);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn-tag-dish" + (isSelected ? " selected" : "");
      btn.setAttribute("data-dish-note", dish.name);
      btn.textContent = isSelected ? "✓ Tagged" : "+ Note";

      footerRow.appendChild(tagsWrap);
      footerRow.appendChild(btn);

      body.appendChild(header);
      body.appendChild(desc);
      body.appendChild(footerRow);

      card.appendChild(imgWrap);
      card.appendChild(body);
      col.appendChild(card);
      menuGrid.appendChild(col);
    });
  }

  renderCatalogCards();
  const cards = Array.from(menuGrid.querySelectorAll(".menu-col"));

  function applyMenuFilter() {
    const isMobile = window.innerWidth < 768;
    const isDefaultHighlights = activeCategory === "all" && !searchTerm && !showAllExpanded;
    const mobileOrDesktopLimit = isMobile ? 4 : 6;

    let visibleCount = 0;
    cards.forEach(col => {
      const cats = (col.getAttribute("data-category") || "").split(/\s+/);
      const isFeatured = col.getAttribute("data-featured") === "true";
      const text = col.textContent.toLowerCase();
      const matchesCat = activeCategory === "all" || cats.includes(activeCategory);
      const matchesSearch = !searchTerm || text.includes(searchTerm);

      let show = matchesCat && matchesSearch;
      if (show && isDefaultHighlights) {
        show = isFeatured && visibleCount < mobileOrDesktopLimit;
      }

      col.classList.toggle("d-none", !show);
      if (show) {
        col.querySelector(".menu-card")?.classList.add("visible");
        visibleCount++;
      }
    });

    if (expandBtn) {
      const canToggleInline = activeCategory === "all" && !searchTerm;
      expandBtn.classList.toggle("d-none", !canToggleInline);
      expandBtn.textContent = showAllExpanded
        ? "Show House Favorites Only"
        : `Show All ${catalog.length} Dishes Here`;
    }
    if (expandBar) expandBar.classList.toggle("d-none", visibleCount === 0);
    emptyState?.classList.toggle("d-none", visibleCount > 0);
  }

  expandBtn?.addEventListener("click", () => {
    showAllExpanded = !showAllExpanded;
    applyMenuFilter();
  });

  filterWrap?.addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-pill");
    if (!btn) return;
    filterWrap.querySelectorAll(".filter-pill").forEach(p => p.classList.remove("active"));
    btn.classList.add("active");
    activeCategory = btn.getAttribute("data-filter") || "all";
    applyMenuFilter();
  });

  let searchDebounce = null;
  searchInput?.addEventListener("input", () => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
      searchTerm = searchInput.value.trim().toLowerCase();
      applyMenuFilter();
    }, 180);
  });

  let resizeDebounce = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeDebounce);
    resizeDebounce = setTimeout(applyMenuFilter, 150);
  });

  applyMenuFilter();

  // Tag dishes directly into the reservation form & shared localStorage
  menuGrid.addEventListener("click", (e) => {
    const btn = e.target.closest(".btn-tag-dish");
    if (!btn) return;
    const dishName = btn.getAttribute("data-dish-note");
    if (!dishName) return;

    let savedList = getSavedDishNotes();
    const isTagged = btn.classList.toggle("selected");
    if (isTagged) {
      btn.textContent = "✓ Tagged";
      if (!savedList.includes(dishName)) savedList.push(dishName);
      showToast(`Added "${dishName}" to your reservation notes.`);
    } else {
      btn.textContent = "+ Note";
      savedList = savedList.filter(item => item !== dishName);
      showToast(`Removed "${dishName}" from notes.`);
    }
    setSavedDishNotes(savedList);
    syncNotesTextareaFromSaved(savedList);
  });
})();


/* ─── 6. FORM VALIDATION & JAVA BACKEND API INTEGRATION ──────────── */
const AUTH_TOKEN_KEY = "eo-auth-token";
const AUTH_USER_KEY = "eo-auth-user";

function getStoredAuthSession() {
  try {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    const user = JSON.parse(localStorage.getItem(AUTH_USER_KEY) || "null");
    if (!token || !user) return null;
    return { token, user };
  } catch {
    return null;
  }
}

(function syncNavbarAccountBadge() {
  const btn = document.getElementById("navAccountBtn");
  if (!btn) return;
  const session = getStoredAuthSession();
  const signedIn = Boolean(session?.user?.fullName);
  btn.classList.toggle("is-signed-in", signedIn);
  const label = signedIn
    ? `Account (${session.user.fullName})`
    : "Account & My Reservations";
  btn.setAttribute("title", label);
  btn.setAttribute("aria-label", label);
})();

(function initForm() {
  const API_BASE_URL = (window.EMBER_CONFIG && window.EMBER_CONFIG.apiBaseUrl) || "http://localhost:8080/api";
  const form = document.getElementById("bookingForm");
  if (!form) return;

  const successMsg = document.getElementById("formSuccess");
  const successDetails = document.getElementById("formSuccessDetails");
  const successAccountLink = document.getElementById("formSuccessAccountLink");
  const errorMsg = document.getElementById("formError");
  const tableInput = document.getElementById("tableId");
  const tablePickerGrid = document.getElementById("tablePickerGrid");
  const authBookingNotice = document.getElementById("authBookingNotice");

  function applyAuthPrefill() {
    const session = getStoredAuthSession();
    const firstEl = document.getElementById("firstName");
    const lastEl = document.getElementById("lastName");
    const emailEl = document.getElementById("email");
    const phoneEl = document.getElementById("phone");

    if (session?.user) {
      const parts = (session.user.fullName || "").trim().split(/\s+/);
      if (firstEl && !firstEl.value) firstEl.value = parts[0] || "";
      if (lastEl && !lastEl.value) lastEl.value = parts.slice(1).join(" ") || parts[0] || "";
      if (emailEl && !emailEl.value) emailEl.value = session.user.email || "";
      if (phoneEl && !phoneEl.value) phoneEl.value = session.user.phone || "";

      if (authBookingNotice) {
        authBookingNotice.replaceChildren();
        authBookingNotice.appendChild(document.createTextNode(`Signed in as ${session.user.fullName} · saving to `));
        const link = document.createElement("a");
        link.href = "account.html";
        link.textContent = "My Account";
        authBookingNotice.appendChild(link);
        authBookingNotice.appendChild(document.createTextNode("."));
      }
    } else if (authBookingNotice) {
      authBookingNotice.replaceChildren();
      authBookingNotice.appendChild(document.createTextNode("Booking as guest · "));
      const link = document.createElement("a");
      link.href = "account.html";
      link.textContent = "Sign in or create an account";
      authBookingNotice.appendChild(link);
      authBookingNotice.appendChild(document.createTextNode(" (optional) to view your own reservations later."));
    }
  }
  applyAuthPrefill();

  // Character counter for textarea
  const notesField = document.getElementById("notes");
  const charCount = document.getElementById("charCount");
  notesField?.addEventListener("input", () => {
    if (charCount) charCount.textContent = notesField.value.length;
  });

  // Set minimum date & default open evening slot so tables load immediately
  const dateField = document.getElementById("date");
  const timeField = document.getElementById("time");
  const guestsField = document.getElementById("guests");
  if (dateField) {
    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];
    dateField.setAttribute("min", todayStr);
    // If today is Monday (closed), default to Tuesday
    const defaultDate = new Date(now);
    if (defaultDate.getDay() === 1) defaultDate.setDate(defaultDate.getDate() + 1);
    dateField.value = defaultDate.toISOString().split("T")[0];
  }
  if (timeField && !timeField.value) timeField.value = "19:30";
  if (guestsField && !guestsField.value) guestsField.value = "2";

  // Pre-fill notes, occasion, and meal time from Concierge or Whole Menu page
  try {
    const curatedRaw = localStorage.getItem(CURATED_STORAGE_KEY);
    if (curatedRaw) {
      const curated = JSON.parse(curatedRaw);
      const occEl = document.getElementById("occasion");
      if (occEl && curated.occasion) occEl.value = curated.occasion;
      if (timeField && curated.suggestedTime) timeField.value = curated.suggestedTime;
      if (notesField && Array.isArray(curated.dishes) && curated.dishes.length > 0) {
        const moodPrefix = curated.moodLabel ? `[${curated.moodLabel}] ` : "";
        notesField.value = `${moodPrefix}Curated pairing: ${curated.dishes.join("; ")}`.slice(0, 300);
        if (charCount) charCount.textContent = String(notesField.value.length);
      }
      localStorage.removeItem(CURATED_STORAGE_KEY);
      showToast("Loaded your Concierge mood picks into the reservation form!");
    } else {
      const savedList = getSavedDishNotes();
      if (savedList.length > 0 && notesField && !notesField.value.trim()) {
        syncNotesTextareaFromSaved(savedList);
      }
    }
  } catch {
    // Ignore storage errors cleanly
  }

  function showApiError(message) {
    if (!errorMsg) return;
    errorMsg.textContent = message;
    errorMsg.classList.remove("d-none");
  }

  function hideApiMessages() {
    errorMsg?.classList.add("d-none");
    successMsg?.classList.add("d-none");
  }

  function parsePartySize(raw) {
    return raw === "7+" ? 7 : Number(raw);
  }

  function renderTablePickerMessage(msg) {
    if (!tablePickerGrid) return;
    tablePickerGrid.replaceChildren();
    const p = document.createElement("p");
    p.className = "text-muted small mb-0";
    p.style.gridColumn = "1 / -1";
    p.textContent = msg;
    tablePickerGrid.appendChild(p);
  }

  async function loadAvailableTables() {
    if (!tableInput || !tablePickerGrid) return;
    const dateVal = dateField?.value;
    const timeVal = timeField?.value;
    const guestsVal = guestsField?.value;

    tableInput.value = "";
    if (!dateVal || !timeVal || !guestsVal) {
      renderTablePickerMessage("Select date, time, and guests to load available tables.");
      return;
    }

    try {
      const partySize = parsePartySize(guestsVal);
      const url = `${API_BASE_URL}/tables/available?date=${encodeURIComponent(dateVal)}&timeSlot=${encodeURIComponent(timeVal)}&partySize=${encodeURIComponent(partySize)}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Unable to load tables from API.");
      const tables = await res.json();

      if (tables.length === 0) {
        renderTablePickerMessage("No tables available for this date, time, and party size.");
        return;
      }

      tablePickerGrid.replaceChildren();
      tables.forEach((t, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "table-card-btn" + (idx === 0 ? " selected" : "");
        btn.setAttribute("data-table-id", String(t.id));
        btn.setAttribute("role", "radio");
        btn.setAttribute("aria-checked", idx === 0 ? "true" : "false");

        const title = document.createElement("span");
        title.className = "table-card-title";
        title.textContent = `Table #${t.tableNumber} (${t.capacity} seats)`;

        const meta = document.createElement("span");
        meta.className = "table-card-meta";
        meta.textContent = t.location;

        btn.appendChild(title);
        btn.appendChild(meta);
        tablePickerGrid.appendChild(btn);

        if (idx === 0) tableInput.value = String(t.id);
      });
      errorMsg?.classList.add("d-none");
    } catch (err) {
      renderTablePickerMessage("Start the Java backend (localhost:8080) to load live tables.");
    }
  }

  tablePickerGrid?.addEventListener("click", (e) => {
    const btn = e.target.closest(".table-card-btn");
    if (!btn || !tableInput) return;
    tablePickerGrid.querySelectorAll(".table-card-btn").forEach(b => {
      b.classList.remove("selected");
      b.setAttribute("aria-checked", "false");
    });
    btn.classList.add("selected");
    btn.setAttribute("aria-checked", "true");
    tableInput.value = btn.getAttribute("data-table-id") || "";
    validateField("tableId");
  });

  // Validation rules
  const validators = {
    firstName: {
      validate: (val) => {
        if (!val.trim()) return "First name is required.";
        if (val.trim().length < 2) return "First name must be at least 2 characters.";
        if (val.trim().length > 50) return "First name must be under 50 characters.";
        return null;
      }
    },
    lastName: {
      validate: (val) => {
        if (!val.trim()) return "Last name is required.";
        if (val.trim().length < 2) return "Last name must be at least 2 characters.";
        if (val.trim().length > 50) return "Last name must be under 50 characters.";
        return null;
      }
    },
    email: {
      validate: (val) => {
        if (!val.trim()) return "Email address is required.";
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(val.trim())) return "Please enter a valid email address.";
        return null;
      }
    },
    phone: {
      validate: (val) => {
        if (!val.trim()) return "Phone number is required.";
        const stripped = val.replace(/[\s\-().+]/g, "");
        if (stripped.length < 7) return "Phone number must be at least 7 digits.";
        if (stripped.length > 15) return "Phone number must be under 15 digits.";
        if (!/^\d+$/.test(stripped)) return "Phone number may only contain digits, spaces, and + - ( ).";
        return null;
      }
    },
    date: {
      validate: (val) => {
        if (!val) return "Please select a date.";
        const selected = new Date(val + "T00:00:00");
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (selected < today) return "Please select a future date.";
        if (selected.getDay() === 1) return "We're closed on Mondays. Please choose another day.";
        return null;
      }
    },
    time: {
      validate: (val) => {
        if (!val) return "Please select a preferred time.";
        return null;
      }
    },
    guests: {
      validate: (val) => {
        if (!val) return "Please select the number of guests.";
        return null;
      }
    },
    tableId: {
      validate: (val) => {
        if (!val) return "Please select an available table.";
        return null;
      }
    },
    agreeTerms: {
      validate: (val, field) => {
        if (!field.checked) return "Please agree to the cancellation policy.";
        return null;
      }
    }
  };

  function validateField(fieldId) {
    const field = document.getElementById(fieldId);
    if (!field) return true;

    const rule = validators[fieldId];
    if (!rule) return true;

    const error = rule.validate(field.value, field);
    const feedback = field.parentElement.querySelector(".invalid-feedback");

    if (error) {
      field.classList.add("is-invalid");
      field.classList.remove("is-valid");
      if (feedback) feedback.textContent = error;
      return false;
    } else {
      field.classList.remove("is-invalid");
      field.classList.add("is-valid");
      if (feedback) feedback.textContent = "";
      return true;
    }
  }

  // Real-time validation on blur + live table availability refresh
  Object.keys(validators).forEach(fieldId => {
    const field = document.getElementById(fieldId);
    field?.addEventListener("blur", () => validateField(fieldId));
    field?.addEventListener("change", () => {
      if (field.classList.contains("is-invalid")) validateField(fieldId);
    });
  });

  ["date", "time", "guests"].forEach(id => {
    document.getElementById(id)?.addEventListener("change", loadAvailableTables);
  });

  // Form submission to Java Spring Boot REST API
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideApiMessages();

    let isValid = true;
    Object.keys(validators).forEach(fieldId => {
      if (!validateField(fieldId)) isValid = false;
    });

    if (!isValid) {
      const firstError = form.querySelector(".is-invalid");
      firstError?.scrollIntoView({ behavior: "smooth", block: "center" });
      firstError?.focus();
      return;
    }

    const submitBtn = document.getElementById("submitBtn");
    const originalBtnNodes = submitBtn ? Array.from(submitBtn.childNodes) : [];
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Confirming...";
    }

    const payload = {
      tableId: Number(document.getElementById("tableId").value),
      customerName: `${document.getElementById("firstName").value.trim()} ${document.getElementById("lastName").value.trim()}`,
      customerEmail: document.getElementById("email").value.trim(),
      customerPhone: document.getElementById("phone").value.trim(),
      partySize: parsePartySize(document.getElementById("guests").value),
      bookingDate: document.getElementById("date").value,
      timeSlot: document.getElementById("time").value,
      occasion: document.getElementById("occasion")?.value || null,
      notes: document.getElementById("notes")?.value.trim() || null
    };

    try {
      const session = getStoredAuthSession();
      const headers = { "Content-Type": "application/json" };
      if (session?.token) headers.Authorization = `Bearer ${session.token}`;

      const res = await fetch(`${API_BASE_URL}/bookings`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (res.status === 401) {
        localStorage.removeItem(AUTH_TOKEN_KEY);
        localStorage.removeItem(AUTH_USER_KEY);
        applyAuthPrefill();
        showApiError("Your account session expired. Sign in again on Account or submit once more as a guest.");
        return;
      }

      if (!res.ok) {
        const fieldDetail = data.fieldErrors ? " (" + Object.values(data.fieldErrors).join(", ") + ")" : "";
        showApiError(`Booking failed (HTTP ${res.status}): ${data.message}${fieldDetail}`);
        await loadAvailableTables();
        return;
      }

      form.reset();
      if (dateField) {
        const d = new Date();
        if (d.getDay() === 1) d.setDate(d.getDate() + 1);
        dateField.value = d.toISOString().split("T")[0];
      }
      if (timeField) timeField.value = "19:30";
      if (guestsField) guestsField.value = "2";
      applyAuthPrefill();
      setSavedDishNotes([]);
      document.querySelectorAll(".btn-tag-dish.selected").forEach(b => {
        b.classList.remove("selected");
        b.textContent = "+ Note";
      });
      form.querySelectorAll(".is-valid").forEach(el => el.classList.remove("is-valid"));
      if (charCount) charCount.textContent = "0";
      if (successDetails) {
        successDetails.textContent = `Booking #${data.id} confirmed for Table #${data.tableNumber} (${data.tableLocation}) on ${data.bookingDate} at ${data.timeSlot}.`;
      }
      if (successAccountLink) {
        successAccountLink.replaceChildren();
        const a = document.createElement("a");
        a.href = "account.html";
        a.className = "fw-bold";
        a.textContent = session
          ? "View or manage this booking in My Account →"
          : "Want to manage future bookings privately? Create an optional account →";
        successAccountLink.appendChild(a);
      }
      if (successMsg) successMsg.classList.remove("d-none");
      showToast(`Reservation #${data.id} confirmed for Table #${data.tableNumber}!`);
      successMsg?.scrollIntoView({ behavior: "smooth", block: "center" });
      await loadAvailableTables();
    } catch (err) {
      showApiError("Could not reach the Java backend at http://localhost:8080. Start it with: .\\mvnw.cmd spring-boot:run");
      showToast("Backend offline on localhost:8080", true);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.replaceChildren(...originalBtnNodes);
      }
    }
  });

  loadAvailableTables();
})();


/* ─── 7. SCROLL FADE-IN ANIMATIONS ──────────────────────────────── */
(function initScrollAnimations() {
  const targets = document.querySelectorAll(
    ".menu-card, .gallery-item, .testimonial-card, .stat-card, .contact-detail, .about-image-wrap, .home-summary-card"
  );

  function revealVisible() {
    const vh = window.innerHeight || 900;
    targets.forEach(el => {
      const rect = el.getBoundingClientRect();
      if (rect.top < vh + 120) {
        el.classList.add("visible");
      }
    });
  }

  const initialVh = window.innerHeight || 900;
  targets.forEach(el => {
    const rect = el.getBoundingClientRect();
    if (rect.top >= initialVh + 120) {
      el.classList.add("fade-in-up");
    } else {
      el.classList.add("visible");
    }
  });

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.05, rootMargin: "120px 0px" }
  );

  targets.forEach(el => {
    if (!el.classList.contains("visible")) observer.observe(el);
  });

  window.addEventListener("hashchange", () => setTimeout(revealVisible, 150));
  window.addEventListener("scroll", revealVisible, { passive: true });
})();


/* ─── 8. FOOTER YEAR ─────────────────────────────────────────────── */
const footerYear = document.getElementById("footerYear");
if (footerYear) footerYear.textContent = new Date().getFullYear();
