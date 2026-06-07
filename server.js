const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');

require('./db/database');

const productsRouter   = require('./routes/products');
const categoriesRouter = require('./routes/categories');
const customersRouter  = require('./routes/customers');
const salesRouter      = require('./routes/sales');
const reportsRouter    = require('./routes/reports');
const settingsRouter   = require('./routes/settings');
const usersRouter      = require('./routes/users');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/products',   productsRouter);
app.use('/api/categories', categoriesRouter);
app.use('/api/customers',  customersRouter);
app.use('/api/sales',      salesRouter);
app.use('/api/reports',    reportsRouter);
app.use('/api/settings',   settingsRouter);
app.use('/api/users',      usersRouter);

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));
app.get('/reports', (req, res) => res.sendFile(path.join(__dirname, 'public', 'reports.html')));

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n╔════════════════════════════════════════╗`);
  console.log(`║   POS System running on port ${PORT}      ║`);
  console.log(`╠════════════════════════════════════════╣`);
  console.log(`║   POS:      http://localhost:${PORT}      ║`);
  console.log(`║   Admin:    http://localhost:${PORT}/admin     ║`);
  console.log(`║   Reports:  http://localhost:${PORT}/reports   ║`);
  console.log(`╚════════════════════════════════════════╝\n`);
});
