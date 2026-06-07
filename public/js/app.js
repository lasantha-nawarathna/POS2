const API = '/api';
let state = {
  products: [],
  categories: [],
  cart: [],
  settings: {},
  activeCategory: 'all',
  taxRate: 0,
  discount: { value: 0, type: 'amount' },
  currentUser: null
};

const $ = id => document.getElementById(id);
const $$ = sel => document.querySelectorAll(sel);

const currency = v => `${state.settings.currency_symbol || '$'}${Number(v || 0).toFixed(2)}`;

function toast(message, type = 'success') {
  const div = document.createElement('div');
  div.className = `toast ${type === 'error' ? 'error' : ''}`;
  div.textContent = message;
  document.getElementById('toast-root').appendChild(div);
  setTimeout(() => div.remove(), 3000);
}

async function api(path, options = {}) {
  const res = await fetch(API + path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(err.error || 'Request failed');
  }
  return res.json();
}

async function loadSettings() {
  state.settings = await api('/settings');
  state.taxRate = parseFloat(state.settings.tax_rate || 0);
  $('store-name').textContent = state.settings.store_name || 'POS';
  $('tax-rate').textContent = state.taxRate;
}

async function loadCategories() {
  state.categories = await api('/categories');
  renderCategories();
}

function renderCategories() {
  const container = $('categories');
  container.innerHTML = '<button class="category-btn active" data-category="all">🛒 All</button>';
  state.categories.forEach(c => {
    const btn = document.createElement('button');
    btn.className = 'category-btn';
    btn.dataset.category = c.id;
    btn.innerHTML = `<span>${c.icon || '📦'}</span> ${c.name}`;
    container.appendChild(btn);
  });
  container.querySelectorAll('.category-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.activeCategory = btn.dataset.category;
      renderProducts();
    });
  });
}

async function loadProducts() {
  state.products = await api('/products?active=1');
  renderProducts();
}

function renderProducts() {
  const search = $('search').value.toLowerCase();
  const filtered = state.products.filter(p => {
    if (state.activeCategory !== 'all' && String(p.category_id) !== String(state.activeCategory)) return false;
    if (search && !p.name.toLowerCase().includes(search) && !(p.barcode && p.barcode.includes(search))) return false;
    return true;
  });

  const container = $('products');
  if (filtered.length === 0) {
    container.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">
      <div class="icon">🔍</div><p>No products found</p></div>`;
    return;
  }

  container.innerHTML = filtered.map(p => {
    let stockClass = '';
    if (p.stock <= 0) stockClass = 'out';
    else if (p.stock <= p.stock_alert) stockClass = 'low';
    return `
      <div class="product-card ${p.stock <= 0 ? 'out-of-stock' : ''}" data-id="${p.id}">
        <div class="stock-badge ${stockClass}">${p.stock <= 0 ? 'Out' : p.stock}</div>
        <div class="emoji">${getProductEmoji(p)}</div>
        <div class="name">${escapeHtml(p.name)}</div>
        <div class="price">${currency(p.price)}</div>
      </div>
    `;
  }).join('');

  container.querySelectorAll('.product-card:not(.out-of-stock)').forEach(card => {
    card.addEventListener('click', () => {
      const product = state.products.find(p => p.id == card.dataset.id);
      if (product) addToCart(product);
    });
  });
}

function getProductEmoji(p) {
  if (p.image) return `<img src="${p.image}" style="width:60px;height:60px;object-fit:cover;border-radius:8px;">`;
  const map = {
    'Beverages': '🥤', 'Food': '🍔', 'Snacks': '🍿', 'Dairy': '🥛',
    'Bakery': '🍞', 'Fruits': '🍎', 'Electronics': '🔌', 'Household': '🏠'
  };
  return map[p.category_name] || '📦';
}

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, m => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  }[m]));
}

function addToCart(product) {
  const existing = state.cart.find(c => c.product_id === product.id);
  if (existing) {
    if (product.stock > 0 && existing.quantity >= product.stock) {
      toast('Not enough stock', 'error');
      return;
    }
    existing.quantity += 1;
    existing.subtotal = existing.quantity * existing.unit_price;
  } else {
    state.cart.push({
      product_id: product.id,
      name: product.name,
      unit_price: product.price,
      quantity: 1,
      subtotal: product.price,
      stock: product.stock,
      taxable: product.taxable
    });
  }
  renderCart();
}

function renderCart() {
  const itemsEl = $('cart-items');
  const count = state.cart.reduce((sum, c) => sum + c.quantity, 0);
  $('cart-count').textContent = count;
  $('btn-checkout').disabled = count === 0;

  if (state.cart.length === 0) {
    itemsEl.innerHTML = `<div class="cart-empty">
      <div class="icon">🛒</div>
      <p>Cart is empty</p>
      <p style="font-size:13px;margin-top:8px;">Tap a product to add</p>
    </div>`;
  } else {
    itemsEl.innerHTML = state.cart.map((item, i) => `
      <div class="cart-item">
        <div class="item-info">
          <div class="item-name">${escapeHtml(item.name)}</div>
          <div class="item-price">${currency(item.unit_price)} × ${item.quantity}</div>
        </div>
        <div class="item-subtotal">${currency(item.subtotal)}</div>
        <div class="item-controls">
          <button class="qty-btn minus" data-i="${i}" data-act="dec">−</button>
          <span class="qty-display">${item.quantity}</span>
          <button class="qty-btn plus" data-i="${i}" data-act="inc">+</button>
          <button class="qty-btn" data-i="${i}" data-act="rm" style="margin-left:auto;background:#c0392b;">🗑️</button>
        </div>
      </div>
    `).join('');

    itemsEl.querySelectorAll('.qty-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = +btn.dataset.i;
        const act = btn.dataset.act;
        if (act === 'inc') {
          if (state.cart[i].quantity + 1 > state.cart[i].stock) {
            toast('Not enough stock', 'error');
            return;
          }
          state.cart[i].quantity += 1;
        } else if (act === 'dec') {
          state.cart[i].quantity -= 1;
          if (state.cart[i].quantity <= 0) state.cart.splice(i, 1);
        } else if (act === 'rm') {
          state.cart.splice(i, 1);
        }
        renderCart();
      });
    });
  }
  updateTotals();
}

function calcTotals() {
  const subtotal = state.cart.reduce((s, c) => s + c.subtotal, 0);
  let discountAmount = 0;
  if (state.discount.value > 0) {
    discountAmount = state.discount.type === 'percent'
      ? subtotal * state.discount.value / 100
      : state.discount.value;
  }
  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const tax = state.taxRate > 0 ? afterDiscount * state.taxRate / 100 : 0;
  const total = afterDiscount + tax;
  return { subtotal, discountAmount, tax, total };
}

function updateTotals() {
  const { subtotal, discountAmount, tax, total } = calcTotals();
  $('subtotal').textContent = currency(subtotal);
  $('tax').textContent = currency(tax);
  $('total').textContent = currency(total);
  if (discountAmount > 0) {
    $('discount-row').style.display = 'flex';
    $('discount').textContent = `-${currency(discountAmount)}`;
  } else {
    $('discount-row').style.display = 'none';
  }
}

function showModal(html) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `<div class="modal-overlay">${html}</div>`;
  root.querySelector('.modal-overlay').addEventListener('click', e => {
    if (e.target.classList.contains('modal-overlay')) closeModal();
  });
  return root.querySelector('.modal');
}

function closeModal() {
  document.getElementById('modal-root').innerHTML = '';
}

function showDiscountModal() {
  const modal = showModal(`
    <div class="modal" style="max-width:480px;">
      <div class="modal-header">
        <h2>🏷️ Apply Discount</h2>
        <button class="close-btn" onclick="closeModal()">✕</button>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label>Discount Type</label>
          <div class="payment-methods" style="grid-template-columns:1fr 1fr;">
            <div class="payment-method ${state.discount.type === 'amount' ? 'active' : ''}" data-type="amount">
              <div class="pm-icon">💵</div>Fixed Amount
            </div>
            <div class="payment-method ${state.discount.type === 'percent' ? 'active' : ''}" data-type="percent">
              <div class="pm-icon">%</div>Percentage
            </div>
          </div>
        </div>
        <div class="form-group">
          <label>Value</label>
          <input type="number" id="discount-value" min="0" step="0.01" value="${state.discount.value}">
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" style="width:auto;" onclick="state.discount={value:0,type:'amount'};updateTotals();closeModal();">Remove</button>
        <button class="btn btn-primary" style="width:auto;" id="apply-discount">Apply</button>
      </div>
    </div>
  `);
  modal.querySelectorAll('.payment-method').forEach(el => {
    el.addEventListener('click', () => {
      modal.querySelectorAll('.payment-method').forEach(e => e.classList.remove('active'));
      el.classList.add('active');
      state.discount.type = el.dataset.type;
    });
  });
  modal.querySelector('#apply-discount').addEventListener('click', () => {
    state.discount.value = parseFloat(modal.querySelector('#discount-value').value) || 0;
    updateTotals();
    closeModal();
    toast('Discount applied');
  });
}

function showCheckoutModal() {
  const { subtotal, discountAmount, tax, total } = calcTotals();
  let paymentMethod = 'cash';
  let cashTendered = total;

  const modal = showModal(`
    <div class="modal">
      <div class="modal-header">
        <h2>💳 Checkout</h2>
        <button class="close-btn" onclick="closeModal()">✕</button>
      </div>
      <div class="modal-body">
        <div style="background:#2a3140;padding:16px;border-radius:12px;margin-bottom:20px;">
          <div class="summary-row"><span>Subtotal</span><span>${currency(subtotal)}</span></div>
          ${discountAmount > 0 ? `<div class="summary-row"><span>Discount</span><span style="color:#e74c3c;">-${currency(discountAmount)}</span></div>` : ''}
          <div class="summary-row"><span>Tax (${state.taxRate}%)</span><span>${currency(tax)}</span></div>
          <div class="summary-row total"><span>TOTAL</span><span>${currency(total)}</span></div>
        </div>

        <div class="form-group">
          <label>Payment Method</label>
          <div class="payment-methods">
            <div class="payment-method active" data-method="cash"><div class="pm-icon">💵</div>Cash</div>
            <div class="payment-method" data-method="card"><div class="pm-icon">💳</div>Card</div>
            <div class="payment-method" data-method="mobile"><div class="pm-icon">📱</div>Mobile</div>
            <div class="payment-method" data-method="other"><div class="pm-icon">📝</div>Other</div>
          </div>
        </div>

        <div id="cash-section">
          <div class="form-group">
            <label>Amount Tendered</label>
            <input type="number" id="cash-tendered" min="0" step="0.01" value="${total.toFixed(2)}">
          </div>
          <div class="cash-tendered">
            <button class="cash-btn" data-amt="${total.toFixed(2)}">${currency(total)}</button>
            <button class="cash-btn exact" data-amt="${(total + 5).toFixed(2)}">${currency(total + 5)}</button>
            <button class="cash-btn" data-amt="${(total + 10).toFixed(2)}">${currency(total + 10)}</button>
            <button class="cash-btn" data-amt="${(total + 20).toFixed(2)}">${currency(total + 20)}</button>
            <button class="cash-btn" data-amt="${(total + 50).toFixed(2)}">${currency(total + 50)}</button>
            <button class="cash-btn" data-amt="${(total + 100).toFixed(2)}">${currency(total + 100)}</button>
            <button class="cash-btn" data-amt="200">${currency(200)}</button>
            <button class="cash-btn" data-amt="500">${currency(500)}</button>
          </div>
          <div id="change-display" class="change-display" style="${total > 0 ? '' : 'display:none;'}">
            <div class="label">CHANGE</div>
            <div class="amount" id="change-amt">${currency(0)}</div>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" style="width:auto;" onclick="closeModal()">Cancel</button>
        <button class="btn btn-success" style="width:auto;min-width:180px;" id="confirm-pay">✓ Confirm Payment</button>
      </div>
    </div>
  `);

  const cashInput = modal.querySelector('#cash-tendered');
  const changeEl = modal.querySelector('#change-amt');
  const changeBox = modal.querySelector('#change-display');

  function updateChange() {
    cashTendered = parseFloat(cashInput.value) || 0;
    const change = cashTendered - total;
    if (change >= 0) {
      changeBox.style.display = 'block';
      changeEl.textContent = currency(change);
      changeEl.style.color = 'white';
    } else {
      changeBox.style.display = 'block';
      changeEl.textContent = `Short ${currency(-change)}`;
      changeBox.style.background = '#c0392b';
    }
  }

  cashInput.addEventListener('input', updateChange);

  modal.querySelectorAll('.cash-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      cashInput.value = btn.dataset.amt;
      updateChange();
    });
  });

  modal.querySelectorAll('.payment-method').forEach(el => {
    el.addEventListener('click', () => {
      modal.querySelectorAll('.payment-method').forEach(e => e.classList.remove('active'));
      el.classList.add('active');
      paymentMethod = el.dataset.method;
      modal.querySelector('#cash-section').style.display = paymentMethod === 'cash' ? 'block' : 'none';
    });
  });

  modal.querySelector('#confirm-pay').addEventListener('click', async () => {
    if (paymentMethod === 'cash' && cashTendered < total) {
      toast('Insufficient payment', 'error');
      return;
    }
    try {
      const result = await api('/sales', {
        method: 'POST',
        body: {
          items: state.cart.map(c => ({
            product_id: c.product_id,
            quantity: c.quantity,
            unit_price: c.unit_price,
            subtotal: c.subtotal
          })),
          customer_id: null,
          subtotal,
          tax,
          discount: discountAmount,
          discount_type: state.discount.type,
          total,
          payment_method: paymentMethod,
          amount_paid: paymentMethod === 'cash' ? cashTendered : total,
          change_due: paymentMethod === 'cash' ? Math.max(0, cashTendered - total) : 0
        }
      });
      closeModal();
      showReceipt(result.id, result.invoice_number);
      state.cart = [];
      state.discount = { value: 0, type: 'amount' };
      renderCart();
      loadProducts();
      toast('Sale completed!');
    } catch (e) {
      toast(e.message, 'error');
    }
  });

  updateChange();
}

async function showReceipt(saleId, invoiceNumber) {
  const sale = await api(`/sales/${saleId}`);
  const itemsHtml = sale.items.map(i => `
    <div class="row">
      <span>${escapeHtml(i.product_name)} × ${i.quantity}</span>
      <span>${currency(i.subtotal)}</span>
    </div>
  `).join('');

  showModal(`
    <div class="modal" style="max-width:420px;">
      <div class="modal-header">
        <h2>🧾 Receipt</h2>
        <button class="close-btn" onclick="closeModal()">✕</button>
      </div>
      <div class="modal-body">
        <div class="receipt">
          <h3>${escapeHtml(state.settings.store_name || 'POS Store')}</h3>
          <div class="info">
            ${escapeHtml(state.settings.store_address || '')}<br>
            ${escapeHtml(state.settings.store_phone || '')}
          </div>
          <hr>
          <div class="row"><span>Invoice:</span><span>${sale.invoice_number}</span></div>
          <div class="row"><span>Date:</span><span>${new Date(sale.created_at).toLocaleString()}</span></div>
          <div class="row"><span>Cashier:</span><span>${escapeHtml(sale.user_name || '-')}</span></div>
          ${sale.customer_name ? `<div class="row"><span>Customer:</span><span>${escapeHtml(sale.customer_name)}</span></div>` : ''}
          <hr>
          ${itemsHtml}
          <hr>
          <div class="row"><span>Subtotal</span><span>${currency(sale.subtotal)}</span></div>
          ${sale.discount > 0 ? `<div class="row"><span>Discount</span><span>-${currency(sale.discount)}</span></div>` : ''}
          <div class="row"><span>Tax</span><span>${currency(sale.tax)}</span></div>
          <div class="row total-row"><span>TOTAL</span><span>${currency(sale.total)}</span></div>
          <div class="row"><span>Paid (${sale.payment_method})</span><span>${currency(sale.amount_paid)}</span></div>
          ${sale.change_due > 0 ? `<div class="row"><span>Change</span><span>${currency(sale.change_due)}</span></div>` : ''}
          <hr>
          <div class="footer">${escapeHtml(state.settings.receipt_footer || 'Thank you!')}</div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" style="width:auto;" onclick="closeModal()">Close</button>
        <button class="btn btn-primary" style="width:auto;" onclick="window.print()">🖨️ Print</button>
      </div>
    </div>
  `);
}

document.addEventListener('DOMContentLoaded', async () => {
  $('search').addEventListener('input', renderProducts);
  $('search').addEventListener('keypress', async e => {
    if (e.key === 'Enter') {
      const q = $('search').value.trim();
      if (!q) return;
      try {
        const p = await api(`/products/barcode/${encodeURIComponent(q)}`);
        addToCart(p);
        $('search').value = '';
        renderProducts();
        toast(`Added: ${p.name}`);
      } catch {
        toast('Product not found', 'error');
      }
    }
  });

  $('btn-clear').addEventListener('click', () => {
    if (state.cart.length === 0) return;
    if (confirm('Clear all items from cart?')) {
      state.cart = [];
      state.discount = { value: 0, type: 'amount' };
      renderCart();
    }
  });

  $('btn-discount').addEventListener('click', showDiscountModal);
  $('btn-checkout').addEventListener('click', showCheckoutModal);
  $('btn-refresh').addEventListener('click', () => { loadProducts(); loadCategories(); toast('Refreshed'); });
  $('btn-admin').addEventListener('click', () => location.href = '/admin');
  $('btn-reports').addEventListener('click', () => location.href = '/reports');

  document.addEventListener('keydown', e => {
    if (e.key === 'F2') { e.preventDefault(); $('search').focus(); }
    if (e.key === 'F4' && !$('btn-checkout').disabled) { e.preventDefault(); showCheckoutModal(); }
    if (e.key === 'Escape') closeModal();
  });

  try {
    await loadSettings();
    await loadCategories();
    await loadProducts();
    renderCart();
  } catch (e) {
    toast('Failed to load: ' + e.message, 'error');
  }
});
