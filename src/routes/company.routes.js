const express = require('express');
const router = express.Router();
const pool = require('../db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const auth = require('../middleware/auth.middleware');
const role = require('../middleware/role.middleware');
const company = require('../middleware/company.middleware');

const SECRET = 'supersecret';


// 🏢 ОТРИМАТИ СВОЮ КОМПАНІЮ
router.get('/me', auth, company, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, address, nip, regon FROM companies WHERE id = $1',
      [req.companyId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Company not found' });
    }

    res.json(result.rows[0]);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'company fetch error' });
  }
});


// 🏢 РЕЄСТРАЦІЯ КОМПАНІЇ + АДМІНА
router.post('/register', async (req, res) => {
  try {
    const { name, address, nip, regon, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // 🔍 перевірка email
    const userExists = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [email]
    );

    if (userExists.rows.length > 0) {
      return res.status(400).json({ error: 'User already exists' });
    }

    let companyId;

    // 🔍 перевірка по NIP
    if (nip) {
      const companyExists = await pool.query(
        'SELECT id FROM companies WHERE nip = $1',
        [nip]
      );

      if (companyExists.rows.length > 0) {
        companyId = companyExists.rows[0].id;
      }
    }

    // 🏢 створення компанії
    if (!companyId) {
      const companyRes = await pool.query(
        `INSERT INTO companies (name, address, nip, regon)
         VALUES ($1,$2,$3,$4)
         RETURNING id`,
        [name, address || null, nip || null, regon || null]
      );

      companyId = companyRes.rows[0].id;
    }

    // 🔐 пароль
    const hashed = await bcrypt.hash(password, 10);

    // 👤 створення admin
    const user = await pool.query(
      `INSERT INTO users (email, password, company_id, role)
       VALUES ($1,$2,$3,'admin')
       RETURNING id`,
      [email, hashed, companyId]
    );

    // 🔑 токен
    const token = jwt.sign(
      {
        userId: user.rows[0].id,
        companyId,
        role: 'admin'
      },
      SECRET,
      { expiresIn: '7d' }
    );

    res.json({ token });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'register error' });
  }
});


// 🏢 ОНОВИТИ КОМПАНІЮ (ТІЛЬКИ ADMIN)
router.put(
  '/update',
  auth,
  role(['admin']),
  company,
  async (req, res) => {
    try {
      const { address, nip, regon } = req.body;

      // 🔍 перевірка NIP
      if (nip) {
        const exists = await pool.query(
          'SELECT id FROM companies WHERE nip = $1 AND id != $2',
          [nip, req.companyId]
        );

        if (exists.rows.length > 0) {
          return res.status(400).json({ error: 'NIP already used' });
        }
      }

      // 🔥 UPDATE БЕЗ name
      const updated = await pool.query(
        `UPDATE companies
         SET address = $1,
             nip = $2,
             regon = $3
         WHERE id = $4
         RETURNING id, name, address, nip, regon`,
        [address || null, nip || null, regon || null, req.companyId]
      );

      res.json(updated.rows[0]);

    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'update error' });
    }
  }
);

module.exports = router;