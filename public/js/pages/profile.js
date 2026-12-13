/** Profile view shared by all three dashboards: update name/phone and change password. */
import { api } from '../api.js';
import { html, render, qs, toast, setLoading, showFieldErrors, clearFieldErrors, formData, formatDate } from '../utils.js';
import { viewHead } from '../dashboard.js';

export function mountProfileView(view, user) {
  const roleName = { buyer: 'Buyer', seller: 'Seller', admin: 'Administrator' }[user.role];
  render(view, html`
    ${viewHead('Profile', `${roleName} account · Member since ${formatDate(user.createdAt, { month: 'long', year: 'numeric' })}`)}
    <div class="profile-grid">
      <section class="panel">
        <div class="panel__head"><h2>Personal details</h2></div>
        <form class="panel__body" data-profile-form novalidate>
          <div class="alert alert-error" data-form-alert hidden></div>
          <div class="field">
            <label class="label" for="p-name">Full name</label>
            <input class="input" id="p-name" name="name" value="${user.name}" required maxlength="60" autocomplete="name">
          </div>
          <div class="field">
            <label class="label" for="p-email">Email</label>
            <input class="input" id="p-email" value="${user.email}" readonly>
            <p class="field-hint">Email address cannot be changed.</p>
          </div>
          <div class="field">
            <label class="label" for="p-phone">Mobile number ${user.role === 'seller' ? '' : html`<span class="opt">(optional)</span>`}</label>
            <input class="input" id="p-phone" name="phone" type="tel" value="${user.phone || ''}" maxlength="14" inputmode="numeric" autocomplete="tel-national">
          </div>
          <div class="form-submit"><button type="submit" class="btn btn-primary">Save changes</button></div>
        </form>
      </section>
      <section class="panel">
        <div class="panel__head"><h2>Change password</h2></div>
        <form class="panel__body" data-password-form novalidate>
          <div class="alert alert-error" data-form-alert hidden></div>
          <div class="field">
            <label class="label" for="p-current">Current password</label>
            <input class="input" id="p-current" name="currentPassword" type="password" autocomplete="current-password" required>
          </div>
          <div class="field">
            <label class="label" for="p-new">New password</label>
            <input class="input" id="p-new" name="newPassword" type="password" autocomplete="new-password" required maxlength="72">
            <p class="field-hint">At least 8 characters, with a letter and a number.</p>
          </div>
          <div class="field">
            <label class="label" for="p-confirm">Confirm new password</label>
            <input class="input" id="p-confirm" name="confirm" type="password" autocomplete="new-password" required maxlength="72">
          </div>
          <div class="form-submit"><button type="submit" class="btn btn-secondary">Update password</button></div>
        </form>
      </section>
    </div>`);

  const profileForm = qs('[data-profile-form]', view);
  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFieldErrors(profileForm);
    const btn = qs('button[type=submit]', profileForm);
    setLoading(btn, true);
    try {
      const res = await api.patch('/api/users/me', formData(profileForm));
      Object.assign(user, res.data);
      document.querySelectorAll('.sidebar__user strong').forEach((el) => { el.textContent = user.name; });
      toast(res.message);
    } catch (err) {
      showFieldErrors(profileForm, err);
    } finally {
      setLoading(btn, false);
    }
  });

  const pwForm = qs('[data-password-form]', view);
  pwForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFieldErrors(pwForm);
    const data = formData(pwForm);
    if (data.newPassword !== data.confirm) {
      showFieldErrors(pwForm, { errors: [{ field: 'confirm', message: 'Passwords do not match.' }] });
      return;
    }
    const btn = qs('button[type=submit]', pwForm);
    setLoading(btn, true);
    try {
      const res = await api.patch('/api/users/me/password', { currentPassword: data.currentPassword, newPassword: data.newPassword });
      pwForm.reset();
      toast(res.message);
    } catch (err) {
      showFieldErrors(pwForm, err);
    } finally {
      setLoading(btn, false);
    }
  });
}
