const express = require('express');
const router = express.Router();
const pool = require('../db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET;

// REGISTER
router.post('/register', async (req, res) => {
  const { email, password, company_name } = req.body;

  try {
    // компанія
    const company = await pool.query(
      'INSERT INTO companies (name) VALUES ($1) RETURNING *',
      [company_name]
    );

    const companyId = company.rows[0].id;

    // пароль
    const hashed = await bcrypt.hash(password, 10);

    // юзер
await pool.query(
   'INSERT INTO users (email, password, company_id, role) VALUES ($1, $2, $3, $4)',
   [email, hashed, companyId, 'admin']
   );

    res.json({ success: true });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'register error' });
  }
});

// LOGIN
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await pool.query(
      'SELECT * FROM users WHERE email = $1',
      [email]
    );

    if (user.rows.length === 0) {
      return res.status(400).json({ error: 'user not found' });
    }

    const valid = await bcrypt.compare(password, user.rows[0].password);

    if (!valid) {
      return res.status(400).json({ error: 'wrong password' });
    }

    const token = jwt.sign(
      {
        userId: user.rows[0].id,
        companyId: user.rows[0].company_id,
        role: user.rows[0].role
      },
      SECRET,
      { expiresIn: '7d' }
    );

    res.json({ token });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'login error' });
  }
});

module.exports = router;