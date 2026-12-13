/**
 * Session helpers for the frontend. These only improve the user experience
 * (redirects, showing the right buttons). Every permission is enforced
 * again on the server by the auth and authorize middleware.
 */
import { api } from './api.js';

let cached;

/** Returns the logged-in user, or null. */
export async function getCurrentUser({ refresh = false } = {}) {
  if (cached !== undefined && !refresh) return cached;
  try {
    const res = await api.get('/api/auth/session');
    cached = res.data.user;
  } catch {
    cached = null;
  }
  return cached;
}

export const dashboardPath = (role) => ({ buyer: '/buyer', seller: '/seller', admin: '/admin' }[role] || '/');

/** For dashboard pages: make sure a user with the given role is logged in. */
export async function requireRole(role) {
  const user = await getCurrentUser();
  if (!user) {
    location.replace(`/login?next=${encodeURIComponent(location.pathname + location.hash)}`);
    return new Promise(() => {}); // stop the page script while redirecting
  }
  if (user.role !== role) {
    location.replace(dashboardPath(user.role));
    return new Promise(() => {});
  }
  return user;
}

export async function logout() {
  try { await api.post('/api/auth/logout'); } catch { /* cookie is cleared server-side anyway */ }
  cached = null;
  location.href = '/';
}

/** Only allow same-site relative redirects after login (prevents open redirects). */
export function safeNext(next, fallback) {
  if (typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\')) return next;
  return fallback;
}
