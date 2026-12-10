/**
 * Ember & Oak — Optional Customer Account & Private Reservations Portal
 */
(function () {
  "use strict";

  const API_BASE_URL = (window.EMBER_CONFIG && window.EMBER_CONFIG.apiBaseUrl) || "http://localhost:8080/api";
  const THEME_KEY = "eo-theme";
  const AUTH_TOKEN_KEY = "eo-auth-token";
  const AUTH_USER_KEY = "eo-auth-user";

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

  let mode = "login"; // "login" | "register"
  const authSection = document.getElementById("authSection");
  const dashboardSection = document.getElementById("dashboardSection");
  const authForm = document.getElementById("authForm");
  const authError = document.getElementById("authError");
  const authSubmitBtn = document.getElementById("authSubmitBtn");
  const tabLoginBtn = document.getElementById("tabLoginBtn");
  const tabRegisterBtn = document.getElementById("tabRegisterBtn");
  const myBookingsList = document.getElementById("myBookingsList");

  function getAuthSession() {
    try {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      const user = JSON.parse(localStorage.getItem(AUTH_USER_KEY) || "null");
      if (!token || !user) return null;
      return { token, user };
    } catch {
      return null;
    }
  }

  function saveAuthSession(token, user) {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    updateNavbarUser(user);
  }

  function clearAuthSession() {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
    updateNavbarUser(null);
  }

  function updateNavbarUser(user) {
    const btn = document.getElementById("navAccountBtn");
    if (!btn) return;
    const signedIn = Boolean(user?.fullName);
    btn.classList.toggle("is-signed-in", signedIn);
    const label = signedIn ? `Account (${user.fullName})` : "Account & My Reservations";
    btn.setAttribute("title", label);
    btn.setAttribute("aria-label", label);
  }

  function setMode(nextMode) {
    mode = nextMode;
    const isReg = mode === "register";
    tabLoginBtn?.classList.toggle("active", !isReg);
    tabRegisterBtn?.classList.toggle("active", isReg);
    document.querySelectorAll(".register-only").forEach(el => el.classList.toggle("d-none", !isReg));
    if (authSubmitBtn) authSubmitBtn.textContent = isReg ? "Create Account & Continue" : "Sign In";
    const fullNameInput = document.getElementById("authFullName");
    const phoneInput = document.getElementById("authPhone");
    if (fullNameInput) fullNameInput.required = isReg;
    if (phoneInput) phoneInput.required = isReg;
    authError?.classList.add("d-none");
  }

  tabLoginBtn?.addEventListener("click", () => setMode("login"));
  tabRegisterBtn?.addEventListener("click", () => setMode("register"));

  function showAuthError(msg) {
    if (!authError) return;
    authError.textContent = msg;
    authError.classList.remove("d-none");
  }

  async function renderView() {
    const session = getAuthSession();
    updateNavbarUser(session?.user || null);

    if (!session) {
      authSection?.classList.remove("d-none");
      dashboardSection?.classList.add("d-none");
      return;
    }

    authSection?.classList.add("d-none");
    dashboardSection?.classList.remove("d-none");

    const nameEl = document.getElementById("dashWelcomeName");
    const metaEl = document.getElementById("dashUserMeta");
    if (nameEl) nameEl.textContent = session.user.fullName;
    if (metaEl) metaEl.textContent = `${session.user.email} · ${session.user.phone}`;

    await loadMyBookings(session.token);
  }

  async function loadMyBookings(token) {
    if (!myBookingsList) return;
    myBookingsList.replaceChildren();

    try {
      const res = await fetch(`${API_BASE_URL}/my/bookings`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.status === 401) {
        clearAuthSession();
        await renderView();
        showAuthError("Your session expired. Please sign in again to view your reservations.");
        return;
      }
      if (!res.ok) throw new Error("Unable to fetch reservations.");

      const bookings = await res.json();
      if (bookings.length === 0) {
        const emptyBox = document.createElement("div");
        emptyBox.className = "p-4 text-center account-empty-box";
        const p = document.createElement("p");
        p.className = "text-muted mb-3";
        p.textContent = "You have no reservations under this account yet.";
        const cta = document.createElement("a");
        cta.href = "index.html#contact";
        cta.className = "btn btn-primary-fire";
        cta.textContent = "Book a Table";
        emptyBox.appendChild(p);
        emptyBox.appendChild(cta);
        myBookingsList.appendChild(emptyBox);
        return;
      }

      bookings.forEach(b => {
        const card = document.createElement("div");
        card.className = "p-3 account-booking-card d-flex flex-wrap justify-content-between align-items-center gap-3";

        const info = document.createElement("div");
        const title = document.createElement("div");
        title.className = "fw-bold";
        title.textContent = `Reservation #${b.id} · Table #${b.tableNumber} (${b.tableLocation})`;

        const when = document.createElement("div");
        when.className = "small text-muted";
        const occ = b.occasion ? ` · Occasion: ${b.occasion}` : "";
        when.textContent = `${b.bookingDate} at ${b.timeSlot} · ${b.partySize} guests${occ}`;

        info.appendChild(title);
        info.appendChild(when);

        if (b.notes) {
          const notes = document.createElement("div");
          notes.className = "small mt-1";
          notes.textContent = `Notes: ${b.notes}`;
          info.appendChild(notes);
        }

        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "btn btn-sm btn-outline-danger";
        cancelBtn.textContent = "Cancel Booking";
        cancelBtn.addEventListener("click", () => cancelMyBooking(b.id, token));

        card.appendChild(info);
        card.appendChild(cancelBtn);
        myBookingsList.appendChild(card);
      });
    } catch {
      const err = document.createElement("p");
      err.className = "text-muted small mb-0";
      err.textContent = "Could not connect to the backend at http://localhost:8080.";
      myBookingsList.appendChild(err);
    }
  }

  async function cancelMyBooking(id, token) {
    try {
      const res = await fetch(`${API_BASE_URL}/bookings/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.status === 401) {
        clearAuthSession();
        await renderView();
        return;
      }
      if (!res.ok) {
        showToast("Could not cancel this reservation.", true);
        return;
      }
      showToast(`Cancelled reservation #${id}.`);
      await loadMyBookings(token);
    } catch {
      showToast("Backend unreachable on localhost:8080.", true);
    }
  }

  authForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    authError?.classList.add("d-none");

    const email = document.getElementById("authEmail")?.value.trim() || "";
    const password = document.getElementById("authPassword")?.value || "";
    const fullName = document.getElementById("authFullName")?.value.trim() || "";
    const phone = document.getElementById("authPhone")?.value.trim() || "";

    if (!email || !password || (mode === "register" && (!fullName || !phone))) {
      showAuthError("Please fill in all required fields.");
      return;
    }

    const endpoint = mode === "register" ? "/auth/register" : "/auth/login";
    const payload = mode === "register"
      ? { fullName, email, phone, password }
      : { email, password };

    if (authSubmitBtn) authSubmitBtn.disabled = true;
    try {
      const res = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        const extra = data.fieldErrors ? " (" + Object.values(data.fieldErrors).join(", ") + ")" : "";
        showAuthError(`${data.message || "Authentication failed"}${extra}`);
        return;
      }

      saveAuthSession(data.token, data.user);
      authForm.reset();
      showToast(`Signed in as ${data.user.fullName}.`);
      await renderView();
    } catch {
      showAuthError("Could not reach the backend at http://localhost:8080.");
    } finally {
      if (authSubmitBtn) authSubmitBtn.disabled = false;
    }
  });

  document.getElementById("signOutBtn")?.addEventListener("click", async () => {
    clearAuthSession();
    showToast("Signed out.");
    await renderView();
  });

  document.getElementById("refreshMyBookingsBtn")?.addEventListener("click", async () => {
    const s = getAuthSession();
    if (s) await loadMyBookings(s.token);
  });

  if (new URLSearchParams(window.location.search).get("mode") === "register") {
    setMode("register");
  } else {
    setMode("login");
  }
  renderView();
})();
