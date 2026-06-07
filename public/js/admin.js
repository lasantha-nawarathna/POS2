const API = '/api';
let currentTab = 'products';
let productsCache = [];
let categoriesCache = [];
let customersCache = [];
let usersCache = [];
let salesCache = [];
let settingsCache = {};

const $ = id => document.getElementById(id);
const currency = v => `${settingsCache.currency_symbol || '$'}${Number(v || 0).toFixed(2)}`;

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

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, m => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  }[m]));
}

function showModal(html) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `<div class="modal-overlay">${html}</div>`;
  root.querySelector('.modal-overlay').addEventListener('click', e => {
    if (e.target.classList.contains('modal-overlay')) closeModal();
  });
  return root.querySelector('.modal');
}

function closeModal() { document.getElementById('modal-root').innerHTML = ''; }

function confirmDialog(msg) { return confirm(msg); }

function setTab(tab) {
  currentTab = tab;
  document.querySelectorAll('.sidebar nav a').forEach(a => a.classList.remove('active'));
  document.querySelector(`.sidebar nav a[data-tab="${tab}"]`).classList.add('active');
  loadTab(tab);
}

async function loadTab(tab) {
  const content = $('content');
  if (tab === 'products') {
    await loadProductsPage(content);
  } else if (tab === 'categories') {
    await loadCategoriesPage(content);
  } else if (tab === 'inventory') {
    await loadInventoryPage(content);
  } else if (tab === 'sales') {
    await loadSalesPage(content);
  } else if (tab === 'customers') {
    await loadCustomersPage(content);
  } else if (tab === 'users') {
    await loadUsersPage(content);
  } else if (tab === 'settings') {
    await loadSettingsPage(content);
  }
}

async function loadProductsPage(content) {
  content.innerHTML = `
    <div class="page-header">
      <h2>📦 Products</h2>
      <div style="display:flex;gap:10px;">
        <input type="text" id="prod-search" placeholder="Search..." style="width:240px;">
        <button class="btn btn-primary" style="width:auto;" id="add-product">+ Add Product</button>
      </div>
    </div>
    <div id="products-list"><p>Loading...</p></div>
  `;
  productsCache = await api('/products');
  renderProducts();
  $('prod-search').addEventListener('input', renderProducts);
  $('add-product').addEventListener('click', () => showProductModal());
}

function renderProducts() {
  const search = ($('prod-search')?.value || '').toLowerCase();
  const filtered = productsCache.filter(p => !search || p.name.toLowerCase().includes(search) || (p.barcode && p.barcode.includes(search)));
  $('products-list').innerHTML = `
    <table class="table">
      <thead>
        <tr>
          <th>Name</th><th>Barcode</th><th>Category</th><th>Price</th><th>Cost</th><th>Stock</th><th>Status</th><th>Actions</th>
        </tr>
      </thead>
      <tbody>
        ${filtered.map(p => `
          <tr>
            <td>${escapeHtml(p.name)}</td>
            <td>${escapeHtml(p.barcode || '-')}</td>
            <td>${escapeHtml(p.category_name || '-')}</td>
            <td>${currency(p.price)}</td>
            <td>${currency(p.cost)}</td>
            <td>${p.stock <= p.stock_alert ? `<span class="badge ${p.stock <= 0 ? 'danger' : 'warning'}">${p.stock}</span>` : p.stock}</td>
            <td>${p.active ? '<span class="badge success">Active</span>' : '<span class="badge danger">Inactive</span>'}</td>
            <td>
              <button class="btn btn-secondary" style="width:auto;padding:8px 12px;min-height:36px;" data-id="${p.id}" data-act="edit">Edit</button>
              <button class="btn btn-secondary" style="width:auto;padding:8px 12px;min-height:36px;" data-id="${p.id}" data-act="stock">Stock</button>
              <button class="btn btn-danger" style="width:auto;padding:8px 12px;min-height:36px;" data-id="${p.id}" data-act="del">Delete</button>
            </td>
          </tr>
        `).join('') || `<tr><td colspan="8" class="empty-state">No products</td></tr>`}
      </tbody>
    </table>
  `;
  $('products-list').querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = +btn.dataset.id;
      const p = productsCache.find(x => x.id === id);
      if (btn.dataset.act === 'edit') showProductModal(p);
      else if (btn.dataset.act === 'stock') showStockModal(p);
      else if (btn.dataset.act === 'del' && confirmDialog('Delete this product?')) deleteProduct(id);
    });
  });
}

async function deleteProduct(id) {
  try {
    await api(`/products/${id}`, { method: 'DELETE' });
    toast('Product deleted');
    productsCache = await api('/products');
    renderProducts();
  } catch (e) { toast(e.message, 'error'); }
}

function showProductModal(product) {
  const isEdit = !!product;
  const cats = categoriesCache.length ? categoriesCache : (categoriesCache = await_loadSync());
  const catOptions = cats.map(c => `<option value="${c.id}" ${product?.category_id == c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('');

  const modal = showModal(`
    <div class="modal">
      <div class="modal-header">
        <h2>${isEdit ? '✏️ Edit' : '+ Add'} Product</h2>
        <button class="close-btn" onclick="closeModal()">✕</button>
      </div>
      <div class="modal-body">
        <div class="form-row">
          <div class="form-group">
            <label>Name *</label>
            <input id="p-name" value="${escapeHtml(product?.name || '')}">
          </div>
          <div class="form-group">
            <label>Barcode</label>
            <input id="p-barcode" value="${escapeHtml(product?.barcode || '')}">
          </div>
        </div>
        <div class="form-group">
          <label>Category</label>
          <select id="p-category">${catOptions}</select>
        </div>
        <div class="form-row-3">
          <div class="form-group">
            <label>Price *</label>
            <input type="number" id="p-price" step="0.01" min="0" value="${product?.price || ''}">
          </div>
          <div class="form-group">
            <label>Cost</label>
            <input type="number" id="p-cost" step="0.01" min="0" value="${product?.cost || 0}">
          </div>
          <div class="form-group">
            <label>Stock</label>
            <input type="number" id="p-stock" step="0.01" min="0" value="${product?.stock || 0}">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Low Stock Alert</label>
            <input type="number" id="p-alert" step="0.01" min="0" value="${product?.stock_alert || 5}">
          </div>
          <div class="form-group">
            <label>Image URL</label>
            <input id="p-image" value="${escapeHtml(product?.image || '')}">
          </div>
        </div>
        <label class="checkbox"><input type="checkbox" id="p-active" ${product?.active !== 0 ? 'checked' : ''}> Active</label>
        <label class="checkbox"><input type="checkbox" id="p-taxable" ${product?.taxable !== 0 ? 'checked' : ''}> Taxable</label>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" style="width:auto;" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" style="width:auto;" id="save-product">${isEdit ? 'Update' : 'Create'}</button>
      </div>
    </div>
  `);

  modal.querySelector('#save-product').addEventListener('click', async () => {
    const data = {
      name: modal.querySelector('#p-name').value.trim(),
      barcode: modal.querySelector('#p-barcode').value.trim(),
      category_id: modal.querySelector('#p-category').value || null,
      price: parseFloat(modal.querySelector('#p-price').value) || 0,
      cost: parseFloat(modal.querySelector('#p-cost').value) || 0,
      stock: parseFloat(modal.querySelector('#p-stock').value) || 0,
      stock_alert: parseFloat(modal.querySelector('#p-alert').value) || 5,
      image: modal.querySelector('#p-image').value.trim() || null,
      active: modal.querySelector('#p-active').checked ? 1 : 0,
      taxable: modal.querySelector('#p-taxable').checked ? 1 : 0
    };
    if (!data.name || !data.price) { toast('Name and price required', 'error'); return; }
    try {
      if (isEdit) await api(`/products/${product.id}`, { method: 'PUT', body: data });
      else await api('/products', { method: 'POST', body: data });
      toast(isEdit ? 'Product updated' : 'Product created');
      closeModal();
      productsCache = await api('/products');
      renderProducts();
    } catch (e) { toast(e.message, 'error'); }
  });
}

function await_loadSync() {
  return categoriesCache;
}

function showStockModal(product) {
  const modal = showModal(`
    <div class="modal" style="max-width:480px;">
      <div class="modal-header">
        <h2>📊 Adjust Stock: ${escapeHtml(product.name)}</h2>
        <button class="close-btn" onclick="closeModal()">✕</button>
      </div>
      <div class="modal-body">
        <p>Current stock: <strong>${product.stock}</strong></p>
        <div class="form-group">
          <label>Operation</label>
          <div class="payment-methods" style="grid-template-columns:repeat(3,1fr);">
            <div class="payment-method active" data-type="in"><div class="pm-icon">📥</div>Add</div>
            <div class="payment-method" data-type="out"><div class="pm-icon">📤</div>Remove</div>
            <div class="payment-method" data-type="set"><div class="pm-icon">🎯</div>Set</div>
          </div>
        </div>
        <div class="form-group">
          <label>Quantity</label>
          <input type="number" id="stock-qty" step="0.01" min="0" value="0">
        </div>
        <div class="form-group">
          <label>Notes</label>
          <input id="stock-notes" placeholder="Reason for adjustment">
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" style="width:auto;" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" style="width:auto;" id="save-stock">Save</button>
      </div>
    </div>
  `);
  let type = 'in';
  modal.querySelectorAll('.payment-method').forEach(el => {
    el.addEventListener('click', () => {
      modal.querySelectorAll('.payment-method').forEach(e => e.classList.remove('active'));
      el.classList.add('active');
      type = el.dataset.type;
    });
  });
  modal.querySelector('#save-stock').addEventListener('click', async () => {
    const qty = parseFloat(modal.querySelector('#stock-qty').value) || 0;
    if (qty <= 0 && type !== 'set') { toast('Invalid quantity', 'error'); return; }
    try {
      await api(`/products/${product.id}/adjust-stock`, {
        method: 'POST',
        body: { quantity: qty, type, notes: modal.querySelector('#stock-notes').value }
      });
      toast('Stock adjusted');
      closeModal();
      productsCache = await api('/products');
      renderProducts();
    } catch (e) { toast(e.message, 'error'); }
  });
}

async function loadCategoriesPage(content) {
  content.innerHTML = `
    <div class="page-header">
      <h2>🗂️ Categories</h2>
      <button class="btn btn-primary" style="width:auto;" id="add-category">+ Add Category</button>
    </div>
    <div id="categories-list"><p>Loading...</p></div>
  `;
  categoriesCache = await api('/categories');
  renderCategories();
  $('add-category').addEventListener('click', () => showCategoryModal());
}

function renderCategories() {
  $('categories-list').innerHTML = `
    <table class="table">
      <thead><tr><th>Icon</th><th>Name</th><th>Color</th><th>Products</th><th>Sort</th><th>Actions</th></tr></thead>
      <tbody>
        ${categoriesCache.map(c => `
          <tr>
            <td style="font-size:24px;">${c.icon || '📦'}</td>
            <td>${escapeHtml(c.name)}</td>
            <td><div style="width:30px;height:30px;border-radius:8px;background:${c.color};"></div></td>
            <td>${c.product_count}</td>
            <td>${c.sort_order}</td>
            <td>
              <button class="btn btn-secondary" style="width:auto;padding:8px 12px;min-height:36px;" data-id="${c.id}" data-act="edit">Edit</button>
              <button class="btn btn-danger" style="width:auto;padding:8px 12px;min-height:36px;" data-id="${c.id}" data-act="del">Delete</button>
            </td>
          </tr>
        `).join('') || `<tr><td colspan="6" class="empty-state">No categories</td></tr>`}
      </tbody>
    </table>
  `;
  $('categories-list').querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = +btn.dataset.id;
      const c = categoriesCache.find(x => x.id === id);
      if (btn.dataset.act === 'edit') showCategoryModal(c);
      else if (btn.dataset.act === 'del' && confirmDialog('Delete category?')) {
        await api(`/categories/${id}`, { method: 'DELETE' });
        categoriesCache = await api('/categories');
        renderCategories();
        toast('Deleted');
      }
    });
  });
}

const COLORS = ['#3498db', '#e74c3c', '#f39c12', '#16a085', '#d35400', '#27ae60', '#9b59b6', '#7f8c8d', '#2c3e50', '#c0392b'];
const ICONS = ['📦', '🥤', '🍔', '🍿', '🥛', '🍞', '🍎', '🔌', '🏠', '☕', '🍕', '🍰', '🍫', '🍩', '🥗', '🍷', '🛒', '💊', '👕', '📱'];

function showCategoryModal(category) {
  const isEdit = !!category;
  const modal = showModal(`
    <div class="modal" style="max-width:480px;">
      <div class="modal-header">
        <h2>${isEdit ? '✏️ Edit' : '+ Add'} Category</h2>
        <button class="close-btn" onclick="closeModal()">✕</button>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label>Name *</label>
          <input id="c-name" value="${escapeHtml(category?.name || '')}">
        </div>
        <div class="form-group">
          <label>Color</label>
          <div class="color-picker-row" id="c-colors">
            ${COLORS.map(c => `<div class="color-swatch ${category?.color === c ? 'active' : ''}" data-color="${c}" style="background:${c};"></div>`).join('')}
          </div>
        </div>
        <div class="form-group">
          <label>Icon</label>
          <div class="color-picker-row" id="c-icons">
            ${ICONS.map(i => `<div class="color-swatch" data-icon="${i}" style="display:flex;align-items:center;justify-content:center;font-size:20px;background:#2a3140;${category?.icon === i ? 'border-color:white;' : ''}">${i}</div>`).join('')}
          </div>
        </div>
        <div class="form-group">
          <label>Sort Order</label>
          <input type="number" id="c-sort" value="${category?.sort_order || 0}">
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" style="width:auto;" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" style="width:auto;" id="save-cat">${isEdit ? 'Update' : 'Create'}</button>
      </div>
    </div>
  `);
  let color = category?.color || COLORS[0];
  let icon = category?.icon || '📦';
  modal.querySelectorAll('#c-colors .color-swatch').forEach(el => {
    el.addEventListener('click', () => {
      modal.querySelectorAll('#c-colors .color-swatch').forEach(e => e.classList.remove('active'));
      el.classList.add('active');
      color = el.dataset.color;
    });
  });
  modal.querySelectorAll('#c-icons .color-swatch').forEach(el => {
    el.addEventListener('click', () => {
      modal.querySelectorAll('#c-icons .color-swatch').forEach(e => e.classList.remove('active'));
      el.classList.add('active');
      icon = el.dataset.icon;
    });
  });
  modal.querySelector('#save-cat').addEventListener('click', async () => {
    const data = {
      name: modal.querySelector('#c-name').value.trim(),
      color, icon,
      sort_order: parseInt(modal.querySelector('#c-sort').value) || 0
    };
    if (!data.name) { toast('Name required', 'error'); return; }
    try {
      if (isEdit) await api(`/categories/${category.id}`, { method: 'PUT', body: data });
      else await api('/categories', { method: 'POST', body: data });
      categoriesCache = await api('/categories');
      renderCategories();
      closeModal();
      toast('Saved');
    } catch (e) { toast(e.message, 'error'); }
  });
}

async function loadInventoryPage(content) {
  content.innerHTML = `
    <div class="page-header"><h2>📊 Inventory</h2></div>
    <div id="inventory-list"><p>Loading...</p></div>
  `;
  const inv = await api('/reports/inventory');
  $('inventory-list').innerHTML = `
    <table class="table">
      <thead><tr><th>Product</th><th>Category</th><th>Stock</th><th>Alert</th><th>Cost</th><th>Price</th><th>Stock Value</th><th>Status</th></tr></thead>
      <tbody>
        ${inv.map(p => `
          <tr>
            <td>${escapeHtml(p.name)}</td>
            <td>${escapeHtml(p.category_name || '-')}</td>
            <td>${p.stock}</td>
            <td>${p.stock_alert}</td>
            <td>${currency(p.cost)}</td>
            <td>${currency(p.price)}</td>
            <td>${currency(p.stock * p.cost)}</td>
            <td>${p.stock <= 0 ? '<span class="badge danger">Out</span>' : p.stock <= p.stock_alert ? '<span class="badge warning">Low</span>' : '<span class="badge success">OK</span>'}</td>
          </tr>
        `).join('') || `<tr><td colspan="8" class="empty-state">No data</td></tr>`}
      </tbody>
    </table>
  `;
}

async function loadSalesPage(content) {
  content.innerHTML = `
    <div class="page-header">
      <h2>🧾 Sales History</h2>
      <div style="display:flex;gap:10px;">
        <input type="date" id="sale-from">
        <input type="date" id="sale-to">
        <button class="btn btn-primary" style="width:auto;" id="filter-sales">Filter</button>
      </div>
    </div>
    <div id="sales-list"><p>Loading...</p></div>
  `;
  const today = new Date().toISOString().split('T')[0];
  const monthAgo = new Date(Date.now() - 30*86400000).toISOString().split('T')[0];
  $('sale-from').value = monthAgo;
  $('sale-to').value = today;
  $('filter-sales').addEventListener('click', loadSalesData);
  await loadSalesData();
}

async function loadSalesData() {
  const from = $('sale-from').value;
  const to = $('sale-to').value;
  salesCache = await api(`/sales?from=${from}&to=${to}`);
  $('sales-list').innerHTML = `
    <table class="table">
      <thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th>Total</th><th>Payment</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody>
        ${salesCache.map(s => `
          <tr>
            <td>${escapeHtml(s.invoice_number)}</td>
            <td>${new Date(s.created_at).toLocaleString()}</td>
            <td>${escapeHtml(s.customer_name || 'Walk-in')}</td>
            <td>${currency(s.total)}</td>
            <td>${s.payment_method}</td>
            <td>${s.status === 'completed' ? '<span class="badge success">Completed</span>' : '<span class="badge danger">Refunded</span>'}</td>
            <td>
              <button class="btn btn-secondary" style="width:auto;padding:8px 12px;min-height:36px;" data-id="${s.id}" data-act="view">View</button>
              ${s.status === 'completed' ? `<button class="btn btn-danger" style="width:auto;padding:8px 12px;min-height:36px;" data-id="${s.id}" data-act="refund">Refund</button>` : ''}
            </td>
          </tr>
        `).join('') || `<tr><td colspan="7" class="empty-state">No sales</td></tr>`}
      </tbody>
    </table>
  `;
  $('sales-list').querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = +btn.dataset.id;
      if (btn.dataset.act === 'view') {
        const sale = await api(`/sales/${id}`);
        showSaleDetails(sale);
      } else if (btn.dataset.act === 'refund' && confirmDialog('Refund this sale?')) {
        await api(`/sales/${id}/refund`, { method: 'POST' });
        toast('Refunded');
        loadSalesData();
      }
    });
  });
}

function showSaleDetails(sale) {
  showModal(`
    <div class="modal">
      <div class="modal-header">
        <h2>Sale: ${escapeHtml(sale.invoice_number)}</h2>
        <button class="close-btn" onclick="closeModal()">✕</button>
      </div>
      <div class="modal-body">
        <div style="background:#2a3140;padding:16px;border-radius:12px;margin-bottom:16px;">
          <div class="summary-row"><span>Date</span><span>${new Date(sale.created_at).toLocaleString()}</span></div>
          <div class="summary-row"><span>Customer</span><span>${escapeHtml(sale.customer_name || 'Walk-in')}</span></div>
          <div class="summary-row"><span>Cashier</span><span>${escapeHtml(sale.user_name || '-')}</span></div>
          <div class="summary-row"><span>Payment</span><span>${sale.payment_method}</span></div>
          <div class="summary-row"><span>Status</span><span>${sale.status}</span></div>
        </div>
        <h3 style="margin-bottom:10px;">Items</h3>
        <table class="table">
          <thead><tr><th>Product</th><th>Qty</th><th>Price</th><th>Subtotal</th></tr></thead>
          <tbody>
            ${sale.items.map(i => `<tr><td>${escapeHtml(i.product_name)}</td><td>${i.quantity}</td><td>${currency(i.unit_price)}</td><td>${currency(i.subtotal)}</td></tr>`).join('')}
          </tbody>
        </table>
        <div style="background:#2a3140;padding:16px;border-radius:12px;margin-top:16px;">
          <div class="summary-row"><span>Subtotal</span><span>${currency(sale.subtotal)}</span></div>
          ${sale.discount > 0 ? `<div class="summary-row"><span>Discount</span><span>-${currency(sale.discount)}</span></div>` : ''}
          <div class="summary-row"><span>Tax</span><span>${currency(sale.tax)}</span></div>
          <div class="summary-row total"><span>Total</span><span>${currency(sale.total)}</span></div>
        </div>
      </div>
    </div>
  `);
}

async function loadCustomersPage(content) {
  content.innerHTML = `
    <div class="page-header">
      <h2>👥 Customers</h2>
      <button class="btn btn-primary" style="width:auto;" id="add-customer">+ Add Customer</button>
    </div>
    <div id="customers-list"><p>Loading...</p></div>
  `;
  customersCache = await api('/customers');
  renderCustomers();
  $('add-customer').addEventListener('click', () => showCustomerModal());
}

function renderCustomers() {
  $('customers-list').innerHTML = `
    <table class="table">
      <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Points</th><th>Total Spent</th><th>Actions</th></tr></thead>
      <tbody>
        ${customersCache.map(c => `
          <tr>
            <td>${escapeHtml(c.name)}</td>
            <td>${escapeHtml(c.phone || '-')}</td>
            <td>${escapeHtml(c.email || '-')}</td>
            <td>${c.loyalty_points}</td>
            <td>${currency(c.total_spent)}</td>
            <td>
              <button class="btn btn-secondary" style="width:auto;padding:8px 12px;min-height:36px;" data-id="${c.id}" data-act="edit">Edit</button>
              ${c.id > 1 ? `<button class="btn btn-danger" style="width:auto;padding:8px 12px;min-height:36px;" data-id="${c.id}" data-act="del">Delete</button>` : ''}
            </td>
          </tr>
        `).join('') || `<tr><td colspan="6" class="empty-state">No customers</td></tr>`}
      </tbody>
    </table>
  `;
  $('customers-list').querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = +btn.dataset.id;
      const c = customersCache.find(x => x.id === id);
      if (btn.dataset.act === 'edit') showCustomerModal(c);
      else if (btn.dataset.act === 'del' && confirmDialog('Delete customer?')) {
        await api(`/customers/${id}`, { method: 'DELETE' });
        customersCache = await api('/customers');
        renderCustomers();
        toast('Deleted');
      }
    });
  });
}

function showCustomerModal(customer) {
  const isEdit = !!customer;
  const modal = showModal(`
    <div class="modal" style="max-width:480px;">
      <div class="modal-header">
        <h2>${isEdit ? '✏️ Edit' : '+ Add'} Customer</h2>
        <button class="close-btn" onclick="closeModal()">✕</button>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label>Name *</label>
          <input id="cu-name" value="${escapeHtml(customer?.name || '')}">
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Phone</label>
            <input id="cu-phone" value="${escapeHtml(customer?.phone || '')}">
          </div>
          <div class="form-group">
            <label>Email</label>
            <input id="cu-email" value="${escapeHtml(customer?.email || '')}">
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" style="width:auto;" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" style="width:auto;" id="save-cu">${isEdit ? 'Update' : 'Create'}</button>
      </div>
    </div>
  `);
  modal.querySelector('#save-cu').addEventListener('click', async () => {
    const data = {
      name: modal.querySelector('#cu-name').value.trim(),
      phone: modal.querySelector('#cu-phone').value.trim(),
      email: modal.querySelector('#cu-email').value.trim()
    };
    if (!data.name) { toast('Name required', 'error'); return; }
    try {
      if (isEdit) await api(`/customers/${customer.id}`, { method: 'PUT', body: data });
      else await api('/customers', { method: 'POST', body: data });
      customersCache = await api('/customers');
      renderCustomers();
      closeModal();
      toast('Saved');
    } catch (e) { toast(e.message, 'error'); }
  });
}

async function loadUsersPage(content) {
  content.innerHTML = `
    <div class="page-header">
      <h2>👤 Users</h2>
      <button class="btn btn-primary" style="width:auto;" id="add-user">+ Add User</button>
    </div>
    <div id="users-list"><p>Loading...</p></div>
  `;
  usersCache = await api('/users');
  renderUsers();
  $('add-user').addEventListener('click', () => showUserModal());
}

function renderUsers() {
  $('users-list').innerHTML = `
    <table class="table">
      <thead><tr><th>Username</th><th>Full Name</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody>
        ${usersCache.map(u => `
          <tr>
            <td>${escapeHtml(u.username)}</td>
            <td>${escapeHtml(u.full_name || '-')}</td>
            <td>${u.role}</td>
            <td>${u.active ? '<span class="badge success">Active</span>' : '<span class="badge danger">Inactive</span>'}</td>
            <td>
              <button class="btn btn-secondary" style="width:auto;padding:8px 12px;min-height:36px;" data-id="${u.id}" data-act="edit">Edit</button>
            </td>
          </tr>
        `).join('') || `<tr><td colspan="5" class="empty-state">No users</td></tr>`}
      </tbody>
    </table>
  `;
  $('users-list').querySelectorAll('button[data-act="edit"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const u = usersCache.find(x => x.id === +btn.dataset.id);
      showUserModal(u);
    });
  });
}

function showUserModal(user) {
  const isEdit = !!user;
  const modal = showModal(`
    <div class="modal" style="max-width:480px;">
      <div class="modal-header">
        <h2>${isEdit ? '✏️ Edit' : '+ Add'} User</h2>
        <button class="close-btn" onclick="closeModal()">✕</button>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label>Username *</label>
          <input id="u-name" value="${escapeHtml(user?.username || '')}">
        </div>
        <div class="form-group">
          <label>${isEdit ? 'New Password (leave blank to keep)' : 'Password *'}</label>
          <input type="password" id="u-pwd">
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Full Name</label>
            <input id="u-full" value="${escapeHtml(user?.full_name || '')}">
          </div>
          <div class="form-group">
            <label>Role</label>
            <select id="u-role">
              <option value="cashier" ${user?.role === 'cashier' ? 'selected' : ''}>Cashier</option>
              <option value="admin" ${user?.role === 'admin' ? 'selected' : ''}>Admin</option>
            </select>
          </div>
        </div>
        <label class="checkbox"><input type="checkbox" id="u-active" ${user?.active !== 0 ? 'checked' : ''}> Active</label>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" style="width:auto;" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" style="width:auto;" id="save-u">${isEdit ? 'Update' : 'Create'}</button>
      </div>
    </div>
  `);
  modal.querySelector('#save-u').addEventListener('click', async () => {
    const data = {
      username: modal.querySelector('#u-name').value.trim(),
      full_name: modal.querySelector('#u-full').value.trim(),
      role: modal.querySelector('#u-role').value,
      active: modal.querySelector('#u-active').checked ? 1 : 0
    };
    const pwd = modal.querySelector('#u-pwd').value;
    if (pwd) data.password = pwd;
    if (!data.username) { toast('Username required', 'error'); return; }
    if (!isEdit && !pwd) { toast('Password required', 'error'); return; }
    try {
      if (isEdit) await api(`/users/${user.id}`, { method: 'PUT', body: data });
      else await api('/users', { method: 'POST', body: data });
      usersCache = await api('/users');
      renderUsers();
      closeModal();
      toast('Saved');
    } catch (e) { toast(e.message, 'error'); }
  });
}

async function loadSettingsPage(content) {
  settingsCache = await api('/settings');
  content.innerHTML = `
    <div class="page-header"><h2>🔧 Settings</h2></div>
    <div style="max-width:600px;">
      <div class="form-group">
        <label>Store Name</label>
        <input id="s-name" value="${escapeHtml(settingsCache.store_name || '')}">
      </div>
      <div class="form-group">
        <label>Address</label>
        <input id="s-addr" value="${escapeHtml(settingsCache.store_address || '')}">
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Phone</label>
          <input id="s-phone" value="${escapeHtml(settingsCache.store_phone || '')}">
        </div>
        <div class="form-group">
          <label>Email</label>
          <input id="s-email" value="${escapeHtml(settingsCache.store_email || '')}">
        </div>
      </div>
      <div class="form-row-3">
        <div class="form-group">
          <label>Tax Rate (%)</label>
          <input type="number" id="s-tax" step="0.01" min="0" value="${settingsCache.tax_rate || 0}">
        </div>
        <div class="form-group">
          <label>Currency Symbol</label>
          <input id="s-curr" value="${escapeHtml(settingsCache.currency_symbol || '$')}">
        </div>
        <div class="form-group">
          <label>Currency Code</label>
          <input id="s-code" value="${escapeHtml(settingsCache.currency_code || 'USD')}">
        </div>
      </div>
      <div class="form-group">
        <label>Receipt Footer</label>
        <input id="s-footer" value="${escapeHtml(settingsCache.receipt_footer || '')}">
      </div>
      <button class="btn btn-primary" style="width:auto;margin-top:20px;" id="save-settings">💾 Save Settings</button>
    </div>
  `;
  $('save-settings').addEventListener('click', async () => {
    const data = {
      store_name: $('s-name').value,
      store_address: $('s-addr').value,
      store_phone: $('s-phone').value,
      store_email: $('s-email').value,
      tax_rate: $('s-tax').value,
      currency_symbol: $('s-curr').value,
      currency_code: $('s-code').value,
      receipt_footer: $('s-footer').value
    };
    try {
      await api('/settings', { method: 'PUT', body: data });
      settingsCache = await api('/settings');
      toast('Settings saved');
    } catch (e) { toast(e.message, 'error'); }
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  categoriesCache = await api('/categories');
  document.querySelectorAll('.sidebar nav a[data-tab]').forEach(a => {
    a.addEventListener('click', e => {
      e.preventDefault();
      setTab(a.dataset.tab);
    });
  });
  setTab('products');
});

window.closeModal = closeModal;
