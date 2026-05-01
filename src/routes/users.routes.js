const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const pool = require('../db');

const auth = require('../middleware/auth.middleware');
const role = require('../middleware/role.middleware');

// 🔥 helper
function getCompanyId(req) {
  return req.user?.companyId || req.companyId;
}


// 🚚 CREATE DRIVER
router.post('/create-driver', auth, role(['admin']), async (req, res) => {
  try {
    const { email, password, first_name, last_name, phone } = req.body;
    const companyId = getCompanyId(req);

    if (!email || !password) {
      return res.status(400).json({ error: 'Missing data' });
    }

    // 🔍 перевірка email (в межах компанії)
    const existing = await pool.query(
      'SELECT id FROM users WHERE email = $1 AND company_id = $2',
      [email, companyId]
    );

    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'User already exists' });
    }

    const hashed = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users 
      (email, password, company_id, role, first_name, last_name, phone, is_active) 
      VALUES ($1, $2, $3, $4, $5, $6, $7, true)
      RETURNING id, email, first_name, last_name, phone, is_active`,
      [
        email,
        hashed,
        companyId,
        'driver',
        first_name || null,
        last_name || null,
        phone || null
      ]
    );

    res.json({ success: true, user: result.rows[0] });

  } catch (err) {
    console.error('CREATE DRIVER ERROR:', err);
    res.status(500).json({ error: 'Create driver error' });
  }
});


// 👥 GET DRIVERS
router.get('/drivers', auth, role(['admin']), async (req, res) => {
  try {
    const companyId = getCompanyId(req);

    const drivers = await pool.query(
      `SELECT id, email, first_name, last_name, phone, is_active
       FROM users 
       WHERE company_id = $1 AND role = 'driver'
       ORDER BY id DESC`,
      [companyId]
    );

    res.json(drivers.rows);

  } catch (err) {
    console.error('FETCH DRIVERS ERROR:', err);
    res.status(500).json({ error: 'Fetch drivers error' });
  }
});


// 🔴 DISABLE DRIVER
router.put('/drivers/:id/disable', auth, role(['admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const companyId = getCompanyId(req);

    const result = await pool.query(
      `UPDATE users 
       SET is_active = false
       WHERE id = $1 AND company_id = $2 AND role = 'driver'
       RETURNING id`,
      [id, companyId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Driver not found' });
    }

    res.json({ success: true });

  } catch (err) {
    console.error('DISABLE DRIVER ERROR:', err);
    res.status(500).json({ error: 'Disable driver error' });
  }
});


// 🟢 ENABLE DRIVER
router.put('/drivers/:id/enable', auth, role(['admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const companyId = getCompanyId(req);

    const result = await pool.query(
      `UPDATE users 
       SET is_active = true
       WHERE id = $1 AND company_id = $2 AND role = 'driver'
       RETURNING id`,
      [id, companyId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Driver not found' });
    }

    res.json({ success: true });

  } catch (err) {
    console.error('ENABLE DRIVER ERROR:', err);
    res.status(500).json({ error: 'Enable driver error' });
  }
});


// ❌ DELETE DRIVER (краще не юзати, але залишимо)
router.delete('/drivers/:id', auth, role(['admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const companyId = getCompanyId(req);

    const result = await pool.query(
      `DELETE FROM users 
       WHERE id = $1 AND company_id = $2 AND role = 'driver'
       RETURNING id`,
      [id, companyId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Driver not found or not yours' });
    }

    res.json({ success: true });

  } catch (err) {
    console.error('DELETE DRIVER ERROR:', err);
    res.status(500).json({ error: 'Delete driver error' });
  }
});


// ✏️ UPDATE DRIVER (БЕЗ ПАРОЛЯ)
router.put('/drivers/:id', auth, role(['admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const { email, first_name, last_name, phone } = req.body;
    const companyId = getCompanyId(req);

    // 🔍 перевірка існування
    const check = await pool.query(
      `SELECT id FROM users 
       WHERE id = $1 AND company_id = $2 AND role = 'driver'`,
      [id, companyId]
    );

    if (check.rows.length === 0) {
      return res.status(404).json({ error: 'Driver not found' });
    }

    // 🔍 перевірка email дублю
    if (email) {
      const emailCheck = await pool.query(
        `SELECT id FROM users 
         WHERE email = $1 AND company_id = $2 AND id != $3`,
        [email, companyId, id]
      );

      if (emailCheck.rows.length > 0) {
        return res.status(400).json({ error: 'Email already used' });
      }
    }

    const result = await pool.query(
      `UPDATE users 
       SET email = COALESCE($1, email),
           first_name = COALESCE($2, first_name),
           last_name = COALESCE($3, last_name),
           phone = COALESCE($4, phone)
       WHERE id = $5 AND company_id = $6
       RETURNING id, email, first_name, last_name, phone, is_active`,
      [
        email || null,
        first_name || null,
        last_name || null,
        phone || null,
        id,
        companyId
      ]
    );

    res.json({ success: true, user: result.rows[0] });

  } catch (err) {
    console.error('UPDATE DRIVER ERROR:', err);
    res.status(500).json({ error: 'Update driver error' });
  }
});


// 🔐 RESET PASSWORD
router.post('/drivers/:id/reset-password', auth, role(['admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const companyId = getCompanyId(req);

    const check = await pool.query(
      `SELECT id FROM users 
       WHERE id = $1 AND company_id = $2 AND role = 'driver'`,
      [id, companyId]
    );

    if (check.rows.length === 0) {
      return res.status(404).json({ error: 'Driver not found' });
    }

    const newPass = Math.random().toString(36).slice(-8);
    const hash = await bcrypt.hash(newPass, 10);

    await pool.query(
      `UPDATE users SET password = $1 WHERE id = $2`,
      [hash, id]
    );

    res.json({
      success: true,
      newPassword: newPass
    });

  } catch (err) {
    console.error('RESET PASSWORD ERROR:', err);
    res.status(500).json({ error: 'Reset password error' });
  }
});


module.exports = router;