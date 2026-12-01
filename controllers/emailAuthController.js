const { User } = require('../models');
const { generateToken, hashToken, TTL } = require('../utils/tokens');
const { emailDeliveryMode, sendVerificationEmail, sendPasswordResetEmail } = require('../utils/email');

const cleanEmail = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');

// Don't await sending: the response time must not reveal whether the account exists
const sendInBackground = (promise) =>
  promise.catch((err) => console.error('Email failed:', err.message));

// POST /api/auth/verify-email   { token }
exports.verifyEmail = async (req, res, next) => {
  try {
    const token = req.body?.token;
    if (typeof token !== 'string' || !token) {
      return res.status(400).json({ error: 'token is required' });
    }

    const result = await User.updateOne(
      { verificationTokenHash: hashToken(token), verificationExpires: { $gt: new Date() } },
      { $set: { emailVerified: true }, $unset: { verificationTokenHash: '', verificationExpires: '' } }
    );
    if (!result.matchedCount) {
      return res.status(400).json({ error: 'This verification link is invalid or has expired' });
    }
    res.status(200).json({ message: 'Email verified. You can now log in.' });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/resend-verification   { email }
exports.resendVerification = async (req, res, next) => {
  try {
    const email = cleanEmail(req.body?.email);
    if (!email) return res.status(400).json({ error: 'email is required' });
    const delivery = emailDeliveryMode();
    if (delivery === 'unavailable') {
      return res.status(503).json({ error: 'Email verification is temporarily unavailable.' });
    }

    const user = await User.findOne({ email });
    if (user && !user.emailVerified) {
      const { token, hash } = generateToken();
      await User.updateOne(
        { _id: user._id },
        { $set: { verificationTokenHash: hash, verificationExpires: new Date(Date.now() + TTL.verify) } }
      );
      sendInBackground(sendVerificationEmail(user, token));
    }
    res.status(200).json({
      delivery,
      message: delivery === 'server-log'
        ? 'If the account needs verification, check the local API logs for a link.'
        : 'If the account needs verification, check your inbox for a link.'
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/forgot-password   { email, client? }
exports.forgotPassword = async (req, res, next) => {
  try {
    const email = cleanEmail(req.body?.email);
    if (!email) return res.status(400).json({ error: 'email is required' });
    const delivery = emailDeliveryMode();
    if (delivery === 'unavailable') {
      return res.status(503).json({ error: 'Password reset is temporarily unavailable.' });
    }

    const format = req.body?.client === 'mobile' ? 'code' : 'link';
    let devResetToken;
    const user = await User.findOne({ email });
    if (user) {
      const { token, hash } = generateToken();
      await User.updateOne(
        { _id: user._id },
        { $set: { resetTokenHash: hash, resetExpires: new Date(Date.now() + TTL.reset) } }
      );
      sendInBackground(sendPasswordResetEmail(user, token, format));
      devResetToken = token;
    }

    res.status(200).json({
      delivery,
      message: `If an account uses that email, a reset ${format} has been sent.`,
      // DEV ONLY, for Bruno. NEVER set EXPOSE_EMAIL_TOKENS on the droplet.
      ...(process.env.EXPOSE_EMAIL_TOKENS === 'true' && devResetToken && { devResetToken })
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/reset-password   { token, password }
exports.resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body || {};
    if (typeof token !== 'string' || !token) {
      return res.status(400).json({ error: 'token is required' });
    }
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'password must be at least 8 characters' });
    }
    if (Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({ error: 'Password must be no more than 72 UTF-8 bytes.' });
    }

    const user = await User.findOne({
      resetTokenHash: hashToken(token),
      resetExpires: { $gt: new Date() }
    }).select('+resetTokenHash +resetExpires');
    if (!user) {
      return res.status(400).json({ error: 'This password reset request is invalid or has expired.' });
    }

    // MUST use save(), not updateOne(): save() runs the bcrypt pre-save hook in User.js
    user.password = password;
    user.emailVerified = true;           // they proved they own this inbox
    user.resetTokenHash = undefined;     // single use
    user.resetExpires = undefined;
    await user.save();

    res.status(200).json({ message: 'Password updated. You can now log in.' });
  } catch (err) {
    next(err);
  }
};
