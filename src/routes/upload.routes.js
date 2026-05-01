const express = require('express');
const router = express.Router();
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const pool = require('../db');
const auth = require('../middleware/auth.middleware');

// 🌍 BASE URL (для майбутнього cloud)
const BASE_URL = process.env.BASE_URL || '';

// 📁 TEMP storage
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const dir = path.join(__dirname, '../../uploads/temp');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },

  filename: function (req, file, cb) {
    const uniqueName = Date.now() + '-' + Math.floor(Math.random() * 1000) + '-' + file.originalname;
    cb(null, uniqueName);
  }
});

// 🚫 upload limits + базова перевірка
const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB
  },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      return cb(new Error('Only images allowed'), false);
    }
    cb(null, true);
  }
});


// 🚀 MAIN ROUTE
router.post('/', auth, upload.single('photo'), async (req, res) => {
  try {
    const { container, inspection_id, side, location } = req.body;
    const user = req.user;

    // 🔐 AUTH CHECK
    if (!user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const companyId = user.companyId;
    const userId = user.id;

    // ❌ VALIDATION
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    if (!container || !inspection_id || !side) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // 📁 FINAL DIR
    const finalDir = path.join(
      __dirname,
      '../../uploads/companies',
      String(companyId),
      container,
      inspection_id
    );

    fs.mkdirSync(finalDir, { recursive: true });

    // 📸 UNIQUE FILE NAME
    const unique = Date.now() + '-' + Math.floor(Math.random() * 1000);
    const finalPath = path.join(finalDir, `${side}-${unique}.jpg`);

    // 🔄 MOVE FILE FROM TEMP → FINAL
    fs.renameSync(req.file.path, finalPath);

    // 🌐 NORMALIZE PATH (для URL)
    const relativePath = finalPath
      .replace(/\\/g, '/')
      .split('uploads/')[1];

    const fileUrl = `${BASE_URL}/uploads/${relativePath}`;

    // 💾 SAVE TO DB
    await pool.query(
      `INSERT INTO inspections 
      (company_id, container, inspection_id, side, file_path, location, driver_id) 
      VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        companyId,
        container,
        inspection_id,
        side,
        fileUrl,
        location || null,
        userId
      ]
    );

    // ✅ RESPONSE
    res.json({
      success: true,
      file: fileUrl
    });

  } catch (err) {
    console.error('UPLOAD ERROR:', err);

    // якщо multer error
    if (err.message === 'Only images allowed') {
      return res.status(400).json({ error: err.message });
    }

    res.status(500).json({ error: 'Upload error' });
  }
});

module.exports = router;