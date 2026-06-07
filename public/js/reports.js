const API = '/api';
let currentTab = 'dashboard';
let settingsCache = {};

const $ = id => document.getElementById(id);
const currency = v => `${settingsCache.currency_symbol || '$'}${Number(v || 0).toFixed(2)}`;

function toast(msg, type = 'success') {
  const div = document.createElement('div');
  div.className = `toast ${type === 'error' ? 'error' : ''}`;
  div.textContent = msg;
  document.getElementById('toast-root').appendChild(div);
  setTimeout(() => div.remove(), 3000);
}

async function api(path) {
  const res = await fetch(API + path);
  if (!res.ok) throw new Error('Request failed');
  return res.json();
}

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, m => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  }[m]));
}

function setTab(tab) {
  currentTab = tab;
  document.querySelectorAll('.sidebar nav a').forEach(a => a.classList.remove('active'));
  document.querySelector(`.sidebar nav a[data-tab="${tab}"]`).classList.add('active');
  if (tab === 'dashboard') loadDashboard();
  else if (tab === 'sales') loadSalesReport();
  else if (tab === 'inventory') loadInventoryReport();
}

async function loadDashboard() {
  const content = $('content');
  content.innerHTML = '<p>Loading...</p>';
  try {
    const data = await api('/reports/dashboard');
    const maxBar = Math.max(...data.salesByDay.map(d => d.total), 1);

    content.innerHTML = `
      <h2 style="margin-bottom:20px;">📈 Dashboard</h2>
      <div class="stat-grid">
        <div class="stat-card">
          <div class="label">Today's Sales</div>
          <div class="value">${currency(data.today.total)}</div>
          <div class="sub">${data.today.count} transactions</div>
        </div>
        <div class="stat-card">
          <div class="label">This Month</div>
          <div class="value">${currency(data.month.total)}</div>
          <div class="sub">${data.month.count} transactions</div>
        </div>
        <div class="stat-card">
          <div class="label">Products</div>
          <div class="value">${data.totalProducts}</div>
          <div class="sub">${data.lowStock} low stock</div>
        </div>
        <div class="stat-card">
          <div class="label">Customers</div>
          <div class="value">${data.totalCustomers}</div>
          <div class="sub">registered</div>
        </div>
      </div>

      <div class="panel">
        <h3>📊 Sales (Last 7 Days)</h3>
        <div class="bar-chart">
          ${data.salesByDay.map(d => {
            const height = (d.total / maxBar) * 100;
            const day = new Date(d.date).toLocaleDateString('en', { weekday: 'short' });
            return `
              <div class="bar" style="height:${Math.max(height, 4)}%;" title="${currency(d.total)}">
                <div class="bar-value">${currency(d.total)}</div>
                <div class="bar-label">${day}</div>
              </div>
            `;
          }).join('') || '<p style="color:#7a8290;">No sales data</p>'}
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;">
        <div class="panel">
          <h3>🏆 Top Products (This Month)</h3>
          <table class="table">
            <thead><tr><th>Product</th><th>Qty</th><th>Revenue</th></tr></thead>
            <tbody>
              ${data.topProducts.map(p => `
                <tr>
                  <td>${escapeHtml(p.product_name)}</td>
                  <td>${p.qty}</td>
                  <td>${currency(p.revenue)}</td>
                </tr>
              `).join('') || '<tr><td colspan="3" class="empty-state">No data</td></tr>'}
            </tbody>
          </table>
        </div>

        <div class="panel">
          <h3>💳 Payment Methods</h3>
          <table class="table">
            <thead><tr><th>Method</th><th>Count</th><th>Total</th></tr></thead>
            <tbody>
              ${data.paymentMethods.map(p => `
                <tr>
                  <td>${p.payment_method}</td>
                  <td>${p.count}</td>
                  <td>${currency(p.total)}</td>
                </tr>
              `).join('') || '<tr><td colspan="3" class="empty-state">No data</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } catch (e) { content.innerHTML = '<p>Error loading dashboard</p>'; }
}

async function loadSalesReport() {
  const content = $('content');
  const today = new Date().toISOString().split('T')[0];
  const monthAgo = new Date(Date.now() - 30*86400000).toISOString().split('T')[0];
  content.innerHTML = `
    <h2 style="margin-bottom:20px;">💰 Sales Report</h2>
    <div style="display:flex;gap:10px;margin-bottom:20px;">
      <input type="date" id="r-from" value="${monthAgo}">
      <input type="date" id="r-to" value="${today}">
      <button class="btn btn-primary" style="width:auto;" id="apply-range">Apply</button>
    </div>
    <div id="report-results"></div>
  `;
  $('apply-range').addEventListener('click', loadSalesReportData);
  loadSalesReportData();
}

async function loadSalesReportData() {
  const from = $('r-from').value;
  const to = $('r-to').value;
  const results = $('report-results');
  results.innerHTML = '<p>Loading...</p>';

  const [salesByDay, profit] = await Promise.all([
    api(`/reports/sales-by-period?from=${from}&to=${to}`),
    api(`/reports/profit?from=${from}&to=${to}`)
  ]);

  const maxBar = Math.max(...salesByDay.map(d => d.total), 1);
  const totalSales = salesByDay.reduce((s, d) => s + d.total, 0);
  const totalTax = salesByDay.reduce((s, d) => s + d.tax, 0);
  const totalDiscount = salesByDay.reduce((s, d) => s + d.discount, 0);
  const totalCount = salesByDay.reduce((s, d) => s + d.count, 0);

  results.innerHTML = `
    <div class="stat-grid">
      <div class="stat-card">
        <div class="label">Total Revenue</div>
        <div class="value">${currency(totalSales)}</div>
      </div>
      <div class="stat-card">
        <div class="label">Profit</div>
        <div class="value" style="color:#27ae60;">${currency(profit.profit)}</div>
        <div class="sub">Cost: ${currency(profit.cost)}</div>
      </div>
      <div class="stat-card">
        <div class="label">Transactions</div>
        <div class="value">${totalCount}</div>
      </div>
      <div class="stat-card">
        <div class="label">Tax Collected</div>
        <div class="value">${currency(totalTax)}</div>
      </div>
    </div>

    <div class="panel">
      <h3>📊 Daily Sales</h3>
      <div class="bar-chart" style="height:250px;">
        ${salesByDay.map(d => {
          const height = (d.total / maxBar) * 100;
          return `
            <div class="bar" style="height:${Math.max(height, 4)}%;" title="${currency(d.total)}">
              <div class="bar-value">${currency(d.total)}</div>
              <div class="bar-label">${new Date(d.date).toLocaleDateString('en', { month: 'short', day: 'numeric' })}</div>
            </div>
          `;
        }).join('') || '<p style="color:#7a8290;">No sales in this period</p>'}
      </div>
    </div>
  `;
}

async function loadInventoryReport() {
  const content = $('content');
  content.innerHTML = '<p>Loading...</p>';
  const inv = await api('/reports/inventory');
  const totalValue = inv.reduce((s, p) => s + (p.stock * p.cost), 0);
  const totalRetail = inv.reduce((s, p) => s + (p.stock * p.price), 0);
  const lowCount = inv.filter(p => p.stock <= p.stock_alert).length;

  content.innerHTML = `
    <h2 style="margin-bottom:20px;">📦 Inventory Report</h2>
    <div class="stat-grid">
      <div class="stat-card">
        <div class="label">Total Products</div>
        <div class="value">${inv.length}</div>
      </div>
      <div class="stat-card">
        <div class="label">Stock Value (Cost)</div>
        <div class="value">${currency(totalValue)}</div>
      </div>
      <div class="stat-card">
        <div class="label">Stock Value (Retail)</div>
        <div class="value">${currency(totalRetail)}</div>
        <div class="sub">Potential revenue</div>
      </div>
      <div class="stat-card">
        <div class="label">Low Stock Items</div>
        <div class="value" style="color:${lowCount > 0 ? '#e74c3c' : '#27ae60'};">${lowCount}</div>
      </div>
    </div>
    <div class="panel">
      <h3>📋 Inventory Details</h3>
      <table class="table">
        <thead><tr><th>Product</th><th>Category</th><th>Stock</th><th>Cost</th><th>Price</th><th>Value</th><th>Status</th></tr></thead>
        <tbody>
          ${inv.map(p => `
            <tr>
              <td>${escapeHtml(p.name)}</td>
              <td>${escapeHtml(p.category_name || '-')}</td>
              <td>${p.stock}</td>
              <td>${currency(p.cost)}</td>
              <td>${currency(p.price)}</td>
              <td>${currency(p.stock * p.cost)}</td>
              <td>${p.stock <= 0 ? '<span class="badge danger">Out</span>' : p.stock <= p.stock_alert ? '<span class="badge warning">Low</span>' : '<span class="badge success">OK</span>'}</td>
            </tr>
          `).join('') || '<tr><td colspan="7" class="empty-state">No data</td></tr>'}
        </tbody>
      </table>
    </div>
  `;
}

document.addEventListener('DOMContentLoaded', async () => {
  settingsCache = await api('/settings');
  document.querySelectorAll('.sidebar nav a').forEach(a => {
    a.addEventListener('click', e => {
      e.preventDefault();
      setTab(a.dataset.tab);
    });
  });
  setTab('dashboard');
});
