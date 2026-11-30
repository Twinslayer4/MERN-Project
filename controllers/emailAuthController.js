const { User } = require('../models');
const { generateToken, hashToken, TTL } = require('../utils/tokens');
const { sendVerificationEmail, sendPasswordResetEmail } = require('../utils/email');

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

    const user = await User.findOne({
      verificationTokenHash: hashToken(token),
      verificationExpires: { $gt: new Date() }
    });
    if (!user) {
      return res.status(400).json({ error: 'This verification link is invalid or has expired' });
    }

    await User.updateOne(
      { _id: user._id },
      { $set: { emailVerified: true }, $unset: { verificationTokenHash: '', verificationExpires: '' } }
    );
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

    const user = await User.findOne({ email });
    if (user && !user.emailVerified) {
      const { token, hash } = generateToken();
      await User.updateOne(
        { _id: user._id },
        { $set: { verificationTokenHash: hash, verificationExpires: new Date(Date.now() + TTL.verify) } }
      );
      sendInBackground(sendVerificationEmail(user, token));
    }
    res.status(200).json({ message: 'If that account exists and is not verified yet, a new email has been sent.' });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/forgot-password   { email }
exports.forgotPassword = async (req, res, next) => {
  try {
    const email = cleanEmail(req.body?.email);
    if (!email) return res.status(400).json({ error: 'email is required' });

    let devResetToken;
    const user = await User.findOne({ email });
    if (user) {
      const { token, hash } = generateToken();
      await User.updateOne(
        { _id: user._id },
        { $set: { resetTokenHash: hash, resetExpires: new Date(Date.now() + TTL.reset) } }
      );
      sendInBackground(sendPasswordResetEmail(user, token));
      devResetToken = token;
    }

    res.status(200).json({
      message: 'If an account uses that email, a reset link has been sent.',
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

    const user = await User.findOne({
      resetTokenHash: hashToken(token),
      resetExpires: { $gt: new Date() }
    }).select('+resetTokenHash +resetExpires');
    if (!user) {
      return res.status(400).json({ error: 'This reset link is invalid or has expired' });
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