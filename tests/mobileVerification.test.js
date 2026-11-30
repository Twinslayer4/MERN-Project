const assert = require('node:assert/strict');
const { test } = require('node:test');
const { generateToken } = require('../utils/tokens');

test('mobile accepts a local or production verification link, or the token alone', async () => {
  const { getVerificationToken } = await import('../mobile/verification.mjs');
  const { token } = generateToken();
  assert.equal(getVerificationToken(` https://nextstep.example/verify-email?token=${token}\n`), token);
  assert.equal(getVerificationToken(`http://localhost:5173/verify-email?token=${token}`), token);
  assert.equal(getVerificationToken(token.toUpperCase()), token);
  assert.equal(getVerificationToken(`https://nextstep.example/reset-password?token=${token}`), null);
  assert.equal(getVerificationToken(`https://nextstep.example/verify-email?token=${token}&token=${token}`), null);
  assert.equal(getVerificationToken('bad-link'), null);
});
