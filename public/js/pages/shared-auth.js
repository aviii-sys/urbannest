import { qsa } from '../utils.js';

/** Show/hide password buttons next to password inputs. */
export function bindPasswordToggles(root) {
  qsa('[data-toggle-password]', root).forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = btn.parentElement.querySelector('input');
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      btn.querySelector('use').setAttribute('href', `/images/icons.svg#i-${show ? 'eye-off' : 'eye'}`);
    });
  });
}
