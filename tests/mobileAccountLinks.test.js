const assert = require('node:assert/strict');
const { test } = require('node:test');
const { generateToken } = require('../utils/tokens');

test('mobile accepts a local or production verification link, or the token alone', async () => {
  const { getAccountToken } = await import('../mobile/accountLinks.mjs');
  const getVerificationToken = value => getAccountToken(value, 'verify-email');
  const { token } = generateToken();
  assert.equal(getVerificationToken(` https://nextstep.example/verify-email?token=${token}\n`), token);
  assert.equal(getVerificationToken(`http://localhost:5173/verify-email?token=${token}`), token);
  assert.equal(getVerificationToken(token.toUpperCase()), token);
  assert.equal(getVerificationToken(`https://nextstep.example/reset-password?token=${token}`), null);
  assert.equal(getVerificationToken(`https://nextstep.example/verify-email?token=${token}&token=${token}`), null);
  assert.equal(getVerificationToken('bad-link'), null);
});

test('mobile extracts reset tokens and keeps reset and verification links distinct', async () => {
  const { getAccountToken } = await import('../mobile/accountLinks.mjs');
  const { token } = generateToken();
  assert.equal(getAccountToken(`https://nextstep.example/app/reset-password?token=${token}`, 'reset-password'), token);
  assert.equal(getAccountToken(`https://nextstep.example/verify-email?token=${token}`, 'reset-password'), null);
  assert.equal(getAccountToken(token, 'reset-password'), token);
});
