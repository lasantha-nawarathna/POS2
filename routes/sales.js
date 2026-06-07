const express = require('express');
const router = express.Router();
const db = require('../db/database');

function generateInvoiceNumber() {
  const now = new Date();
  const datePart = now.getFullYear().toString() +
    String(now.getMonth() + 1).padStart(2, '0') +
    String(now.getDate()).padStart(2, '0');
  const random = Math.floor(1000 + Math.random() * 9000);
  return `INV-${datePart}-${random}`;
}

router.get('/', (req, res) => {
  const { from, to, status, limit } = req.query;
  let sql = `
    SELECT s.*, c.name as customer_name, u.full_name as user_name
    FROM sales s
    LEFT JOIN customers c ON s.customer_id = c.id
    LEFT JOIN users u ON s.user_id = u.id
    WHERE 1=1
  `;
  const params = [];
  if (from) { sql += ' AND date(s.created_at) >= date(?)'; params.push(from); }
  if (to)   { sql += ' AND date(s.created_at) <= date(?)'; params.push(to); }
  if (status) { sql += ' AND s.status = ?'; params.push(status); }
  sql += ' ORDER BY s.created_at DESC';
  if (limit) sql += ` LIMIT ${parseInt(limit)}`;
  res.json(db.prepare(sql).all(...params));
});

router.get('/:id', (req, res) => {
  const sale = db.prepare(`
    SELECT s.*, c.name as customer_name, c.phone as customer_phone, u.full_name as user_name
    FROM sales s
    LEFT JOIN customers c ON s.customer_id = c.id
    LEFT JOIN users u ON s.user_id = u.id
    WHERE s.id = ?
  `).get(req.params.id);
  if (!sale) return res.status(404).json({ error: 'Not found' });
  const items = db.prepare('SELECT * FROM sale_items WHERE sale_id = ?').all(req.params.id);
  res.json({ ...sale, items });
});

router.post('/', (req, res) => {
  const {
    items, customer_id, subtotal, tax, discount, discount_type,
    total, payment_method, amount_paid, change_due, user_id, notes
  } = req.body;

  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'No items in cart' });
  }

  const invoice_number = generateInvoiceNumber();
  const txn = db.transaction(() => {
    const saleInfo = db.prepare(`
      INSERT INTO sales (invoice_number, customer_id, subtotal, tax, discount, discount_type,
                         total, payment_method, amount_paid, change_due, user_id, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(invoice_number, customer_id || null, subtotal, tax, discount || 0, discount_type || 'amount',
           total, payment_method || 'cash', amount_paid || total, change_due || 0,
           user_id || null, notes || '');
    const saleId = saleInfo.lastInsertRowid;

    const insertItem = db.prepare(`
      INSERT INTO sale_items (sale_id, product_id, product_name, quantity, unit_price, unit_cost, subtotal)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const updateStock = db.prepare(`
      UPDATE products SET stock = stock - ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `);
    const insertMovement = db.prepare(`
      INSERT INTO stock_movements (product_id, type, quantity, reference, notes)
      VALUES (?, 'sale', ?, ?, 'POS sale')
    `);

    for (const item of items) {
      const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.product_id);
      if (!product) continue;
      insertItem.run(saleId, item.product_id, product.name, item.quantity, item.unit_price,
                     product.cost, item.subtotal);
      updateStock.run(item.quantity, item.product_id);
      insertMovement.run(item.product_id, item.quantity, invoice_number);
    }

    if (customer_id) {
      db.prepare(`
        UPDATE customers SET total_spent = total_spent + ?, loyalty_points = loyalty_points + ?
        WHERE id = ?
      `).run(total, Math.floor(total), customer_id);
    }

    return saleId;
  });

  try {
    const saleId = txn();
    res.json({ id: saleId, invoice_number, message: 'Sale completed' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/:id/refund', (req, res) => {
  const sale = db.prepare('SELECT * FROM sales WHERE id = ?').get(req.params.id);
  if (!sale) return res.status(404).json({ error: 'Sale not found' });
  if (sale.status === 'refunded') return res.status(400).json({ error: 'Already refunded' });

  const txn = db.transaction(() => {
    const items = db.prepare('SELECT * FROM sale_items WHERE sale_id = ?').all(req.params.id);
    const updateStock = db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?');
    const insertMovement = db.prepare(`
      INSERT INTO stock_movements (product_id, type, quantity, reference, notes)
      VALUES (?, 'refund', ?, ?, 'Refund')
    `);
    for (const item of items) {
      if (item.product_id) {
        updateStock.run(item.quantity, item.product_id);
        insertMovement.run(item.product_id, item.quantity, sale.invoice_number);
      }
    }
    db.prepare("UPDATE sales SET status = 'refunded' WHERE id = ?").run(req.params.id);
  });
  txn();
  res.json({ message: 'Refunded' });
});

module.exports = router;
