/**
 * Ember & Oak — Taste & Mood Concierge Interactive Engine
 * Guides indecisive guests through 5 questions (meal, mood, feeling, occasion, dietary/char)
 * and curates a three-part wood-fired tasting that pre-fills the reservation form.
 */
(function () {
  "use strict";

  const THEME_KEY = "eo-theme";
  const CURATED_STORAGE_KEY = "eo-curated-booking";
  const NOTES_STORAGE_KEY = "eo-saved-dishes";

  /* ─── Theme Sync ───────────────────────────────────────────────── */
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

  /* ─── Toast ────────────────────────────────────────────────────── */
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

  /* ─── Quiz Questions (Conversational Server Prompts) ───────────── */
  const QUESTIONS = [
    {
      key: "meal",
      title: "What time are we setting the table for?",
      subtitle: "Pick when you're stopping in, or keep it open to see across the day.",
      options: [
        { value: "breakfast", icon: "bi-sunrise", title: "Breakfast (8–11:30 AM)", desc: "Skillet baked eggs, warm brioche, tartines & morning coffee" },
        { value: "lunch", icon: "bi-sun", title: "Lunch (12–3:30 PM)", desc: "Smoked brisket melts, wood-oven flatbreads & salmon" },
        { value: "dinner", icon: "bi-fire", title: "Dinner (5–11 PM)", desc: "Marrow, smoked duck, braised short rib & ribeye cuts" },
        { value: "dessert", icon: "bi-cup-straw", title: "Just Dessert & Drinks", desc: "Warm cobblers, burnt cheesecake, tarts & nightcaps" },
        { value: "any", icon: "bi-compass", title: "No preference yet", desc: "Show whatever fits my mood best regardless of the clock" }
      ]
    },
    {
      key: "mood",
      title: "What are you in the mood for right now?",
      subtitle: "Think about the temperature and weight of food you'd be happiest eating.",
      options: [
        { value: "cozy", icon: "bi-cup-hot", title: "Warm & comforting", desc: "Soft bread, slow-braised meats, melted cheese & warm crusts" },
        { value: "bold", icon: "bi-fire", title: "Smoky & savory", desc: "Direct oak char, pickled shallots, marrow & spiced harissa" },
        { value: "fresh", icon: "bi-brightness-high", title: "Bright & crisp", desc: "Roast vegetables, lemon, fresh herbs & clean wood smoke" },
        { value: "indulgent", icon: "bi-gem", title: "A proper treat", desc: "Butter-basted steak, chocolate ganache & richer pairings" }
      ]
    },
    {
      key: "feeling",
      title: "How are you feeling today?",
      subtitle: "Your pace matters—we adjust between lighter plates, comfort food, or shareables.",
      options: [
        { value: "social", icon: "bi-people", title: "Up for sharing & catching up", desc: "Plates built for passing down the table with drinks" },
        { value: "unwind", icon: "bi-moon-stars", title: "Tired after a long stretch", desc: "Easy, reassuring comfort food with zero fuss" },
        { value: "romantic", icon: "bi-heart", title: "Want a slow night in", desc: "Smaller richer bites meant to linger over for two hours" },
        { value: "light", icon: "bi-wind", title: "Looking to eat light", desc: "Clean grilled protein, roast veg & coffee or citrus notes" }
      ]
    },
    {
      key: "occasion",
      title: "What brings you in?",
      subtitle: "If you book right after, we'll note this for the host stand automatically.",
      options: [
        { value: "casual", icon: "bi-emoji-smile", title: "No occasion—just hungry", desc: "Pull up a stool or booth and eat well" },
        { value: "date", icon: "bi-suit-heart", title: "Date night", desc: "One shareable starter, mains & two spoons for dessert" },
        { value: "anniversary", icon: "bi-award", title: "Anniversary or milestone", desc: "Our standout cuts, duck breast & memorable finishes" },
        { value: "birthday", icon: "bi-gift", title: "Birthday table", desc: "Festive crowd-pleasers & warm pastry finishers" },
        { value: "business", icon: "bi-briefcase", title: "Client or work meal", desc: "Tidy, dependable plates easy to talk over" },
        { value: "gathering", icon: "bi-house-heart", title: "Family & friends", desc: "Flatbreads, warm loaves & crowd favorites" }
      ]
    },
    {
      key: "dietary",
      title: "Anything we should keep off your plate?",
      subtitle: "Plus pick how bold you want the char or spice.",
      options: [
        { value: "all", icon: "bi-check2-circle", title: "Everything works", desc: "Meat, seafood, vegetables, bread & sweets" },
        { value: "pescatarian", icon: "bi-water", title: "Seafood & vegetarian only", desc: "Pacific oysters, cedar salmon, flatbreads & salads" },
        { value: "vegetarian", icon: "bi-flower1", title: "Vegetarian", desc: "Shakshuka, wild mushroom flatbread, beets & desserts" },
        { value: "vegan", icon: "bi-leaf", title: "Strictly plant-based / vegan", desc: "Charred cauliflower, beet salad, avocado tartine & bread" }
      ],
      extraSpiceStep: true
    }
  ];

  const state = {
    stepIndex: 0,
    answers: {
      meal: "dinner",
      mood: null,
      feeling: null,
      occasion: "casual",
      dietary: "all",
      spice: "medium"
    },
    altOffset: 0,
    lastCurated: null
  };

  /* ─── Elements ─────────────────────────────────────────────────── */
  const wizardEl = document.getElementById("conciergeWizard");
  const resultsEl = document.getElementById("conciergeResults");
  const stepContainer = document.getElementById("stepContainer");
  const stepCounterText = document.getElementById("stepCounterText");
  const progressBar = document.getElementById("conciergeProgressBar");
  const progressWrap = document.getElementById("conciergeProgressBarWrap");
  const progressHeader = document.getElementById("conciergeProgressWrap");
  const chipsContainer = document.getElementById("selectionSummaryChips");
  const prevBtn = document.getElementById("prevStepBtn");
  const nextBtn = document.getElementById("nextStepBtn");
  const skipBtn = document.getElementById("skipStepBtn");

  function findOptionLabel(key, value) {
    const q = QUESTIONS.find(item => item.key === key);
    return q?.options.find(o => o.value === value)?.title || "";
  }

  function renderChips() {
    if (!chipsContainer) return;
    chipsContainer.replaceChildren();
    const entries = [
      ["meal", state.answers.meal],
      ["mood", state.answers.mood],
      ["feeling", state.answers.feeling],
      ["occasion", state.answers.occasion],
      ["dietary", state.answers.dietary]
    ];
    entries.forEach(([key, val], idx) => {
      if (!val) return;
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "concierge-chip";
      chip.textContent = findOptionLabel(key, val);
      chip.title = "Jump to question";
      chip.addEventListener("click", () => {
        state.stepIndex = idx;
        renderStep();
      });
      chipsContainer.appendChild(chip);
    });
  }

  function renderStep() {
    const q = QUESTIONS[state.stepIndex];
    const pct = Math.round(((state.stepIndex + 1) / QUESTIONS.length) * 100);
    if (stepCounterText) stepCounterText.textContent = `Question ${state.stepIndex + 1} of ${QUESTIONS.length}`;
    if (progressBar) progressBar.style.width = `${pct}%`;
    progressWrap?.setAttribute("aria-valuenow", String(pct));

    if (!stepContainer) return;
    stepContainer.replaceChildren();

    const heading = document.createElement("h2");
    heading.className = "concierge-question-title";
    heading.textContent = q.title;

    const sub = document.createElement("p");
    sub.className = "concierge-question-sub";
    sub.textContent = q.subtitle;

    const grid = document.createElement("div");
    grid.className = "concierge-options-grid";

    q.options.forEach(opt => {
      const selected = state.answers[q.key] === opt.value;
      const card = document.createElement("button");
      card.type = "button";
      card.className = "concierge-option-card" + (selected ? " selected" : "");
      card.setAttribute("aria-pressed", selected ? "true" : "false");

      const iconWrap = document.createElement("div");
      iconWrap.className = "concierge-option-icon";
      const iconEl = document.createElement("i");
      iconEl.className = `bi ${opt.icon}`;
      iconEl.setAttribute("aria-hidden", "true");
      iconWrap.appendChild(iconEl);

      const textWrap = document.createElement("div");
      const titleEl = document.createElement("span");
      titleEl.className = "concierge-option-title";
      titleEl.textContent = opt.title;
      const descEl = document.createElement("span");
      descEl.className = "concierge-option-desc";
      descEl.textContent = opt.desc;
      textWrap.appendChild(titleEl);
      textWrap.appendChild(descEl);

      card.appendChild(iconWrap);
      card.appendChild(textWrap);

      card.addEventListener("click", () => {
        state.answers[q.key] = opt.value;
        grid.querySelectorAll(".concierge-option-card").forEach(c => {
          c.classList.remove("selected");
          c.setAttribute("aria-pressed", "false");
        });
        card.classList.add("selected");
        card.setAttribute("aria-pressed", "true");
        renderChips();

        // Auto-advance smoothly for Steps 1–4 so the flow feels effortless
        if (!q.extraSpiceStep && state.stepIndex < QUESTIONS.length - 1) {
          setTimeout(() => {
            if (state.stepIndex < QUESTIONS.length - 1) {
              state.stepIndex++;
              renderStep();
            }
          }, 210);
        }
      });

      grid.appendChild(card);
    });

    stepContainer.appendChild(heading);
    stepContainer.appendChild(sub);
    stepContainer.appendChild(grid);

    if (q.extraSpiceStep) {
      const spiceBox = document.createElement("div");
      spiceBox.className = "concierge-spice-box mt-4";
      const label = document.createElement("div");
      label.className = "form-label mb-2";
      label.textContent = "Preferred Smoke & Spice Level";
      spiceBox.appendChild(label);

      const spiceRow = document.createElement("div");
      spiceRow.className = "d-flex flex-wrap gap-2";
      [
        ["gentle", "Gentle Warmth (Light smoke, silky flavors)"],
        ["medium", "Classic Oak Sear (Balanced char & spice)"],
        ["intense", "Deep Ember & Kick (Bold char or heat)"]
      ].forEach(([val, lbl]) => {
        const pill = document.createElement("button");
        pill.type = "button";
        pill.className = "filter-pill" + (state.answers.spice === val ? " active" : "");
        pill.textContent = lbl;
        pill.addEventListener("click", () => {
          state.answers.spice = val;
          spiceRow.querySelectorAll(".filter-pill").forEach(p => p.classList.remove("active"));
          pill.classList.add("active");
        });
        spiceRow.appendChild(pill);
      });
      spiceBox.appendChild(spiceRow);
      stepContainer.appendChild(spiceBox);
    }

    if (prevBtn) prevBtn.disabled = state.stepIndex === 0;
    if (nextBtn) {
      nextBtn.textContent = "";
      if (state.stepIndex === QUESTIONS.length - 1) {
        nextBtn.innerHTML = 'Reveal My Pairing <i class="bi bi-stars ms-1" aria-hidden="true"></i>';
      } else {
        nextBtn.innerHTML = 'Next <i class="bi bi-arrow-right ms-1" aria-hidden="true"></i>';
      }
    }
    if (skipBtn) {
      skipBtn.classList.toggle("d-none", state.stepIndex === QUESTIONS.length - 1);
    }

    renderChips();
  }

  /* ─── Scoring & Matching Engine ────────────────────────────────── */
  function matchesDietary(dish, dietary) {
    if (!dietary || dietary === "all") return true;
    if (dietary === "vegan") return dish.dietary.includes("vegan");
    if (dietary === "vegetarian") return dish.dietary.includes("vegetarian") || dish.dietary.includes("vegan");
    if (dietary === "pescatarian") {
      return dish.dietary.includes("pescatarian") || dish.dietary.includes("vegetarian") || dish.dietary.includes("vegan");
    }
    return true;
  }

  function scoreDish(dish) {
    let score = 45;
    const { meal, mood, feeling, occasion, spice } = state.answers;

    if (meal === "any") {
      score += 12;
    } else if (dish.meals.includes(meal)) {
      score += 30;
    } else {
      score -= 18;
    }

    if (mood && dish.moods.includes(mood)) score += 22;
    if (feeling && dish.feelings.includes(feeling)) score += 16;
    if (occasion && dish.occasions.includes(occasion)) score += 14;
    if (spice && dish.spiceLevel === spice) score += 8;

    return Math.min(99, Math.max(50, score));
  }

  function buildPersonaCopy() {
    const { mood, feeling, meal } = state.answers;
    const titles = {
      cozy: "What We'd Bring Out Warm & Comforting",
      bold: "Straight Off the Oak Coals for You",
      fresh: "Crisp Greens, Citrus & Lighter Smoke",
      indulgent: "Our Kitchen's Proper Treat Tonight"
    };
    const feelingLines = {
      social: "easy to pass down the table while you catch up",
      unwind: "straightforward comfort plates so you can settle in and relax",
      romantic: "paced for an unhurried table for two",
      light: "balanced, clean flavors without leaving you stuffed"
    };
    const mealHint = meal === "breakfast" ? "morning table"
      : meal === "lunch" ? "lunch seating"
      : meal === "dessert" ? "late sweet table"
      : "evening table";

    return {
      title: titles[mood] || "Our Server's Pick for Your Table",
      reason: `For a ${mealHint}, Chef Aria's line paired ${feelingLines[feeling] || "fresh seasonal dishes from today's prep"}.`
    };
  }

  function buildRecommendations() {
    const allDishes = (window.EMBER_MENU || []).filter(d => matchesDietary(d, state.answers.dietary));
    const scored = allDishes.map(dish => ({ dish, score: scoreDish(dish) }))
      .sort((a, b) => b.score - a.score);

    const { meal } = state.answers;

    // 1. Pick Primary Hero Dish (matching requested meal if possible, else top savory)
    const primaryPool = scored.filter(item =>
      meal === "dessert"
        ? item.dish.course === "dessert"
        : meal === "any"
          ? item.dish.course !== "drink" && item.dish.course !== "dessert"
          : item.dish.meals.includes(meal) && item.dish.course !== "drink" && item.dish.course !== "dessert"
    );
    const hero = (primaryPool[0] || scored.find(x => x.dish.course !== "drink") || scored[0]);

    // 2. Pick Complementary Starter / Bread / Side
    const sidePool = scored.filter(item =>
      item.dish.id !== hero?.dish.id &&
      (item.dish.course === "starter" || item.dish.course === "bread" || item.dish.course === "breakfast")
    );
    const side = sidePool[0] || scored.find(x => x.dish.id !== hero?.dish.id);

    // 3. Pick Sweet Finale or Craft Beverage
    const finalePool = scored.filter(item =>
      item.dish.id !== hero?.dish.id &&
      item.dish.id !== side?.dish.id &&
      (meal === "dessert" ? item.dish.course === "drink" : (item.dish.course === "dessert" || item.dish.course === "drink"))
    );
    const finale = finalePool[0] || scored.find(x => x.dish.id !== hero?.dish.id && x.dish.id !== side?.dish.id);

    const pickedIds = new Set([hero?.dish.id, side?.dish.id, finale?.dish.id].filter(Boolean));
    const alternates = scored.filter(item => !pickedIds.has(item.dish.id));

    return { trio: [
      hero ? { ...hero, slotLabel: meal === "dessert" ? "Signature Dessert" : "Your Main Match" } : null,
      side ? { ...side, slotLabel: "Ideal Pairing Plate" } : null,
      finale ? { ...finale, slotLabel: meal === "dessert" ? "Warm Sip Pairing" : "Dessert & Pour Finale" } : null
    ].filter(Boolean), alternates };
  }

  function renderTrioCard(entry) {
    const { dish, score, slotLabel } = entry;
    const col = document.createElement("div");
    col.className = "col-md-4";

    const card = document.createElement("article");
    card.className = "menu-card concierge-result-card";

    const imgWrap = document.createElement("div");
    imgWrap.className = "menu-card-img";
    const img = document.createElement("img");
    img.src = dish.image;
    img.alt = dish.alt;
    img.className = "menu-dish-photo";
    const slotBadge = document.createElement("div");
    slotBadge.className = "menu-badge";
    slotBadge.textContent = slotLabel;
    imgWrap.appendChild(img);
    imgWrap.appendChild(slotBadge);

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

    const why = document.createElement("p");
    why.className = "concierge-chef-why";
    why.textContent = `Why it fits: ${dish.chefNote}`;

    body.appendChild(header);
    body.appendChild(desc);
    body.appendChild(why);

    card.appendChild(imgWrap);
    card.appendChild(body);
    col.appendChild(card);
    return col;
  }

  function renderAlternates(alternates) {
    const altGrid = document.getElementById("alternatePicksGrid");
    if (!altGrid) return;
    altGrid.replaceChildren();

    if (alternates.length === 0) return;
    const start = state.altOffset % alternates.length;
    const slice = [alternates[start], alternates[(start + 1) % alternates.length]].filter(Boolean);

    slice.forEach(({ dish, score }) => {
      const col = document.createElement("div");
      col.className = "col-md-6";

      const box = document.createElement("div");
      box.className = "concierge-alt-card";

      const thumb = document.createElement("img");
      thumb.src = dish.image;
      thumb.alt = dish.alt;
      thumb.className = "concierge-alt-thumb";

      const info = document.createElement("div");
      info.className = "flex-grow-1";
      const titleRow = document.createElement("div");
      titleRow.className = "d-flex justify-content-between align-items-baseline gap-2";
      const nameEl = document.createElement("strong");
      nameEl.textContent = dish.name;
      const metaEl = document.createElement("span");
      metaEl.className = "small text-muted";
      metaEl.textContent = `$${dish.price}`;
      titleRow.appendChild(nameEl);
      titleRow.appendChild(metaEl);

      const desc = document.createElement("p");
      desc.className = "small text-muted mb-2 mt-1";
      desc.textContent = dish.description;

      const addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "btn-tag-dish";
      addBtn.textContent = "+ Include in Booking";
      addBtn.addEventListener("click", () => {
        const added = addBtn.classList.toggle("selected");
        addBtn.textContent = added ? "✓ Added" : "+ Include in Booking";
        if (state.lastCurated) {
          if (added && !state.lastCurated.dishes.includes(dish.name)) {
            state.lastCurated.dishes.push(dish.name);
          } else if (!added) {
            state.lastCurated.dishes = state.lastCurated.dishes.filter(n => n !== dish.name);
          }
        }
        showToast(added ? `Added "${dish.name}" to your curated table notes.` : `Removed "${dish.name}".`);
      });

      info.appendChild(titleRow);
      info.appendChild(desc);
      info.appendChild(addBtn);

      box.appendChild(thumb);
      box.appendChild(info);
      col.appendChild(box);
      altGrid.appendChild(col);
    });
  }

  function showResults() {
    wizardEl?.classList.add("d-none");
    progressHeader?.classList.add("d-none");
    resultsEl?.classList.remove("d-none");

    const persona = buildPersonaCopy();
    const titleEl = document.getElementById("resultPersonaTitle");
    const reasonEl = document.getElementById("resultPersonaReason");
    if (titleEl) titleEl.textContent = persona.title;
    if (reasonEl) reasonEl.textContent = persona.reason;

    const badgesEl = document.getElementById("resultMoodBadges");
    if (badgesEl) {
      badgesEl.replaceChildren();
      ["meal", "mood", "feeling", "occasion", "dietary"].forEach(k => {
        const lbl = findOptionLabel(k, state.answers[k]);
        if (!lbl) return;
        const b = document.createElement("span");
        b.className = "dish-tag";
        b.textContent = lbl;
        badgesEl.appendChild(b);
      });
    }

    const { trio, alternates } = buildRecommendations();
    const trioGrid = document.getElementById("recommendedTrioGrid");
    if (trioGrid) {
      trioGrid.replaceChildren();
      trio.forEach(entry => trioGrid.appendChild(renderTrioCard(entry)));
    }

    const occasionMap = {
      casual: "",
      date: "date",
      anniversary: "anniversary",
      birthday: "birthday",
      business: "business",
      gathering: "other"
    };
    const mealTimeMap = {
      breakfast: "09:30",
      lunch: "13:00",
      dinner: "19:30",
      dessert: "20:30",
      any: "19:30"
    };

    state.lastCurated = {
      dishes: trio.map(t => t.dish.name),
      occasion: occasionMap[state.answers.occasion] || "",
      suggestedTime: mealTimeMap[state.answers.meal] || "19:30",
      moodLabel: `${findOptionLabel("mood", state.answers.mood) || "Balanced"} / ${findOptionLabel("feeling", state.answers.feeling) || "Custom"}`
    };

    renderAlternates(alternates);
    resultsEl?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ─── Event Wiring ─────────────────────────────────────────────── */
  prevBtn?.addEventListener("click", () => {
    if (state.stepIndex > 0) {
      state.stepIndex--;
      renderStep();
    }
  });

  nextBtn?.addEventListener("click", () => {
    const q = QUESTIONS[state.stepIndex];
    if (!state.answers[q.key]) {
      showToast("Choose an option or click 'Any / Surprise Me' to continue.", true);
      return;
    }
    if (state.stepIndex < QUESTIONS.length - 1) {
      state.stepIndex++;
      renderStep();
    } else {
      showResults();
    }
  });

  skipBtn?.addEventListener("click", () => {
    const q = QUESTIONS[state.stepIndex];
    if (!state.answers[q.key]) {
      state.answers[q.key] = q.options[0].value;
    }
    if (state.stepIndex < QUESTIONS.length - 1) {
      state.stepIndex++;
      renderStep();
    } else {
      showResults();
    }
  });

  function resetQuiz() {
    state.stepIndex = 0;
    state.altOffset = 0;
    state.answers = { meal: "dinner", mood: null, feeling: null, occasion: "casual", dietary: "all", spice: "medium" };
    resultsEl?.classList.add("d-none");
    wizardEl?.classList.remove("d-none");
    progressHeader?.classList.remove("d-none");
    renderStep();
  }

  document.getElementById("quickResetBtn")?.addEventListener("click", resetQuiz);
  document.getElementById("retakeQuizBtn")?.addEventListener("click", resetQuiz);

  document.getElementById("shuffleAltsBtn")?.addEventListener("click", () => {
    state.altOffset += 2;
    const { alternates } = buildRecommendations();
    renderAlternates(alternates);
  });

  document.getElementById("bookWithPicksBtn")?.addEventListener("click", () => {
    if (!state.lastCurated) return;
    localStorage.setItem(CURATED_STORAGE_KEY, JSON.stringify(state.lastCurated));
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(state.lastCurated.dishes));
    window.location.href = "index.html#contact";
  });

  renderStep();
})();
