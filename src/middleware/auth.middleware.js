const jwt = require('jsonwebtoken');
const SECRET = 'supersecret';

module.exports = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({ error: 'no token' });
  }

  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, SECRET);

    // 🔥 ГОЛОВНЕ
    req.user = decoded;

    req.userId = decoded.userId;
    req.companyId = decoded.companyId;

    next();

  } catch (err) {
    return res.status(401).json({ error: 'invalid token' });
  }
};