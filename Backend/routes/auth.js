// Backend/routes/auth.js
const express = require('express');
const router = express.Router();
const pool = require('../db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET || 'change_this_secret';

// Register
router.post('/register', async (req, res) => {
  const { full_name, phone, location, email, password } = req.body;
  if (!full_name || !email || !password) return res.status(400).json({ error: 'full_name, email and password required' });

  try {
    const [exists] = await pool.execute('SELECT farmer_id FROM farmers WHERE email = ?', [email]);
    if (exists.length) return res.status(409).json({ error: 'Email already registered' });

    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(password, salt);

    const [result] = await pool.execute(
      'INSERT INTO farmers (full_name, phone, location, email, password_hash) VALUES (?,?,?,?,?)',
      [full_name, phone || null, location || null, email, hash]
    );

    const farmer_id = result.insertId;
    const token = jwt.sign({ farmer_id, email }, JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ message: 'Registered', farmer_id, token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'email and password required' });

  try {
    const [rows] = await pool.execute('SELECT farmer_id, password_hash, full_name FROM farmers WHERE email = ?', [email]);
    if (!rows.length) return res.status(401).json({ error: 'Invalid credentials' });

    const user = rows[0];
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) return res.status(401).json({ error: 'Invalid credentials' });

    const token = jwt.sign({ farmer_id: user.farmer_id, email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ message: 'Logged in', farmer_id: user.farmer_id, full_name: user.full_name, token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
