import { api } from '../api.js';
import { qs, setLoading, showFieldErrors, clearFieldErrors, formData } from '../utils.js';
import { getCurrentUser, dashboardPath, safeNext } from '../auth.js';
import { bindPasswordToggles } from './shared-auth.js';

const next = new URLSearchParams(location.search).get('next');

(async function init() {
  const user = await getCurrentUser();
  if (user) { location.replace(safeNext(next, dashboardPath(user.role))); return; }

  const form = qs('#login-form');
  bindPasswordToggles(form);

  // Demo shortcuts only appear when running locally.
  if (['localhost', '127.0.0.1'].includes(location.hostname)) {
    const box = qs('#demo-box');
    box.hidden = false;
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-demo]');
      if (!b) return;
      const [email, password] = b.dataset.demo.split('|');
      form.email.value = email;
      form.password.value = password;
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFieldErrors(form);
    const btn = qs('button[type=submit]', form);
    setLoading(btn, true);
    try {
      const res = await api.post('/api/auth/login', formData(form));
      location.href = safeNext(next, res.data.redirect);
    } catch (err) {
      showFieldErrors(form, err.errors ? err : { message: err.message });
      setLoading(btn, false);
    }
  });
})();
