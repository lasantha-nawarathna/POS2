const express = require('express');
const router = express.Router();
const db = require('../db/database');

router.get('/', (req, res) => {
  const { category_id, search, active } = req.query;
  let sql = `
    SELECT p.*, c.name as category_name, c.color as category_color, c.icon as category_icon
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE 1=1
  `;
  const params = [];
  if (category_id) { sql += ' AND p.category_id = ?'; params.push(category_id); }
  if (search) { sql += ' AND (p.name LIKE ? OR p.barcode LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  if (active !== undefined) { sql += ' AND p.active = ?'; params.push(active); }
  sql += ' ORDER BY p.name';
  res.json(db.prepare(sql).all(...params));
});

router.get('/low-stock', (req, res) => {
  const rows = db.prepare(`
    SELECT p.*, c.name as category_name
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE p.active = 1 AND p.stock_alert > 0 AND p.stock <= p.stock_alert
    ORDER BY p.stock ASC
  `).all();
  res.json(rows);
});

router.get('/barcode/:barcode', (req, res) => {
  const row = db.prepare(`
    SELECT p.*, c.name as category_name
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE p.barcode = ? AND p.active = 1
  `).get(req.params.barcode);
  if (!row) return res.status(404).json({ error: 'Product not found' });
  res.json(row);
});

router.get('/:id', (req, res) => {
  const row = db.prepare(`
    SELECT p.*, c.name as category_name
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE p.id = ?
  `).get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json(row);
});

router.post('/', (req, res) => {
  const { name, barcode, category_id, price, cost, stock, stock_alert, image, active, taxable } = req.body;
  if (!name || price == null) return res.status(400).json({ error: 'Name and price are required' });
  try {
    const info = db.prepare(`
      INSERT INTO products (name, barcode, category_id, price, cost, stock, stock_alert, image, active, taxable)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(name, barcode || null, category_id || null, price, cost || 0, stock || 0, stock_alert || 5, image || null,
           active !== undefined ? active : 1, taxable !== undefined ? taxable : 1);
    res.json({ id: info.lastInsertRowid, message: 'Product created' });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.put('/:id', (req, res) => {
  const { name, barcode, category_id, price, cost, stock, stock_alert, image, active, taxable } = req.body;
  try {
    db.prepare(`
      UPDATE products
      SET name = ?, barcode = ?, category_id = ?, price = ?, cost = ?, stock = ?, stock_alert = ?,
          image = ?, active = ?, taxable = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(name, barcode || null, category_id || null, price, cost || 0, stock || 0, stock_alert || 5, image || null,
           active !== undefined ? active : 1, taxable !== undefined ? taxable : 1, req.params.id);
    res.json({ message: 'Product updated' });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/:id/adjust-stock', (req, res) => {
  const { quantity, type, notes } = req.body;
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const qty = parseFloat(quantity);
  if (isNaN(qty) || qty === 0) return res.status(400).json({ error: 'Invalid quantity' });

  const txn = db.transaction(() => {
    let newStock = product.stock;
    if (type === 'in' || type === 'add') newStock += qty;
    else if (type === 'out' || type === 'remove') newStock -= qty;
    else if (type === 'set') newStock = qty;

    db.prepare('UPDATE products SET stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(newStock, req.params.id);
    db.prepare(`
      INSERT INTO stock_movements (product_id, type, quantity, notes)
      VALUES (?, ?, ?, ?)
    `).run(req.params.id, type, qty, notes || '');
  });
  txn();
  res.json({ message: 'Stock adjusted' });
});

router.delete('/:id', (req, res) => {
  db.prepare('UPDATE products SET active = 0 WHERE id = ?').run(req.params.id);
  res.json({ message: 'Product deactivated' });
});

module.exports = router;
