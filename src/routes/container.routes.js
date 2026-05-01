const express = require('express');
const router = express.Router();
const pool = require('../db');
const auth = require('../middleware/auth.middleware');

// ===============================
// 👷 DRIVER VIEW (overview)
// ===============================
router.get('/overview/:container', auth, async (req, res) => {
  try {
    const { container } = req.params;
    const companyId = req.companyId;

    if (!container) {
      return res.status(400).json({ error: 'container is required' });
    }

    // 📸 ІНСПЕКЦІЇ
    const inspectionsRes = await pool.query(
      `SELECT * 
       FROM inspections
       WHERE container = $1 AND company_id = $2
       ORDER BY created_at DESC`,
      [container, companyId]
    );

    const rows = inspectionsRes.rows;

    const grouped = {};

    rows.forEach(item => {
      if (!grouped[item.inspection_id]) {
        grouped[item.inspection_id] = {
          inspection_id: item.inspection_id,
          created_at: item.created_at,
          photos: []
        };
      }

      grouped[item.inspection_id].photos.push({
        side: item.side,
        file: item.file_path
      });
    });

    const inspections = Object.values(grouped);

    const latest = inspections[0] || null;
    const previous = inspections[1] || null;

    // 🔧 DAMAGE (всі по контейнеру)
    const damageRes = await pool.query(
      `SELECT side, type, note, created_at
       FROM damages
       WHERE container = $1 AND company_id = $2
       ORDER BY created_at DESC`,
      [container, companyId]
    );

    const damages = damageRes.rows;

    res.json({
      latest,
      previous,
      damages
    });

  } catch (err) {
    console.error('OVERVIEW ERROR:', err);
    res.status(500).json({ error: 'Server error' });
  }
});


// ===============================
// 🧑‍💼 ADMIN VIEW (full history)
// ===============================
router.get('/full/:container', auth, async (req, res) => {
  try {
    const { container } = req.params;
    const companyId = req.companyId;
    const role = req.user.role;

    if (role !== 'admin') {
      return res.status(403).json({ error: 'Access denied' });
    }

    // 📸 ВСІ ІНСПЕКЦІЇ
    const inspectionsRes = await pool.query(
      `SELECT * 
       FROM inspections
       WHERE container = $1 AND company_id = $2
       ORDER BY created_at DESC`,
      [container, companyId]
    );

    const rows = inspectionsRes.rows;

    const grouped = {};

    rows.forEach(item => {
      if (!grouped[item.inspection_id]) {
        grouped[item.inspection_id] = {
          inspection_id: item.inspection_id,
          created_at: item.created_at,
          photos: []
        };
      }

      grouped[item.inspection_id].photos.push({
        side: item.side,
        file: item.file_path
      });
    });

    const inspections = Object.values(grouped);

    // 🔧 ВСІ DAMAGE
    const damageRes = await pool.query(
      `SELECT * 
       FROM damages
       WHERE container = $1 AND company_id = $2
       ORDER BY created_at DESC`,
      [container, companyId]
    );

    const damages = damageRes.rows;

    res.json({
      inspections,
      damages
    });

  } catch (err) {
    console.error('FULL VIEW ERROR:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;