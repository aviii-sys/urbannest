import { api } from '../api.js';
import { qs, setLoading, showFieldErrors, clearFieldErrors, formData } from '../utils.js';
import { getCurrentUser, dashboardPath } from '../auth.js';
import { bindPasswordToggles } from './shared-auth.js';

(async function init() {
  const user = await getCurrentUser();
  if (user) { location.replace(dashboardPath(user.role)); return; }

  const form = qs('#register-form');
  bindPasswordToggles(form);

  const syncRole = () => {
    const seller = form.role.value === 'seller';
    qs('[data-phone-opt]', form).hidden = seller;
    qs('[data-phone-hint]', form).hidden = !seller;
  };
  if (new URLSearchParams(location.search).get('role') === 'seller') qs('#role-seller').checked = true;
  syncRole();
  form.addEventListener('change', (e) => { if (e.target.name === 'role') syncRole(); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFieldErrors(form);
    const data = formData(form);
    if (data.password !== data.confirmPassword) {
      showFieldErrors(form, { errors: [{ field: 'confirmPassword', message: 'Passwords do not match.' }] });
      return;
    }
    delete data.confirmPassword;
    const btn = qs('button[type=submit]', form);
    setLoading(btn, true);
    try {
      const res = await api.post('/api/auth/register', data);
      location.href = res.data.redirect;
    } catch (err) {
      showFieldErrors(form, err);
      setLoading(btn, false);
    }
  });
})();
