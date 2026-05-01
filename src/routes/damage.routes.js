const express = require('express');
const router = express.Router();
const pool = require('../db');
const auth = require('../middleware/auth.middleware');

// ➕ CREATE DAMAGE
router.post('/', auth, async (req, res) => {
  try {
    const { inspection_id, container, side, x, y, type, note } = req.body;
    const companyId = req.companyId;

    if (!inspection_id || !container || !side || x == null || y == null || !type) {
      return res.status(400).json({ error: 'Missing fields' });
    }

    await pool.query(
      `INSERT INTO damages 
      (company_id, inspection_id, container, side, x, y, type, note)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [companyId, inspection_id, container, side, x, y, type, note || null]
    );

    res.json({ success: true });

  } catch (err) {
    console.error('CREATE DAMAGE ERROR:', err);
    res.status(500).json({ error: 'DB error' });
  }
});

// 📥 GET DAMAGES (по інспекції)
router.get('/container/:container', auth, async (req, res) => {
  try {
    const { container } = req.params;
    const companyId = req.companyId;

    const result = await pool.query(
      `SELECT * FROM damages
       WHERE container = $1 AND company_id = $2
       ORDER BY created_at DESC`,
      [container, companyId]
    );

    res.json(result.rows);

  } catch (err) {
    console.error('GET DAMAGE BY CONTAINER ERROR:', err);
    res.status(500).json({ error: 'DB error' });
  }
});

module.exports = router;