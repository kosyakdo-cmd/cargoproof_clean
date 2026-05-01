const express = require('express');
const router = express.Router();
const pool = require('../db');
const auth = require('../middleware/auth.middleware');

// 📜 GET last + previous inspection
router.get('/:container', auth, async (req, res) => {
  try {
    const { container } = req.params;
    const companyId = req.companyId;

    if (!companyId) {
      return res.status(400).json({ error: 'companyId missing' });
    }

    if (!container) {
      return res.status(400).json({ error: 'container is required' });
    }

    // 📦 всі інспекції контейнера
    const result = await pool.query(
      `SELECT 
        i.*,
        u.first_name,
        u.last_name
      FROM inspections i
      LEFT JOIN users u ON i.driver_id = u.id
      WHERE i.container = $1 AND i.company_id = $2
      ORDER BY i.created_at DESC`,
      [container, companyId]
    );

    const rows = result.rows;

    if (rows.length === 0) {
      return res.json({ inspections: [] });
    }

    // 🧠 групуємо по inspection_id
    const grouped = {};

    rows.forEach(item => {
      if (!grouped[item.inspection_id]) {
        grouped[item.inspection_id] = {
          inspection_id: item.inspection_id,
          created_at: item.created_at,
          driver: item.first_name
            ? `${item.first_name} ${item.last_name}`
            : 'Unknown',
          photos: []
        };
      }

      grouped[item.inspection_id].photos.push({
        side: item.side,
        file: item.file_path,
        location: item.location
      });
    });

    // 🔢 перетворюємо в масив
    const inspections = Object.values(grouped);

    // 📊 беремо тільки 2 останні
    const latest = inspections[0] || null;
    const previous = inspections[1] || null;

    res.json({
      latest,
      previous
    });

  } catch (error) {
    console.error('HISTORY ERROR:', error);
    res.status(500).json({ error: 'DB error' });
  }
});

module.exports = router;