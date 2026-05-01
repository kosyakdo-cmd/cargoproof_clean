require('dotenv').config(); // 🔥 ОБОВʼЯЗКОВО ПЕРШИЙ

const pool = require('./db');

pool.query('SELECT NOW()', (err, res) => {
  if (err) {
    console.error('❌ DB ERROR:', err);
  } else {
    console.log('✅ DB CONNECTED:', res.rows);
  }
});

const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();

// 🔥 ROUTES
const uploadRoutes = require('./routes/upload.routes');
const historyRoutes = require('./routes/history.routes');
const compareRoutes = require('./routes/compare.routes');
const aiRoutes = require('./routes/ai.routes');
const authRoutes = require('./routes/auth.routes');
const companyRoutes = require('./routes/company.routes');
const usersRoutes = require('./routes/users.routes');
const supportRoutes = require('./routes/support');
const pdfRoutes = require('./routes/pdf.routes'); 
const rateLimit = require('express-rate-limit');
const damageRoutes = require('./routes/damage.routes');
const containerRoutes = require('./routes/container.routes'); // ✅ ДОДАНО

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 хв
  max: 100, // 100 запитів з IP
  message: "Too many requests, try later"
});

// 🔐 middleware
const auth = require('./middleware/auth.middleware');

// ⚙️ БАЗОВІ MIDDLEWARE
app.use(cors());
app.use(express.json());

app.use((err, req, res, next) => {
  console.error("🔥 SERVER ERROR:", err);
  res.status(500).json({ error: "Internal server error" });
});

app.use(limiter);

// 📁 static
app.use(express.static(path.join(__dirname, '../public')));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// 🔐 AUTH
app.use('/api/auth', authRoutes);

// 🛠 SUPPORT
app.use('/api/support', auth, supportRoutes);

// 🌐 API
app.use('/api/upload', uploadRoutes);
app.use('/api/history', historyRoutes);
app.use('/api/pdf', pdfRoutes); // 🔥 ОСЬ ВОНО — КЛЮЧ
app.use('/api/compare', compareRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/company', companyRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/damage', damageRoutes);
app.use('/api/container', containerRoutes);
app.use((req, res, next) => {
  console.log(`${req.method} ${req.url}`);
  next();
});
// 🏠 ROOT
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/auth.html'));
});


// 🚀 START
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`🚀 CargoProof SaaS server running on port ${PORT}`);
});

