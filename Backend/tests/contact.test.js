const { test } = require('node:test');
const assert = require('node:assert');
const { validateContactMessage } = require('../utils/contact');

const valid = {
  name: 'Rahul Sharma', email: 'Rahul@Student.com', phone: '+91 98765 43210',
  subject: 'Order inquiry', message: 'My workbook order has not arrived yet.',
};

test('valid message is cleaned (trim, lowercase email)', () => {
  const r = validateContactMessage({ ...valid, name: '  Rahul Sharma  ' });
  assert.equal(r.error, undefined);
  assert.equal(r.value.name, 'Rahul Sharma');
  assert.equal(r.value.email, 'rahul@student.com');
  assert.equal(r.value.phone, '+91 98765 43210');
});

test('phone is optional and becomes null', () => {
  const r = validateContactMessage({ ...valid, phone: '  ' });
  assert.equal(r.value.phone, null);
});

test('honeypot filled = spam, no value', () => {
  const r = validateContactMessage({ ...valid, website: 'http://spam.example' });
  assert.equal(r.spam, true);
  assert.equal(r.value, undefined);
});

test('rejects bad email, short name/subject/message, bad phone', () => {
  assert.equal(validateContactMessage({ ...valid, email: 'not-an-email' }).field, 'email');
  assert.equal(validateContactMessage({ ...valid, name: 'R' }).field, 'name');
  assert.equal(validateContactMessage({ ...valid, subject: 'Hi' }).field, 'subject');
  assert.equal(validateContactMessage({ ...valid, message: 'short' }).field, 'message');
  assert.equal(validateContactMessage({ ...valid, phone: 'call-me!' }).field, 'phone');
});

test('rejects over-long fields and non-string / missing body', () => {
  assert.equal(validateContactMessage({ ...valid, message: 'x'.repeat(5001) }).field, 'message');
  assert.equal(validateContactMessage({ ...valid, name: 42 }).field, 'name');
  assert.ok(validateContactMessage(null).error);
  assert.ok(validateContactMessage(undefined).error);
});
