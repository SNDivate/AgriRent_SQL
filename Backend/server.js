// server.js (updated)
const express = require('express');
const cors = require('cors');
const pool = require('./db');
require('dotenv').config();
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;

// --- Middleware
app.use(cors());
app.use(express.json()); // parse JSON bodies

// --- Optional: serve frontend static files
// If you want your backend to serve the frontend (index.html), place the Frontend folder
// as a sibling to Backend and uncomment the line below.
// app.use(express.static(path.join(__dirname, '..', 'Frontend')));

// --- Mount auth routes (if you created routes/auth.js and middleware/auth.js)
let authRouter;
let authMiddleware;
try {
  authRouter = require('./routes/auth');
  authMiddleware = require('./middleware/auth');
  app.use('/auth', authRouter);
} catch (err) {
  console.warn('Auth routes or middleware not found. Skipping mounting /auth and protected routes.');
}

// --- Root + health
app.get('/', (req, res) => {
  res.send('AgriRent API — server is running. Use /auth/register, /auth/login, /api/equipment or /health');
});

app.get('/health', (req, res) => res.json({ status: 'ok' }));

// --- Public routes (equipment)
app.get('/api/equipment', async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM equipment');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/equipment/:id', async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM equipment WHERE equipment_id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// --- Rentals (booking & complete)
app.post('/api/rentals', async (req, res) => {
  const { equipment_id, renter_id, start_date, end_date, total_cost } = req.body;
  if (!equipment_id || !renter_id || !start_date || !end_date || !total_cost) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [r] = await conn.execute(
      `INSERT INTO rentals (equipment_id, renter_id, start_date, end_date, total_cost, status) VALUES (?,?,?,?,?, 'Booked')`,
      [equipment_id, renter_id, start_date, end_date, total_cost]
    );
    await conn.execute('UPDATE equipment SET available = 0 WHERE equipment_id = ?', [equipment_id]);
    await conn.commit();
    res.status(201).json({ rental_id: r.insertId, message: 'Booked' });
  } catch (err) {
    await conn.rollback().catch(()=>{});
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    conn.release();
  }
});

app.post('/api/rentals/:id/complete', async (req, res) => {
  const rentalId = req.params.id;
  const { amount, payment_mode } = req.body;
  if (!amount) return res.status(400).json({ error: 'Missing amount' });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.execute('UPDATE rentals SET status = ? WHERE rental_id = ?', ['Completed', rentalId]);
    await conn.execute('INSERT INTO payments (rental_id, amount, payment_mode) VALUES (?,?,?)', [rentalId, amount, payment_mode || 'Unknown']);
    const [rows] = await conn.execute('SELECT equipment_id FROM rentals WHERE rental_id = ?', [rentalId]);
    if (rows.length) {
      await conn.execute('UPDATE equipment SET available = 1 WHERE equipment_id = ?', [rows[0].equipment_id]);
    }
    await conn.commit();
    res.json({ message: 'Completed and payment recorded' });
  } catch (err) {
    await conn.rollback().catch(()=>{});
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    conn.release();
  }
});

// --- Reports
app.get('/api/reports/income-per-farmer', async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT f.farmer_id, f.full_name, COALESCE(SUM(p.amount), 0) AS total_income
      FROM farmers f
      LEFT JOIN equipment e ON e.farmer_id = f.farmer_id
      LEFT JOIN rentals r ON r.equipment_id = e.equipment_id AND r.status = 'Completed'
      LEFT JOIN payments p ON p.rental_id = r.rental_id
      GROUP BY f.farmer_id, f.full_name
      ORDER BY total_income DESC
    `);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// --- Protected example route (requires auth middleware)
if (authMiddleware) {
  app.get('/api/me', authMiddleware, async (req, res) => {
    try {
      const farmer_id = req.user && req.user.farmer_id;
      if (!farmer_id) return res.status(401).json({ error: 'Unauthorized' });
      const [rows] = await pool.execute('SELECT farmer_id, full_name, phone, location, email FROM farmers WHERE farmer_id = ?', [farmer_id]);
      if (!rows.length) return res.status(404).json({ error: 'Not found' });
      res.json(rows[0]);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  });
}

// --- 404 for unmatched API routes (nice to have)
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

// --- Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// --- Start
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
