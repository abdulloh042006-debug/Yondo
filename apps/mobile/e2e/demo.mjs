import { demoOrigin } from './browser.mjs';

export async function api(base, path, body, token, method = 'POST') {
  demoOrigin(base);
  const r = await fetch(`${base}/api/v1${path}`, {
    method, redirect: 'error',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw new Error(`Local API status ${r.status}`);
  return r.status === 204 ? null : r.json();
}
/** A fresh code sign-in (with consent), as the app does it. `register` also sets a username + password. */
export async function codeSession(base, phone, register, accept = true) {
  const otp = await api(base, '/auth/otp/request', { phone_number: phone });
  const pair = await api(base, '/auth/otp/verify', { phone_number: phone, code: otp.development_otp });
  if (accept) for (const [document, version] of Object.entries({ terms: '2026-11-19-draft', privacy: '2026-11-19-draft' })) await api(base, '/account/consents', { document, version }, pair.access_token);
  if (register) await api(base, '/auth/registration', { date_of_birth: '1995-05-15', ...register }, pair.access_token);
  return pair;
}
