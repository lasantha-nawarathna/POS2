const express = require('express');
const router = express.Router();
const db = require('../db/database');

router.get('/dashboard', (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  const monthStart = today.substring(0, 7) + '-01';

  const todaySales = db.prepare(`
    SELECT COALESCE(SUM(total), 0) as total, COUNT(*) as count
    FROM sales WHERE date(created_at) = date(?) AND status = 'completed'
  `).get(today);

  const monthSales = db.prepare(`
    SELECT COALESCE(SUM(total), 0) as total, COUNT(*) as count
    FROM sales WHERE date(created_at) >= date(?) AND status = 'completed'
  `).get(monthStart);

  const totalProducts = db.prepare('SELECT COUNT(*) as c FROM products WHERE active = 1').get().c;
  const lowStock = db.prepare(`
    SELECT COUNT(*) as c FROM products WHERE active = 1 AND stock_alert > 0 AND stock <= stock_alert
  `).get().c;
  const totalCustomers = db.prepare('SELECT COUNT(*) as c FROM customers').get().c;

  const topProducts = db.prepare(`
    SELECT si.product_name, SUM(si.quantity) as qty, SUM(si.subtotal) as revenue
    FROM sale_items si
    JOIN sales s ON s.id = si.sale_id
    WHERE date(s.created_at) >= date(?) AND s.status = 'completed'
    GROUP BY si.product_id, si.product_name
    ORDER BY qty DESC
    LIMIT 10
  `).all(monthStart);

  const salesByDay = db.prepare(`
    SELECT date(created_at) as date, COUNT(*) as count, COALESCE(SUM(total), 0) as total
    FROM sales
    WHERE date(created_at) >= date('now', '-7 days') AND status = 'completed'
    GROUP BY date(created_at)
    ORDER BY date
  `).all();

  const paymentMethods = db.prepare(`
    SELECT payment_method, COUNT(*) as count, COALESCE(SUM(total), 0) as total
    FROM sales WHERE date(created_at) >= date(?) AND status = 'completed'
    GROUP BY payment_method
  `).all(monthStart);

  res.json({
    today: todaySales,
    month: monthSales,
    totalProducts,
    lowStock,
    totalCustomers,
    topProducts,
    salesByDay,
    paymentMethods
  });
});

router.get('/sales-by-period', (req, res) => {
  const { from, to } = req.query;
  if (!from || !to) return res.status(400).json({ error: 'from and to required' });
  const rows = db.prepare(`
    SELECT date(created_at) as date, COUNT(*) as count, COALESCE(SUM(total), 0) as total,
           COALESCE(SUM(tax), 0) as tax, COALESCE(SUM(discount), 0) as discount
    FROM sales
    WHERE date(created_at) BETWEEN date(?) AND date(?) AND status = 'completed'
    GROUP BY date(created_at)
    ORDER BY date
  `).all(from, to);
  res.json(rows);
});

router.get('/inventory', (req, res) => {
  const rows = db.prepare(`
    SELECT p.id, p.name, p.stock, p.stock_alert, p.cost, p.price, c.name as category_name
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE p.active = 1
    ORDER BY (p.stock <= p.stock_alert) DESC, p.stock ASC
  `).all();
  res.json(rows);
});

router.get('/profit', (req, res) => {
  const { from, to } = req.query;
  let where = "WHERE s.status = 'completed'";
  const params = [];
  if (from) { where += ' AND date(s.created_at) >= date(?)'; params.push(from); }
  if (to)   { where += ' AND date(s.created_at) <= date(?)'; params.push(to); }
  const row = db.prepare(`
    SELECT COALESCE(SUM(si.subtotal - (si.unit_cost * si.quantity)), 0) as profit,
           COALESCE(SUM(si.subtotal), 0) as revenue,
           COALESCE(SUM(si.unit_cost * si.quantity), 0) as cost
    FROM sale_items si
    JOIN sales s ON s.id = si.sale_id
    ${where}
  `).get(...params);
  res.json(row);
});

module.exports = router;
