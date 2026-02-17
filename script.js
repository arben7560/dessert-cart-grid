// script.js

const RES_KEY = "dessert-reservation";

function saveReservation(res) {
  localStorage.setItem(RES_KEY, JSON.stringify(res));
}

// =======================
// LOCAL STORAGE
// =======================

const STORAGE_KEY = "dessert-cart";

function saveCart(cart) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
}

function loadCart() {
  const data = localStorage.getItem(STORAGE_KEY);
  return data ? JSON.parse(data) : {};
}

// =======================
// CACHE SELECTORS
// =======================

const productsEl = document.querySelector(".products");
const itemCarts = document.querySelector(".cart__items");
const totalEl = document.querySelector(".cart__total");
const cartCountEl = document.querySelector(".cart__count");

let cart = loadCart(); // état global du panier

// =======================
// UI HELPERS
// =======================

function syncProductUI(productEl, qty) {
  const addPill = productEl.querySelector('[data-action="add"]');
  const qtyPill = productEl.querySelector("[data-qty]");
  const countEl = productEl.querySelector("[data-count]");
  const media = productEl.querySelector(".product__media");

  countEl.textContent = qty;

  const showQty = qty > 0;
  addPill.classList.toggle("is-hidden", showQty);
  qtyPill.classList.toggle("is-hidden", !showQty);
  media.classList.toggle("active", showQty);
}

function updateCartTotals() {
  let total = 0;
  let itemsCount = 0;

  itemCarts.querySelectorAll(".cart__item").forEach((li) => {
    const qty = parseInt(li.querySelector("[data-cart-qty]").textContent, 10);
    const unit = parseFloat(li.dataset.unitPrice);

    itemsCount += qty;
    total += qty * unit;

    li.querySelector("[data-cart-line-price]").textContent =
      `$${(qty * unit).toFixed(2)}`;
  });

  totalEl.textContent = `$${total.toFixed(2)}`;
  cartCountEl.textContent = `(${itemsCount})`;
}

function getUnitPrice(productEl) {
  return parseFloat(
    productEl.querySelector(".product__price").textContent.replace("$", "")
  );
}

function ensureCartLine(productEl) {
  const id = productEl.dataset.product;
  const name = productEl.querySelector(".product__name").textContent;
  const unitPrice = getUnitPrice(productEl);

  let li = itemCarts.querySelector(`[data-product="${id}"]`);
  if (li) return li;

  li = document.createElement("li");
  li.className = "cart__item";
  li.dataset.product = id;
  li.dataset.unitPrice = unitPrice;

  li.innerHTML = `
    <p class="cart__item-name">${name}</p>
    <p class="cart__item-meta">
      <span class="cart__qty" data-cart-qty>0</span>
      <span class="cart__muted">@ $${unitPrice.toFixed(2)}</span>
      <span class="cart__price" data-cart-line-price>$0.00</span>
    </p>
    <button class="cart__remove" data-action="remove" aria-label="Retirer ${name}">×</button>
  `;

  itemCarts.appendChild(li);
  return li;
}

function setCartQty(productEl, qty) {
  const id = productEl.dataset.product;

  if (qty <= 0) {
    delete cart[id];
    const line = itemCarts.querySelector(`[data-product="${id}"]`);
    if (line) line.remove();
  } else {
    cart[id] = qty;
    const li = ensureCartLine(productEl);
    li.querySelector("[data-cart-qty]").textContent = qty;
  }

  saveCart(cart);
}

// =======================
// EVENTS
// =======================

function onProductsClick(e) {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;

  const productEl = btn.closest(".product");
  const id = productEl.dataset.product;

  let qty = cart[id] || 0;

  if (btn.dataset.action === "add" || btn.dataset.action === "inc") {
    qty++;
  }

  if (btn.dataset.action === "dec") {
    if (qty === 0) return;
    qty--;
  }

  syncProductUI(productEl, qty);
  setCartQty(productEl, qty);
  updateCartTotals();
}

function onCartClick(e) {
  const btn = e.target.closest('[data-action="remove"]');
  if (!btn) return;

  const item = btn.closest(".cart__item");
  const id = item.dataset.product;

  delete cart[id];
  saveCart(cart);

  item.remove();

  const productEl = document.querySelector(`.product[data-product="${id}"]`);
  if (productEl) syncProductUI(productEl, 0);

  updateCartTotals();
}

// =======================
// RESTORE CART ON LOAD
// =======================

function restoreCart() {
  Object.entries(cart).forEach(([id, qty]) => {
    const productEl = document.querySelector(`.product[data-product="${id}"]`);
    if (!productEl) return;

    syncProductUI(productEl, qty);

    const li = ensureCartLine(productEl);
    li.querySelector("[data-cart-qty]").textContent = qty;
  });

  updateCartTotals();
}

// =======================
// INIT (INDEX PAGE ONLY)
// =======================

// Si on n'est pas sur la page index (ex: checkout.html), on ne lance rien.
if (!productsEl || !itemCarts || !totalEl || !cartCountEl) {
  // Le script est chargé sur une page qui n'a pas le shop (ex: checkout.html)
  // => on stoppe ici pour éviter tout effet de bord.
} else {
  function init() {
    document.querySelectorAll(".product").forEach((p) => syncProductUI(p, 0));

    restoreCart();

    productsEl.addEventListener("click", onProductsClick);
    itemCarts.addEventListener("click", onCartClick);
  }

  init();

  // Confirm & Pay -> go to checkout + start reservation
  const checkoutBtn = document.querySelector("#checkout-btn");

  // ✅ Guard : si le bouton n'existe pas, on ne fait rien
  if (checkoutBtn) {
    checkoutBtn.addEventListener("click", () => {
      // si panier vide, on ne fait rien
      const hasItems = Object.values(cart).some((q) => q > 0);
      if (!hasItems) return;

      // créer / relancer une réservation de 15 min
      const res = { expiresAt: Date.now() + 15 * 60 * 1000 };
      saveReservation(res);

      // aller sur la page checkout
      window.location.href = "checkout.html";
    });
  }
}

