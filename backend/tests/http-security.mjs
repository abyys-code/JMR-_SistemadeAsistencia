import assert from 'node:assert/strict';
const base = process.env.SIGAE_TEST_URL || 'http://127.0.0.1:8000/api';
async function request(path, options = {}) {
  const response = await fetch(base + path, options);
  const body = await response.json();
  return { response, body };
}
const health = await request('/health'); assert.equal(health.response.status, 200);
assert.equal(health.response.headers.get('access-control-allow-origin'), null);
for (const path of ['/auth/me', '/dashboard/administrador', '/dashboard/auxiliar', '/dashboard/docente']) {
  const result = await request(path); assert.equal(result.response.status, 401); assert.equal(result.body.success, false);
}
const noCsrf = await request('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'security-check', password: 'invalid' }) });
assert.equal(noCsrf.response.status, 419);
const token = await request('/auth/csrf');
assert.equal(token.body.data.csrfToken.length, 64);
const cookie = token.response.headers.get('set-cookie'); assert.match(cookie, /HttpOnly/i); assert.match(cookie, /SameSite=Lax/i);
const validation = await request('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie.split(';')[0], 'X-CSRF-Token': token.body.data.csrfToken }, body: JSON.stringify({ username: '', password: '' }) });
assert.equal(validation.response.status, 422);
const notFound = await request('/not-a-route'); assert.equal(notFound.response.status, 404);
console.log('PASS: salud, ausencia de CORS abierto, rutas protegidas 401, CSRF 419, cookie HttpOnly/SameSite, validación 422 y ruta 404. No se usó ni modificó MySQL.');
