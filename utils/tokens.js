const crypto = require('crypto');

exports.TTL = {
  verify: 24 * 60 * 60 * 1000,   // 24 hours
  reset: 60 * 60 * 1000          // 1 hour
};

// token goes in the email; hash goes in the database
exports.generateToken = () => {
  const token = crypto.randomBytes(32).toString('hex');
  return { token, hash: exports.hashToken(token) };
};

// String() blocks NoSQL injection, same idea as the login controller
exports.hashToken = (token) =>
  crypto.createHash('sha256').update(String(token)).digest('hex');