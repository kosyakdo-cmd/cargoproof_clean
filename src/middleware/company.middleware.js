module.exports = (req, res, next) => {
  if (!req.user || !req.user.companyId) {
    return res.status(401).json({ error: 'No company in token' });
  }

  req.companyId = req.user.companyId;
  next();
};