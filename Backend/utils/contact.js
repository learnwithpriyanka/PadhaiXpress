// Contact-form validation (pure, unit-tested). The route stores the
// cleaned value via the Supabase service-role client; nothing here
// trusts the browser beyond these checks.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+()\-.\s\d]{7,20}$/;

function clean(value, max) {
  if (typeof value !== 'string') return '';
  // Drop NUL/control chars (keep \n and \t for the message body).
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max + 1);
}

function validateContactMessage(body) {
  const b = body && typeof body === 'object' ? body : {};
  // Honeypot: a hidden field real users never fill. Bots that fill it
  // get a silent success from the route and nothing is stored.
  if (typeof b.website === 'string' && b.website.trim() !== '') return { spam: true };

  const value = {
    name: clean(b.name, 100),
    email: clean(b.email, 254).toLowerCase(),
    phone: clean(b.phone, 20) || null,
    subject: clean(b.subject, 150),
    message: clean(b.message, 5000),
  };
  if (value.name.length < 2 || value.name.length > 100)
    return { error: 'Please enter your name (2-100 characters).', field: 'name' };
  if (value.email.length > 254 || !EMAIL_RE.test(value.email))
    return { error: 'Please enter a valid email address.', field: 'email' };
  if (value.phone && !PHONE_RE.test(value.phone))
    return { error: 'Please enter a valid phone number, or leave it blank.', field: 'phone' };
  if (value.subject.length < 3 || value.subject.length > 150)
    return { error: 'Please enter a subject (3-150 characters).', field: 'subject' };
  if (value.message.length < 10 || value.message.length > 5000)
    return { error: 'Please write a message of at least 10 characters (max 5000).', field: 'message' };
  return { value };
}

module.exports = { validateContactMessage };
