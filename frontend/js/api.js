/**
 * API Service for Employee Leave Management System
 * Handles all Fetch API requests to the Flask backend.
 */

const API_BASE_URL = window.API_BASE_URL || 'http://127.0.0.1:5001';

/**
 * Retrieve CSRF token from cookie.
 */
function getCsrfToken() {
  const match = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}

/**
 * Core Fetch wrapper with JSON handling, credentials, CSRF header, and error parsing.
 * @param {string} endpoint - API path starting with /api/...
 * @param {object} options - Fetch options
 * @returns {Promise<any>}
 */
async function apiRequest(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  const method = (options.method || 'GET').toUpperCase();
  const csrfToken = getCsrfToken();

  const headers = {
    'Content-Type': 'application/json',
    ...(['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && csrfToken
      ? { 'X-CSRF-Token': csrfToken }
      : {}),
    ...(options.headers || {}),
  };

  const config = {
    ...options,
    credentials: 'include',
    headers,
  };

  try {
    const response = await fetch(url, config);

    let data = null;
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      data = await response.json();
    } else {
      data = await response.text();
    }

    if (!response.ok) {
      const message =
        (data && data.message) ||
        (data && data.error) ||
        `Request failed with status ${response.status}`;
      const error = new Error(message);
      error.status = response.status;
      error.data = data;
      throw error;
    }

    return data;
  } catch (err) {
    // Temporary mock fallback when Flask backend is not running
    if (err instanceof TypeError || err.message === 'Failed to fetch') {
      return handleMockApiFallback(endpoint, options);
    }
    throw err;
  }
}

/**
 * Temporary mock data fallback until Flask backend integration is ready.
 */
function handleMockApiFallback(endpoint, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(options.body) : {};

  if (endpoint === '/api/login' && method === 'POST') {
    const email = (body.email || '').toLowerCase();
    const password = body.password || '';
    if (email === 'admin@leaveflow.com' && password === 'demo123') {
      return {
        token: 'demo-admin-token',
        user: { name: 'Sarah Jenkins', email: 'admin@leaveflow.com', role: 'admin' },
      };
    }
    if (email === 'employee@leaveflow.com' && password === 'demo123') {
      return {
        token: 'demo-employee-token',
        user: { name: 'Alex Rivera', email: 'employee@leaveflow.com', role: 'employee' },
      };
    }
    const demoEmps = JSON.parse(localStorage.getItem('elms_demo_employees') || '[]');
    const matchedEmp = demoEmps.find((e) => (e.email || '').toLowerCase() === email);
    if (matchedEmp && password === (matchedEmp.password || 'demo123')) {
      return {
        token: 'demo-employee-token',
        user: { name: matchedEmp.name, email: matchedEmp.email, role: 'employee' },
      };
    }
    throw new Error('Invalid demo credentials. Use employee@leaveflow.com or admin@leaveflow.com with password: demo123');
  }

  const defaultLeaves = [];

  const defaultEmployees = [];

  const getDemoLeaves = () => JSON.parse(localStorage.getItem('elms_demo_leaves') || 'null') || defaultLeaves;
  const saveDemoLeaves = (list) => localStorage.setItem('elms_demo_leaves', JSON.stringify(list));
  const getDemoEmployees = () => JSON.parse(localStorage.getItem('elms_demo_employees') || 'null') || defaultEmployees;
  const saveDemoEmployees = (list) => localStorage.setItem('elms_demo_employees', JSON.stringify(list));

  const currentUser = JSON.parse(localStorage.getItem('elms_user') || '{}');
  const currentUserName = currentUser.name || 'Alex Rivera';
  const mockLeaves = getDemoLeaves();

  if (endpoint === '/api/dashboard') {
    const myLeaves = mockLeaves.filter((l) => (l.employee_name || '').toLowerCase() === currentUserName.toLowerCase());
    return {
      total_leaves: 12,
      pending_requests: myLeaves.filter((l) => l.status === 'pending').length,
      approved_leaves: myLeaves.filter((l) => l.status === 'approved').length,
      rejected_leaves: myLeaves.filter((l) => l.status === 'rejected').length,
      recent_leaves: myLeaves,
    };
  }

  if (endpoint === '/api/leaves' && method === 'GET') {
    return mockLeaves.filter((l) => (l.employee_name || '').toLowerCase() === currentUserName.toLowerCase());
  }

  if (endpoint === '/api/leaves' && method === 'POST') {
    const newLeave = { id: Date.now(), employee_name: currentUserName, ...body, status: 'pending' };
    saveDemoLeaves([newLeave, ...mockLeaves]);
    return { message: 'Leave request submitted (demo mode)', ...newLeave };
  }

  if (endpoint.includes('/cancel') && method === 'PUT') {
    const id = endpoint.split('/')[3];
    saveDemoLeaves(mockLeaves.map((l) => (String(l.id) === String(id) ? { ...l, status: 'cancelled' } : l)));
    return { message: 'Leave request cancelled (demo mode)' };
  }

  if (endpoint === '/api/profile') {
    return {
      employee_id: 'EMP-1042',
      name: 'Alex Rivera',
      email: 'employee@leaveflow.com',
      department: 'Engineering',
      designation: 'Software Developer',
      joined_date: '2024-03-15',
    };
  }

  if (endpoint.startsWith('/api/admin/leaves') && method === 'GET') {
    return mockLeaves;
  }

  if (endpoint.includes('/status') && method === 'PUT') {
    const id = endpoint.split('/')[4];
    saveDemoLeaves(mockLeaves.map((l) => (String(l.id) === String(id) ? { ...l, status: body.status } : l)));
    return { message: `Leave status updated to ${body.status} (demo mode)` };
  }

  if (endpoint === '/api/admin/employees' && method === 'GET') {
    return getDemoEmployees();
  }

  if (endpoint === '/api/admin/employees' && method === 'POST') {
    const emps = getDemoEmployees();
    const newEmp = { id: Date.now(), leave_balance: 15, ...body };
    saveDemoEmployees([...emps, newEmp]);
    return { message: 'Employee added (demo mode)', employee: newEmp };
  }

  return {};
}

/**
 * API endpoints object
 */
const ApiService = {
  // Authentication
  login(credentials) {
    return apiRequest('/api/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
  },

  // Employee Dashboard
  getDashboard() {
    return apiRequest('/api/dashboard', {
      method: 'GET',
    });
  },

  // Employee Leaves
  applyLeave(leaveData) {
    return apiRequest('/api/leaves', {
      method: 'POST',
      body: JSON.stringify(leaveData),
    });
  },

  getLeaves() {
    return apiRequest('/api/leaves', {
      method: 'GET',
    });
  },

  cancelLeave(leaveId) {
    return apiRequest(`/api/leaves/${encodeURIComponent(leaveId)}/cancel`, {
      method: 'PUT',
    });
  },

  // Employee Profile
  getProfile() {
    return apiRequest('/api/profile', {
      method: 'GET',
    });
  },

  // Admin Endpoints
  getAdminLeaves(params = {}) {
    const query = new URLSearchParams(params).toString();
    const path = query ? `/api/admin/leaves?${query}` : '/api/admin/leaves';
    return apiRequest(path, {
      method: 'GET',
    });
  },

  updateLeaveStatus(leaveId, status) {
    return apiRequest(`/api/admin/leaves/${encodeURIComponent(leaveId)}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
  },

  getAdminEmployees() {
    return apiRequest('/api/admin/employees', {
      method: 'GET',
    });
  },

  addEmployee(employeeData) {
    return apiRequest('/api/admin/employees', {
      method: 'POST',
      body: JSON.stringify(employeeData),
    });
  },
};

/**
 * UI Notification & Loading Helpers
 */
function showLoading(show = true) {
  const overlay = document.getElementById('loadingOverlay');
  if (!overlay) return;
  if (show) {
    overlay.classList.remove('d-none');
  } else {
    overlay.classList.add('d-none');
  }
}

function showToast(message, type = 'success') {
  let container = document.getElementById('toastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toastContainer';
    container.className = 'toast-stack';
    document.body.appendChild(container);
  }

  const typeClass =
    type === 'error' || type === 'danger'
      ? 'toast-error'
      : type === 'warning'
      ? 'toast-warning'
      : 'toast-success';

  const toastEl = document.createElement('div');
  toastEl.className = `saas-toast ${typeClass}`;
  toastEl.innerHTML = `<span>${escapeHtml(message)}</span>`;

  container.appendChild(toastEl);
  setTimeout(() => {
    toastEl.style.opacity = '0';
    toastEl.style.transition = 'opacity 0.2s ease';
    setTimeout(() => toastEl.remove(), 200);
  }, 3500);
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatDate(dateStr) {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getStatusBadge(status) {
  const normalized = String(status || '').toLowerCase();
  let cls = 'status-cancelled';
  if (normalized === 'pending') cls = 'status-pending';
  else if (normalized === 'approved') cls = 'status-approved';
  else if (normalized === 'rejected') cls = 'status-rejected';
  const label = normalized ? normalized.charAt(0).toUpperCase() + normalized.slice(1) : 'Unknown';
  return `<span class="status-badge ${cls}">${escapeHtml(label)}</span>`;
}
