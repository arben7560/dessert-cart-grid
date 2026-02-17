

// checkout.js
const CART_KEY = "dessert-cart";
const RES_KEY = "dessert-reservation";

// --- helpers storage ---
function loadCart() {
  const data = localStorage.getItem(CART_KEY);
  return data ? JSON.parse(data) : {};
}
function clearCart() {
  localStorage.removeItem(CART_KEY);
}
function loadReservation() {
  const data = localStorage.getItem(RES_KEY);
  return data ? JSON.parse(data) : null;
}
function saveReservation(res) {
  localStorage.setItem(RES_KEY, JSON.stringify(res));
}
function clearReservation() {
  localStorage.removeItem(RES_KEY);
}

// --- dom ---
const itemsEl = document.querySelector("[data-checkout-items]");
const subtotalEl = document.querySelector("[data-subtotal]");
const shippingEl = document.querySelector("[data-shipping]");
const totalEl = document.querySelector("[data-total]");
const timerEl = document.querySelector("[data-timer]");
const expiredNote = document.querySelector("[data-expired-note]");

const shipForm = document.querySelector("[data-shipping-form]");
const shipStandardPriceEl = document.querySelector("[data-ship-standard]");
const shipExpressPriceEl = document.querySelector("[data-ship-express]");

const payBtn = document.querySelector("[data-pay]");
const cancelBtn = document.querySelector("[data-cancel]");

const modal = document.querySelector("[data-modal]");
const modalCloseEls = document.querySelectorAll("[data-close], [data-new-order]");
// Cancel confirmation modal
const cancelModal = document.querySelector("[data-cancel-modal]");
const cancelModalCloseEls = document.querySelectorAll("[data-cancel-close], [data-cancel-no]");
const cancelYesBtn = document.querySelector("[data-cancel-yes]");

// --- catalog pricing (front-only) ---
const PRICE_MAP = {
  waffle: 6.5,
  "creme-brulee": 7.0,
  macaron: 8.0,
  tiramisu: 5.5,
  baklava: 4.0,
  pie: 5.0,
};

const NAME_MAP = {
  waffle: "Waffle with Berries",
  "creme-brulee": "Vanilla Bean Crème Brûlée",
  macaron: "Macaron Mix of Five",
  tiramisu: "Classic Tiramisu",
  baklava: "Pistachio Baklava",
  pie: "Lemon Meringue Pie",
};

function money(n) {
  return `$${n.toFixed(2)}`;
}

function calcShipping(subtotal, mode) {
  if (mode === "express") return 7.5;
  return subtotal >= 20 ? 0 : 3.5;
}

function getShippingMode() {
  // ✅ si le form n'existe pas, fallback
  if (!shipForm) return "standard";
  const checked = shipForm.querySelector('input[name="shipping"]:checked');
  return checked ? checked.value : "standard";
}

// --- render ---
function renderCart(cart) {
  if (!itemsEl) return { subtotal: 0 };

  itemsEl.innerHTML = "";
  const entries = Object.entries(cart).filter(([, qty]) => qty > 0);

  if (entries.length === 0) {
    itemsEl.innerHTML = `
      <li class="checkout__item">
        <div>
          <p class="checkout__item-name">Your cart is empty</p>
          <p class="checkout__item-meta">Go back and add items.</p>
        </div>
      </li>
    `;
    return { subtotal: 0 };
  }

  let subtotal = 0;

  for (const [id, qty] of entries) {
    const unit = PRICE_MAP[id] ?? 0;
    const name = NAME_MAP[id] ?? id;
    const line = unit * qty;
    subtotal += line;

    const li = document.createElement("li");
    li.className = "checkout__item";
    li.innerHTML = `
      <div>
        <p class="checkout__item-name">${name}</p>
        <p class="checkout__item-meta">
          <span class="cart__qty">${qty}x</span>
          <span class="cart__muted">@ ${money(unit)}</span>
        </p>
      </div>
      <div style="font-weight:800;">${money(line)}</div>
    `;
    itemsEl.appendChild(li);
  }

  return { subtotal };
}

function renderTotals(subtotal) {
  if (!subtotalEl || !shippingEl || !totalEl) return;

  const mode = getShippingMode();
  const shipping = calcShipping(subtotal, mode);
  const total = subtotal + shipping;

  subtotalEl.textContent = money(subtotal);
  shippingEl.textContent = money(shipping);
  totalEl.textContent = money(total);

  if (shipStandardPriceEl) {
    shipStandardPriceEl.textContent = money(calcShipping(subtotal, "standard"));
  }
  if (shipExpressPriceEl) {
    shipExpressPriceEl.textContent = money(calcShipping(subtotal, "express"));
  }
}

// --- reservation timer ---
let tickHandle = null;

function formatMMSS(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = String(Math.floor(totalSec / 60)).padStart(2, "0");
  const s = String(totalSec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function setExpiredState() {
  clearCart();
  clearReservation();

  if (timerEl) timerEl.textContent = "00:00";
  if (expiredNote) expiredNote.hidden = false;

  if (payBtn) payBtn.classList.add("is-disabled");
  if (cancelBtn) cancelBtn.classList.add("is-disabled");
  if (shipForm) shipForm.classList.add("is-disabled");

  const cart = loadCart();
  renderCart(cart);
  renderTotals(0);
}

function startTimer(reservation) {
  if (!timerEl) return;

  if (tickHandle) clearInterval(tickHandle);

  function tick() {
    const remaining = reservation.expiresAt - Date.now();
    timerEl.textContent = formatMMSS(remaining);

    if (remaining <= 0) {
      clearInterval(tickHandle);
      tickHandle = null;
      setExpiredState();
    }
  }

  tick();
  tickHandle = setInterval(tick, 250);
}

// --- modal ---
function openModal() {
  if (!modal) return;
  modal.classList.remove("is-hidden");
}
function closeModal() {
  if (!modal) return;
  modal.classList.add("is-hidden");
}

function openCancelModal() {
  if (!cancelModal) return;
  cancelModal.classList.remove("is-hidden");
}

function closeCancelModal() {
  if (!cancelModal) return;
  cancelModal.classList.add("is-hidden");
}


// --- actions ---
function initReservationIfNeeded() {
  const cart = loadCart();
  const hasItems = Object.values(cart).some((q) => q > 0);

  if (!hasItems) {
    if (payBtn) payBtn.classList.add("is-disabled");
    if (cancelBtn) cancelBtn.classList.add("is-disabled");
    if (shipForm) shipForm.classList.add("is-disabled");
    if (timerEl) timerEl.textContent = "00:00";
    if (expiredNote) expiredNote.hidden = true;
    return;
  }

  let res = loadReservation();

  // create reservation only once (persist)
  if (!res || typeof res.expiresAt !== "number") {
    res = { expiresAt: Date.now() + 15 * 60 * 1000 };
    saveReservation(res);
  }

  if (res.expiresAt <= Date.now()) {
    setExpiredState();
    return;
  }

  if (expiredNote) expiredNote.hidden = true;
  startTimer(res);
}

function onShippingChange() {
  const cart = loadCart();
  const { subtotal } = renderCart(cart);
  renderTotals(subtotal);
}

function onCancel() {
  // si déjà expiré / disabled, ne rien faire
  if (cancelBtn && cancelBtn.classList.contains("is-disabled")) return;
  openCancelModal();
}


function onPay() {
  const res = loadReservation();
  if (!res || res.expiresAt <= Date.now()) {
    setExpiredState();
    return;
  }

  // ✅ ouvrir la modale
  openModal();

  // ✅ on peut désactiver les boutons après paiement
  if (payBtn) payBtn.classList.add("is-disabled");
  if (cancelBtn) cancelBtn.classList.add("is-disabled");
  if (shipForm) shipForm.classList.add("is-disabled");

  // ✅ on vide panier + réservation (checkout terminé)
  clearCart();
  clearReservation();
}

// --- init ---
function init() {
  // ✅ sécurité : s'assurer que la modale est cachée au chargement
  closeModal();
  closeCancelModal();

  const cart = loadCart();
  const { subtotal } = renderCart(cart);
  renderTotals(subtotal);

  initReservationIfNeeded();

  if (shipForm) shipForm.addEventListener("change", onShippingChange);
  if (cancelBtn) cancelBtn.addEventListener("click", onCancel);
  if (payBtn) payBtn.addEventListener("click", onPay);

  modalCloseEls.forEach((el) => el.addEventListener("click", closeModal));

  // Fermer modale annulation (Non + backdrop)
cancelModalCloseEls.forEach((el) => el.addEventListener("click", closeCancelModal));

// Oui = annuler définitivement + reset + retour index
if (cancelYesBtn) {
  cancelYesBtn.addEventListener("click", () => {
    clearCart();
    clearReservation();
    // optionnel: fermer modale avant redirection
    closeCancelModal();
    window.location.href = "index.html";
  });
}


  document.addEventListener("keydown", (e) => {
     if (e.key === "Escape") {
    closeModal();       // modale paiement
    closeCancelModal(); // modale annulation
  }
  });
}

init();
