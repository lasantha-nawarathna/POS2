const db = require('./database');

function seed() {
  const count = db.prepare('SELECT COUNT(*) as c FROM categories').get().c;
  if (count > 0) {
    console.log('Database already has data. Skipping seed.');
    return;
  }

  console.log('Seeding database...');

  const insertCategory = db.prepare('INSERT INTO categories (name, color, icon, sort_order) VALUES (?, ?, ?, ?)');
  const categories = [
    ['Beverages', '#3498db', '🥤', 1],
    ['Food', '#e74c3c', '🍔', 2],
    ['Snacks', '#f39c12', '🍿', 3],
    ['Dairy', '#16a085', '🥛', 4],
    ['Bakery', '#d35400', '🍞', 5],
    ['Fruits', '#27ae60', '🍎', 6],
    ['Electronics', '#9b59b6', '🔌', 7],
    ['Household', '#7f8c8d', '🏠', 8]
  ];
  categories.forEach(c => insertCategory.run(...c));

  const insertProduct = db.prepare(`
    INSERT INTO products (name, barcode, category_id, price, cost, stock, stock_alert, taxable)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const products = [
    ['Coca Cola 330ml', '8901234567001', 1, 1.50, 0.80, 100, 10, 1],
    ['Pepsi 500ml', '8901234567002', 1, 2.00, 1.10, 80, 10, 1],
    ['Mineral Water 1L', '8901234567003', 1, 0.99, 0.40, 200, 20, 1],
    ['Orange Juice 1L', '8901234567004', 1, 3.50, 2.00, 50, 5, 1],
    ['Iced Coffee', '8901234567005', 1, 4.50, 2.50, 30, 5, 1],
    ['Energy Drink', '8901234567006', 1, 3.00, 1.50, 60, 10, 1],

    ['Cheeseburger', '8901234567010', 2, 5.99, 2.50, 0, 0, 1],
    ['Chicken Sandwich', '8901234567011', 2, 6.50, 3.00, 0, 0, 1],
    ['French Fries', '8901234567012', 2, 2.99, 1.00, 0, 0, 1],
    ['Pizza Slice', '8901234567013', 2, 3.50, 1.50, 0, 0, 1],
    ['Hot Dog', '8901234567014', 2, 4.00, 1.80, 0, 0, 1],

    ['Potato Chips', '8901234567020', 3, 1.75, 0.80, 100, 10, 1],
    ['Chocolate Bar', '8901234567021', 3, 1.25, 0.55, 150, 15, 1],
    ['Cookies Pack', '8901234567022', 3, 2.50, 1.10, 80, 10, 1],
    ['Popcorn', '8901234567023', 3, 1.50, 0.70, 70, 10, 1],

    ['Milk 1L', '8901234567030', 4, 2.20, 1.30, 60, 10, 1],
    ['Cheese 200g', '8901234567031', 4, 4.50, 2.50, 40, 5, 1],
    ['Yogurt Cup', '8901234567032', 4, 1.80, 0.90, 80, 10, 1],
    ['Butter 250g', '8901234567033', 4, 3.80, 2.20, 30, 5, 1],

    ['White Bread', '8901234567040', 5, 2.50, 1.20, 30, 5, 1],
    ['Croissant', '8901234567041', 5, 1.80, 0.80, 25, 5, 1],
    ['Bagel', '8901234567042', 5, 1.50, 0.70, 35, 5, 1],

    ['Apple (kg)', '8901234567050', 6, 3.00, 1.50, 50, 5, 1],
    ['Banana (kg)', '8901234567051', 6, 1.50, 0.70, 60, 5, 1],
    ['Orange (kg)', '8901234567052', 6, 2.50, 1.20, 40, 5, 1],

    ['USB Cable', '8901234567060', 7, 8.99, 4.00, 25, 5, 1],
    ['Phone Charger', '8901234567061', 7, 15.99, 7.50, 20, 5, 1],
    ['Earphones', '8901234567062', 7, 12.99, 6.00, 30, 5, 1],

    ['Dish Soap', '8901234567070', 8, 3.50, 1.80, 40, 5, 1],
    ['Laundry Detergent', '8901234567071', 8, 9.99, 5.00, 25, 5, 1],
    ['Paper Towels', '8901234567072', 8, 4.50, 2.20, 35, 5, 1]
  ];
  products.forEach(p => insertProduct.run(...p));

  const insertCustomer = db.prepare('INSERT INTO customers (name, phone, email) VALUES (?, ?, ?)');
  insertCustomer.run('Walk-in Customer', '', '');
  insertCustomer.run('John Smith', '+1 555-0101', 'john@example.com');
  insertCustomer.run('Sarah Johnson', '+1 555-0102', 'sarah@example.com');

  const insertUser = db.prepare('INSERT INTO users (username, password, full_name, role) VALUES (?, ?, ?, ?)');
  insertUser.run('admin', 'admin123', 'Administrator', 'admin');
  insertUser.run('cashier', 'cashier123', 'Default Cashier', 'cashier');

  console.log('Seeding complete!');
  console.log('Default login: admin / admin123');
}

seed();
