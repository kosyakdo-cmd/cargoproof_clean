const express = require('express');
const router = express.Router();
const nodemailer = require('nodemailer');

// 🔐 ENV
const EMAIL = process.env.EMAIL;
const PASSWORD = process.env.EMAIL_PASS;
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || EMAIL;

// 📩 transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: EMAIL,
    pass: PASSWORD
  }
});

// 🛠 SUPPORT ROUTE
console.log("EMAIL:", EMAIL);
console.log("PASS:", PASSWORD);
console.log("ADMIN:", ADMIN_EMAIL);
router.post('/', async (req, res) => {
  try {
    const { message } = req.body;

    // ❌ якщо пусто
    if (!message || message.trim() === '') {
      return res.status(400).json({ error: 'Message is empty' });
    }

    // 🧠 безпечний доступ
    const companyId = req.user?.companyId || 'unknown';
    const userId = req.user?.userId || 'unknown';

    // 📩 лист
    const mailOptions = {
      from: EMAIL,
      to: ADMIN_EMAIL,
      subject: '🛠 CargoProof Support Request',
      text: `
🛠 CargoProof Support

Company ID: ${companyId}
User ID: ${userId}

------------------------
Message:
${message}
------------------------
      `
    };

    // 📤 send
    await transporter.sendMail(mailOptions);

    res.json({ success: true });

  } catch (err) {
    console.error('❌ EMAIL ERROR:', err);
    res.status(500).json({ error: 'email error' });
  }
});

module.exports = router;