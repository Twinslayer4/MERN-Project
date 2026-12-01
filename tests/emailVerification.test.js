const assert = require('node:assert/strict');
const { test } = require('node:test');
const { User } = require('../models');
const { forgotPassword, resendVerification, resetPassword } = require('../controllers/emailAuthController');
const { hashToken } = require('../utils/tokens');
const { createUser } = require('../controllers/usersController');

function setDeliveryEnvironment(t, environment, configured = false) {
  const values = {
    NODE_ENV: environment,
    BREVO_API_KEY: configured ? 'test-only-key' : '',
    EMAIL_FROM: configured ? 'verify@example.test' : '',
    FRONTEND_URL: 'https://nextstep.example.test',
    EXPOSE_EMAIL_TOKENS: 'false',
  };
  for (const [key, value] of Object.entries(values)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }
}

function response() {
  return {
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test('local resend reports log delivery without exposing an account or its verification token', async t => {
  setDeliveryEnvironment(t, 'development');
  t.mock.method(console, 'log', () => {});
  const email = 'registered@example.test';
  t.mock.method(User, 'findOne', async query => query.email === email && { _id: 'fixture', email });
  t.mock.method(User, 'updateOne', async () => ({}));

  const registered = response();
  const unknown = response();
  await resendVerification({ body: { email } }, registered, assert.fail);
  await resendVerification({ body: { email: 'unknown@example.test' } }, unknown, assert.fail);

  assert.equal(registered.statusCode, 200);
  assert.equal(unknown.statusCode, 200);
  assert.deepEqual(registered.body, unknown.body);
  assert.deepEqual(Object.keys(registered.body).sort(), ['delivery', 'message']);
  assert.equal(registered.body.delivery, 'server-log');
  assert.equal(User.updateOne.mock.callCount(), 1);
  assert.equal(console.log.mock.callCount(), 1);
});

test('production with a sender configured reports email delivery', async t => {
  setDeliveryEnvironment(t, 'production', true);
  t.mock.method(User, 'findOne', async () => ({ _id: 'fixture', email: 'registered@example.test' }));
  t.mock.method(User, 'updateOne', async () => ({}));
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true }));

  const res = response();
  await resendVerification({ body: { email: 'registered@example.test' } }, res, assert.fail);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.delivery, 'email');
  assert.equal(fetch.mock.callCount(), 1);
});

test('production with no sender reports an outage before generating verification links', async t => {
  setDeliveryEnvironment(t, 'production');
  t.mock.method(User, 'findOne', assert.fail);
  t.mock.method(User, 'create', assert.fail);

  const request = { body: { email: 'registered@example.test', login: 'fixture', password: 'test-only' } };
  const resend = response();
  const register = response();
  await resendVerification(request, resend, assert.fail);
  await createUser(request, register, assert.fail);
  assert.equal(resend.statusCode, 503);
  assert.equal(register.statusCode, 503);
});

test('the mobile client requests a one-time reset code and web requests keep the reset link', async t => {
  setDeliveryEnvironment(t, 'production', true);
  const previousApi = process.env.EXPO_PUBLIC_API_URL;
  process.env.EXPO_PUBLIC_API_URL = 'https://api.example.test';
  t.after(() => {
    if (previousApi === undefined) delete process.env.EXPO_PUBLIC_API_URL;
    else process.env.EXPO_PUBLIC_API_URL = previousApi;
  });

  const email = 'registered@example.test';
  const account = { _id: 'fixture', email, save: async () => {} };
  t.mock.method(User, 'findOne', query => {
    if (query.email) return Promise.resolve(query.email === email ? account : null);
    return { select: async () => query.resetTokenHash === account.resetTokenHash ? account : null };
  });
  t.mock.method(User, 'updateOne', async (_, update) => Object.assign(account, update.$set));

  const emails = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const body = JSON.parse(options.body);
    if (url === 'https://api.brevo.com/v3/smtp/email') {
      emails.push(body);
      return new Response(null, { status: 201 });
    }

    const handlers = {
      'https://api.example.test/api/auth/forgot-password': forgotPassword,
      'https://api.example.test/api/auth/reset-password': resetPassword,
    };
    const handler = handlers[url];
    assert.equal(typeof handler, 'function');
    const res = response();
    await handler({ body }, res, assert.fail);
    return Response.json(res.body, { status: res.statusCode });
  });

  const { requestAccountEmail, resetAccountPassword } = await import('../mobile/api.mjs');
  const { getAccountToken } = await import('../mobile/accountLinks.mjs');
  const registered = await requestAccountEmail('forgot', email);
  const unknown = await requestAccountEmail('forgot', 'unknown@example.test');

  assert.deepEqual(registered, unknown);
  assert.deepEqual(Object.keys(registered).sort(), ['delivery', 'message']);
  assert.match(registered.message, /reset code/);
  assert.equal(emails.length, 1);
  assert.doesNotMatch(emails[0].htmlContent, /<a\b/);
  assert.doesNotMatch(emails[0].textContent, /https?:\/\//);
  const code = emails[0].textContent.split('\n').map(line => getAccountToken(line, 'reset-password')).find(Boolean);
  assert.ok(code);
  assert.equal(account.resetTokenHash, hashToken(code));

  await resetAccountPassword(code, 'test-only-password');
  assert.equal(account.password, 'test-only-password');
  await assert.rejects(resetAccountPassword(code, 'another-test-password'), { status: 400 });

  const web = response();
  await forgotPassword({ body: { email } }, web, assert.fail);
  assert.equal(web.statusCode, 200);
  assert.match(web.body.message, /reset link/);
  assert.equal(emails.length, 2);
  assert.match(emails[1].htmlContent, /href="https:\/\/nextstep\.example\.test\/reset-password\?token=[a-f0-9]{64}"/);
});
