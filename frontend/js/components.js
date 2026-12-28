/**
 * LeaveFlow — Shared UI Components (Sidebar, Navbar, Modals, Toasts, Empty States)
 */

function renderAppShell({ activePage, breadcrumb, role = 'employee' }) {
  const user = getCurrentUser() || { name: 'Alex Rivera', email: 'employee@leaveflow.com', role };
  const initials = (user.name || 'U')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const isAdmin = (user.role || role).toLowerCase() === 'admin';

  const employeeLinks = [
    { id: 'employee-dashboard', label: 'Dashboard', href: 'employee-dashboard.html', icon: 'layout-dashboard' },
    { id: 'apply-leave', label: 'Apply Leave', href: 'apply-leave.html', icon: 'calendar-plus' },
    { id: 'leave-history', label: 'Leave History', href: 'leave-history.html', icon: 'clock' },
    { id: 'leave-calendar', label: 'Leave Calendar', href: 'leave-calendar.html', icon: 'calendar-days' },
    { id: 'settings', label: 'Settings', href: 'settings.html', icon: 'settings' },
  ];

  const adminLinks = [
    { id: 'admin-dashboard', label: 'Dashboard', href: 'admin-dashboard.html', icon: 'layout-dashboard' },
    { id: 'leave-calendar', label: 'Leave Calendar', href: 'leave-calendar.html', icon: 'calendar-days' },
    { id: 'employees', label: 'Employees', href: 'employees.html', icon: 'users' },
    { id: 'leave-requests', label: 'Leave Requests', href: 'leave-requests.html', icon: 'check-square' },
    { id: 'reports', label: 'Reports', href: 'reports.html', icon: 'bar-chart-3' },
    { id: 'settings', label: 'Settings', href: 'settings.html', icon: 'settings' },
  ];

  const navLinks = isAdmin ? adminLinks : employeeLinks;

  const sidebarEl = document.getElementById('appSidebar');
  if (sidebarEl) {
    sidebarEl.innerHTML = `
      <div class="sidebar-header">
        <a href="${isAdmin ? 'admin-dashboard.html' : 'employee-dashboard.html'}" class="sidebar-brand">
          <div class="brand-icon"><i data-lucide="leaf" style="width:18px;height:18px;"></i></div>
          <div class="brand-text">
            <div style="line-height:1.1;">LeaveFlow</div>
            <div style="font-size:0.65rem;font-weight:500;color:#B7D5B5;letter-spacing:0.03em;">Work · Balance · Grow</div>
          </div>
        </a>
        <button id="collapseSidebarBtn" class="sidebar-collapse-btn" title="Toggle sidebar">
          <i data-lucide="panel-left-close" style="width:18px;height:18px;"></i>
        </button>
      </div>

      <nav class="sidebar-nav">
        <div class="nav-section-title">${isAdmin ? 'Administration' : 'Workspace'}</div>
        ${navLinks
          .map(
            (item) => `
          <a href="${item.href}" class="nav-item ${activePage === item.id ? 'active' : ''}">
            <i data-lucide="${item.icon}" style="width:18px;height:18px;flex-shrink:0;"></i>
            <span class="nav-label">${item.label}</span>
          </a>
        `
          )
          .join('')}
      </nav>

      <div class="sidebar-footer">
        <div class="sidebar-user">
          <div class="avatar-circle">${escapeHtml(initials)}</div>
          <div class="sidebar-user-info" style="min-width:0;flex:1;">
            <div style="font-size:0.85rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(user.name)}</div>
            <div style="font-size:0.72rem;color:#9CA3AF;text-transform:capitalize;">${escapeHtml(user.role || role)}</div>
          </div>
          <button id="logoutBtn" class="sidebar-collapse-btn" title="Sign out">
            <i data-lucide="log-out" style="width:16px;height:16px;"></i>
          </button>
        </div>
      </div>
    `;
  }

  const navbarEl = document.getElementById('appNavbar');
  if (navbarEl) {
    const formatDateTime = () =>
      new Date().toLocaleString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

    navbarEl.innerHTML = `
      <div class="navbar-left">
        <button id="mobileMenuBtn" class="icon-btn mobile-menu-btn" aria-label="Open menu">
          <i data-lucide="menu" style="width:18px;height:18px;"></i>
        </button>
        <div class="breadcrumb-nav">
          <span>LeaveFlow</span>
          <i data-lucide="chevron-right" style="width:14px;height:14px;"></i>
          <span class="current">${escapeHtml(breadcrumb)}</span>
        </div>
      </div>

      <div class="navbar-right">
        <div class="nav-search">
          <i data-lucide="search"></i>
          <input type="text" placeholder="Quick search..." aria-label="Quick search">
        </div>
        <div id="liveDateTime" class="date-pill">${formatDateTime()}</div>
        <button class="icon-btn" title="Notifications" onclick="showToast('All caught up! No new notifications.', 'success')">
          <i data-lucide="bell" style="width:17px;height:17px;"></i>
          <span class="notif-dot"></span>
        </button>
        <div class="dropdown">
          <button class="icon-btn" data-bs-toggle="dropdown" aria-expanded="false" style="width:auto;padding:0 10px;gap:8px;">
            <div class="avatar-circle" style="width:26px;height:26px;font-size:0.72rem;">${escapeHtml(initials)}</div>
            <i data-lucide="chevron-down" style="width:14px;height:14px;"></i>
          </button>
          <ul class="dropdown-menu dropdown-menu-end shadow-sm border-0 mt-2" style="border-radius:12px;">
            <li><a class="dropdown-item small py-2" href="profile.html">Profile & Settings</a></li>
            <li><hr class="dropdown-divider"></li>
            <li><a class="dropdown-item small py-2 text-danger" href="#" onclick="logout();return false;">Sign out</a></li>
          </ul>
        </div>
      </div>
    `;
  }

  // Wire up sidebar collapse & mobile drawer
  const collapseBtn = document.getElementById('collapseSidebarBtn');
  if (collapseBtn && sidebarEl) {
    collapseBtn.addEventListener('click', () => {
      sidebarEl.classList.toggle('collapsed');
    });
  }

  const mobileBtn = document.getElementById('mobileMenuBtn');
  const backdrop = document.getElementById('sidebarBackdrop');
  if (mobileBtn && sidebarEl && backdrop) {
    mobileBtn.addEventListener('click', () => {
      sidebarEl.classList.add('mobile-open');
      backdrop.classList.add('show');
    });
    backdrop.addEventListener('click', () => {
      sidebarEl.classList.remove('mobile-open');
      backdrop.classList.remove('show');
    });
  }

  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', logout);
  }

  const liveClockEl = document.getElementById('liveDateTime');
  if (liveClockEl) {
    setInterval(() => {
      liveClockEl.textContent = new Date().toLocaleString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    }, 1000);
  }

  if (window.lucide) {
    window.lucide.createIcons();
  }
}

/**
 * Confirmation Modal Helper
 */
function showConfirmModal({ title, message, confirmText = 'Confirm', confirmClass = 'btn-saas-danger', onConfirm }) {
  let modalEl = document.getElementById('saasConfirmModal');
  if (!modalEl) {
    modalEl = document.createElement('div');
    modalEl.id = 'saasConfirmModal';
    modalEl.className = 'saas-modal-backdrop d-none';
    document.body.appendChild(modalEl);
  }

  modalEl.innerHTML = `
    <div class="saas-modal">
      <div class="saas-modal-header">
        <h3 style="font-size:1rem;font-weight:600;">${escapeHtml(title)}</h3>
        <button type="button" class="icon-btn" id="closeConfirmModal" style="width:30px;height:30px;">
          <i data-lucide="x" style="width:16px;height:16px;"></i>
        </button>
      </div>
      <div class="saas-modal-body">
        <p style="margin:0;font-size:0.9rem;color:var(--text-secondary);">${escapeHtml(message)}</p>
      </div>
      <div class="saas-modal-footer">
        <button type="button" class="btn-saas btn-saas-secondary" id="cancelConfirmModal">Cancel</button>
        <button type="button" class="btn-saas ${confirmClass}" id="acceptConfirmModal">${escapeHtml(confirmText)}</button>
      </div>
    </div>
  `;

  modalEl.classList.remove('d-none');
  if (window.lucide) window.lucide.createIcons();

  const close = () => modalEl.classList.add('d-none');
  document.getElementById('closeConfirmModal').onclick = close;
  document.getElementById('cancelConfirmModal').onclick = close;
  document.getElementById('acceptConfirmModal').onclick = async () => {
    close();
    if (onConfirm) await onConfirm();
  };
}

function renderEmptyState(message = 'No records found') {
  return `
    <div style="text-align:center;padding:40px 20px;">
      <div style="width:48px;height:48px;border-radius:12px;background:var(--bg-app);color:var(--text-muted);display:inline-flex;align-items:center;justify-content:center;margin-bottom:12px;">
        <i data-lucide="inbox" style="width:24px;height:24px;"></i>
      </div>
      <div style="font-weight:600;font-size:0.95rem;color:var(--text-main);">${escapeHtml(message)}</div>
      <div style="font-size:0.825rem;color:var(--text-muted);margin-top:4px;">Try adjusting your search or filter criteria.</div>
    </div>
  `;
}
