const assert = require('node:assert/strict');
const { test } = require('node:test');
const { User } = require('../models');
const { resendVerification } = require('../controllers/emailAuthController');
const { createUser } = require('../controllers/usersController');

function setDeliveryEnvironment(t, environment, configured = false) {
  const values = {
    NODE_ENV: environment,
    BREVO_API_KEY: configured ? 'test-only-key' : '',
    EMAIL_FROM: configured ? 'verify@example.test' : '',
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
