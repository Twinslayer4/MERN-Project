const { User } = require('../models');
const { generateToken, TTL } = require('../utils/tokens');
const { emailDeliveryMode, sendVerificationEmail } = require('../utils/email');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /api/users
exports.createUser = async (req, res, next) => {
  try {
    const { firstName = '', lastName = '', login, password, email: rawEmail } = req.body || {};

    if (!login || !password) {
      return res.status(400).json({ error: 'login and password are required' });
    }

    const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
    if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)) {
      return res.status(400).json({ error: 'A valid email is required' });
    }
    const delivery = emailDeliveryMode();
    if (delivery === 'unavailable') {
      return res.status(503).json({ error: 'Email verification is temporarily unavailable. Please try creating your account later.' });
    }

    if (await User.exists({ login: String(login) })) {
      return res.status(409).json({ error: 'A user with that login already exists' });
    }
    if (await User.exists({ email })) {
      return res.status(409).json({ error: 'An account with that email already exists' });
    }

    const { token: verifyToken, hash } = generateToken();

    // role is intentionally not read from the request body: letting clients
    // choose their own role would let anyone register as an admin.
    // The password is hashed by the User model before it is saved.
    const user = await User.create({
      firstName: String(firstName),
      lastName: String(lastName),
      login: String(login),
      password: String(password),
      email,
      role: 'user',
      emailVerified: false,
      verificationTokenHash: hash,
      verificationExpires: new Date(Date.now() + TTL.verify)
    });

    // If sending fails the account still exists; the user can use resend-verification
    sendVerificationEmail(user, verifyToken).catch((err) =>
      console.error('Verification email failed:', err.message)
    );

    // No login token here any more: the user must verify their email first.
    res.status(201).location(`/api/users/${user._id}`).json({
      delivery,
      message: delivery === 'server-log'
        ? 'Account created. Check the local API logs for your verification link.'
        : 'Account created. Check your email to verify your address before logging in.',
      user,
      // DEV ONLY, for Bruno. NEVER set EXPOSE_EMAIL_TOKENS on the droplet.
      ...(process.env.EXPOSE_EMAIL_TOKENS === 'true' && { devVerificationToken: verifyToken })
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/users/:userId
exports.getUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.userId).lean();

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.status(200).json(user);
  } catch (err) {
    next(err);
  }
};
