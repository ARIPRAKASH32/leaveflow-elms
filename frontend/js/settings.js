/**
 * LeaveFlow — Settings Page Logic
 */

document.addEventListener('DOMContentLoaded', () => {
  const page = document.getElementById('settingsPage');
  if (!page) return;

  const user = requireAuth();
  if (!user) return;
  renderAppShell({ activePage: 'settings', breadcrumb: 'Settings', role: user.role || 'employee' });

  const nameInput = document.getElementById('settingName');
  const emailInput = document.getElementById('settingEmail');
  if (nameInput) nameInput.value = user.name || '';
  if (emailInput) emailInput.value = user.email || '';

  const form = document.getElementById('settingsForm');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      showToast('Settings saved successfully!', 'success');
    });
  }
});
