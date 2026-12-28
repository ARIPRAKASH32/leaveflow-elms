/**
 * Authentication & Shared Layout Logic
 */

function getCurrentUser() {
  try {
    const raw = localStorage.getItem('elms_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function logout() {
  localStorage.removeItem('elms_token');
  localStorage.removeItem('elms_user');
  window.location.href = 'index.html';
}

function requireAuth(expectedRole = null) {
  const token = localStorage.getItem('elms_token');
  const user = getCurrentUser();

  if (!token || !user) {
    window.location.href = 'index.html';
    return null;
  }

  if (expectedRole && user.role && user.role.toLowerCase() !== expectedRole.toLowerCase()) {
    const target =
      user.role.toLowerCase() === 'admin' ? 'admin-dashboard.html' : 'employee-dashboard.html';
    window.location.href = target;
    return null;
  }

  return user;
}

function initLayout() {
  const user = getCurrentUser();
  const userNameEl = document.getElementById('navUserName');
  const userRoleEl = document.getElementById('navUserRole');

  if (userNameEl && user) {
    userNameEl.textContent = user.name || user.email || 'User';
  }
  if (userRoleEl && user) {
    const role = user.role || 'Employee';
    userRoleEl.textContent = role.charAt(0).toUpperCase() + role.slice(1);
  }

  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      logout();
    });
  }

  // Mobile sidebar toggle
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  const toggleBtn = document.getElementById('sidebarToggle');

  if (toggleBtn && sidebar && backdrop) {
    toggleBtn.addEventListener('click', () => {
      sidebar.classList.toggle('show');
      backdrop.classList.toggle('show');
    });

    backdrop.addEventListener('click', () => {
      sidebar.classList.remove('show');
      backdrop.classList.remove('show');
    });
  }
}

// Login Page Initialization
document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('loginForm');
  if (!loginForm) return;

  // Redirect if already logged in
  const token = localStorage.getItem('elms_token');
  const existingUser = getCurrentUser();
  if (token && existingUser) {
    const role = (existingUser.role || '').toLowerCase();
    window.location.href = role === 'admin' ? 'admin-dashboard.html' : 'employee-dashboard.html';
    return;
  }

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginForm.classList.add('was-validated');

    if (!loginForm.checkValidity()) {
      return;
    }

    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const submitBtn = document.getElementById('loginSubmitBtn');
    const errorAlert = document.getElementById('loginError');

    if (errorAlert) errorAlert.classList.add('d-none');

    try {
      submitBtn.disabled = true;
      submitBtn.innerHTML =
        '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Signing in...';

      const data = await ApiService.login({ email, password });

      const tokenValue = data.token || data.access_token || 'session-active';
      const userObj = data.user || {
        name: data.name || email.split('@')[0],
        email: data.email || email,
        role: data.role || 'employee',
      };

      localStorage.setItem('elms_token', tokenValue);
      localStorage.setItem('elms_user', JSON.stringify(userObj));

      showToast('Login successful! Redirecting...', 'success');

      const role = (userObj.role || 'employee').toLowerCase();
      setTimeout(() => {
        window.location.href = role === 'admin' ? 'admin-dashboard.html' : 'employee-dashboard.html';
      }, 400);
    } catch (err) {
      if (errorAlert) {
        errorAlert.textContent = err.message || 'Invalid email or password.';
        errorAlert.classList.remove('d-none');
      } else {
        showToast(err.message || 'Login failed.', 'error');
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = 'Sign In';
    }
  });
});
