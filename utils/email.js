const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';

const escapeHtml = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function emailDeliveryMode() {
  if (process.env.BREVO_API_KEY && process.env.EMAIL_FROM) return 'email';
  return process.env.NODE_ENV === 'production' ? 'unavailable' : 'server-log';
}

exports.emailDeliveryMode = emailDeliveryMode;

async function sendEmail({ to, subject, html, text }) {
  const { BREVO_API_KEY, EMAIL_FROM, EMAIL_FROM_NAME } = process.env;
  const delivery = emailDeliveryMode();

  if (delivery === 'unavailable') throw new Error('Email is not configured');
  if (delivery === 'server-log') {
    // Local development without a key: print the email instead of sending it
    console.log(`[email not configured] To: ${to}\nSubject: ${subject}\n${text}\n`);
    return;
  }

  const res = await fetch(BREVO_URL, {
    method: 'POST',
    headers: { 'api-key': BREVO_API_KEY, 'Content-Type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: EMAIL_FROM_NAME || 'Job Tracker', email: EMAIL_FROM },
      to: [{ email: to }],
      subject,
      htmlContent: html,
      textContent: text
    })
  });
  if (!res.ok) throw new Error(`Email provider error ${res.status}: ${await res.text()}`);
}

const frontendUrl = () => (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');

exports.sendVerificationEmail = (user, token) => {
  const link = `${frontendUrl()}/verify-email?token=${token}`;
  return sendEmail({
    to: user.email,
    subject: 'Verify your email',
    text: `Hi ${user.firstName || 'there'},\n\nConfirm your email to finish creating your account:\n${link}\n\nThis link expires in 24 hours. If you didn't sign up, ignore this email.`,
    html: `<p>Hi ${escapeHtml(user.firstName) || 'there'},</p><p><a href="${link}">Confirm your email</a> to finish creating your account.</p><p>This link expires in 24 hours. If you didn't sign up, ignore this email.</p>`
  });
};

exports.sendPasswordResetEmail = (user, token, format = 'link') => {
  if (format === 'code') {
    return sendEmail({
      to: user.email,
      subject: 'Your Nextstep password reset code',
      text: `Hi ${user.firstName || 'there'},\n\nPaste this code into Forgot password in the Nextstep app to choose a new password:\n\n${token}\n\nThis code expires in 1 hour. If you didn't ask for this, ignore this email.`,
      html: `<p>Hi ${escapeHtml(user.firstName) || 'there'},</p><p>Paste this code into <strong>Forgot password</strong> in the Nextstep app to choose a new password.</p><p><code style="word-break:break-all">${escapeHtml(token)}</code></p><p>This code expires in 1 hour. If you didn't ask for this, ignore this email.</p>`
    });
  }

  const link = `${frontendUrl()}/reset-password?token=${token}`;
  return sendEmail({
    to: user.email,
    subject: 'Reset your password',
    text: `Hi ${user.firstName || 'there'},\n\nReset your password here:\n${link}\n\nThis link expires in 1 hour. If you didn't ask for this, ignore this email.`,
    html: `<p>Hi ${escapeHtml(user.firstName) || 'there'},</p><p><a href="${link}">Reset your password</a>.</p><p>This link expires in 1 hour. If you didn't ask for this, ignore this email.</p>`
  });
};
