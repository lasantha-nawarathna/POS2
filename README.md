# 🏪 POS System

A complete Point of Sale (POS) system built with **Node.js**, **Express**, and **SQLite**, featuring a **touch-screen friendly UI**.

## ✨ Features

### 🛒 POS Terminal (`/`)
- **Product grid** with category tabs and live search
- **Barcode scanner support** (just type/scan into search & press Enter)
- **Shopping cart** with quantity controls (+ / − / remove)
- **Discounts** (fixed amount or percentage)
- **Multi-payment methods**: Cash, Card, Mobile, Other
- **Quick cash buttons** with auto-calculated change
- **Receipt** generation with print support
- **Stock validation** prevents overselling
- **Low stock badges** and out-of-stock indicators
- **Keyboard shortcuts**: F2 = search, F4 = checkout, Esc = close

### ⚙️ Admin Panel (`/admin`)
- **Products**: CRUD with categories, prices, cost, stock, images
- **Categories**: Custom names, colors, icons
- **Inventory**: Stock adjustments with reason tracking
- **Sales history**: View details, process refunds
- **Customers**: Manage customer database
- **Users**: Cashier and admin accounts
- **Settings**: Store info, tax, currency, receipt footer

### 📊 Reports Dashboard (`/reports`)
- **Today's & monthly** sales summaries
- **7-day sales chart** (bar chart)
- **Top selling products**
- **Payment method breakdown**
- **Inventory valuation** (cost vs retail)
- **Profit analysis** with date range
- **Low stock alerts**

## 🚀 Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Seed database (creates sample data)
npm run seed

# 3. Start server
npm start
```

Then open in browser:
- **POS Terminal**: http://localhost:3000
- **Admin**: http://localhost:3000/admin
- **Reports**: http://localhost:3000/reports

### Default Login
- **Admin**: `admin` / `admin123`
- **Cashier**: `cashier` / `cashier123`

## 📁 Project Structure

```
database3/
├── server.js                 # Express server
├── package.json
├── db/
│   ├── database.js          # SQLite schema & connection
│   ├── seed.js              # Sample data
│   └── pos.db               # SQLite database (auto-created)
├── routes/
│   ├── products.js          # Product CRUD
│   ├── categories.js        # Category CRUD
│   ├── customers.js         # Customer CRUD
│   ├── sales.js             # Sales transactions
│   ├── reports.js           # Analytics endpoints
│   ├── users.js             # User management
│   └── settings.js          # Store settings
└── public/
    ├── index.html           # POS terminal
    ├── admin.html           # Admin panel
    ├── reports.html         # Reports dashboard
    ├── css/style.css        # Touch-friendly styles
    └── js/
        ├── app.js           # POS logic
        ├── admin.js         # Admin logic
        └── reports.js       # Reports logic
```

## 🗄️ Database Schema

| Table | Purpose |
|-------|---------|
| `categories` | Product categories with color/icon |
| `products` | Items with price, cost, stock, barcode |
| `customers` | Customer database with loyalty points |
| `sales` | Transaction header (invoice, totals, payment) |
| `sale_items` | Line items per sale |
| `stock_movements` | Stock change audit log |
| `users` | Cashier/admin accounts |
| `settings` | Store config (tax, currency, name, etc.) |

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/products` | List products (filter by category/search) |
| GET | `/api/products/barcode/:code` | Lookup by barcode |
| POST | `/api/products` | Create product |
| PUT | `/api/products/:id` | Update product |
| POST | `/api/products/:id/adjust-stock` | Add/remove/set stock |
| GET | `/api/categories` | List categories |
| POST | `/api/sales` | Create sale (transactional) |
| POST | `/api/sales/:id/refund` | Refund sale |
| GET | `/api/sales` | Sales history (with date filter) |
| GET | `/api/reports/dashboard` | Dashboard data |
| GET | `/api/reports/profit` | Profit analysis |
| GET | `/api/reports/inventory` | Inventory report |
| GET/PUT | `/api/settings` | Store settings |

## 🎨 Touch-Screen Optimizations

- **Large 50-64px tap targets** for all interactive elements
- **Visual press feedback** (scale animations)
- **Disabled text selection** to prevent accidental selects
- **No hover-only interactions** (works with touch)
- **Auto-scaling input fields** (16px font to prevent iOS zoom)
- **Number-keyboard friendly** inputs (`type="number"`)
- **Quick-action buttons** for common operations
- **Swipe-friendly horizontal scroll** for category tabs
- **High contrast colors** for visibility

## 💡 Usage Tips

1. **Add products to cart** by tapping them in the grid
2. **Change quantity** with + / − buttons in cart
3. **Apply discount** before checkout (🏷️ Discount button)
4. **Checkout** → select payment method → confirm
5. **Cash payments**: use quick buttons for fast entry
6. **Barcode scanning**: most USB barcode scanners work as keyboard input — just scan into the search box
7. **Refunds**: process via Admin → Sales History
8. **Stock management**: Admin → Inventory or click "Stock" on any product

## 🔧 Customization

Edit settings via Admin → Settings:
- Store name, address, contact
- Tax rate (%)
- Currency symbol & code
- Receipt footer text

## 📦 Dependencies

- **express** - Web server
- **better-sqlite3** - Synchronous SQLite (fast, simple)
- **cors** - CORS support
- **body-parser** - JSON parsing

No build step, no bundler — just plain HTML/CSS/JS. Easy to modify and deploy.
