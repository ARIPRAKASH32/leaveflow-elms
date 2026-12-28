/**
 * LeaveFlow — Employee Dashboard & Profile Logic
 */

document.addEventListener('DOMContentLoaded', () => {
  const isDashboard = document.getElementById('employeeDashboardPage');
  const isProfile = document.getElementById('employeeProfilePage');

  if (isDashboard) {
    const user = requireAuth('employee');
    if (!user) return;
    renderAppShell({ activePage: 'employee-dashboard', breadcrumb: 'Dashboard', role: 'employee' });
    const welcomeEl = document.getElementById('welcomeUser');
    if (welcomeEl) welcomeEl.textContent = `Welcome back, ${user.name || 'Employee'}`;
    loadEmployeeDashboard();
  }

  if (isProfile) {
    const user = requireAuth('employee');
    if (!user) return;
    renderAppShell({ activePage: 'profile', breadcrumb: 'Profile', role: user.role || 'employee' });
    loadEmployeeProfile();
  }
});

async function loadEmployeeDashboard() {
  try {
    const data = await ApiService.getDashboard();
    const stats = data.summary || data.stats || data;

    animateCountUp('totalLeavesCount', stats.total_leaves ?? stats.total ?? 0);
    animateCountUp('pendingLeavesCount', stats.pending_requests ?? stats.pending ?? 0);
    animateCountUp('approvedLeavesCount', stats.approved_leaves ?? stats.approved ?? 0);
    animateCountUp('rejectedLeavesCount', stats.rejected_leaves ?? stats.rejected ?? 0);

    const recentLeaves = data.recent_leaves || data.leaves || [];
    renderRecentLeavesTable(recentLeaves);
    renderUpcomingLeaves(recentLeaves);
    renderMiniCalendar();
  } catch (err) {
    showToast(err.message || 'Failed to load dashboard data.', 'error');
  }
}

function animateCountUp(elementId, target) {
  const el = document.getElementById(elementId);
  if (!el) return;
  const end = Number(target) || 0;
  if (end === 0) {
    el.textContent = '0';
    return;
  }
  const duration = 550;
  const startTime = performance.now();
  const step = (now) => {
    const progress = Math.min((now - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(eased * end);
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function renderMiniCalendar() {
  const container = document.getElementById('miniCalendarGrid');
  if (!container) return;

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const today = now.getDate();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const dayNames = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
    .map((d) => `<div class="cal-day-name">${d}</div>`)
    .join('');

  const blanks = Array.from({ length: firstDay }, () => '<div></div>').join('');
  const dates = Array.from({ length: daysInMonth }, (_, i) => {
    const day = i + 1;
    const isToday = day === today ? 'today' : '';
    return `<div class="cal-date ${isToday}">${day}</div>`;
  }).join('');

  container.innerHTML = dayNames + blanks + dates;
}

function renderRecentLeavesTable(leaves) {
  const tbody = document.getElementById('recentLeavesBody');
  if (!tbody) return;

  if (!leaves.length) {
    tbody.innerHTML = `<tr><td colspan="5">${renderEmptyState('No recent leave requests')}</td></tr>`;
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  tbody.innerHTML = leaves
    .slice(0, 5)
    .map(
      (leave) => `
      <tr>
        <td style="font-weight:600;">${escapeHtml(leave.leave_type || leave.type)}</td>
        <td>${formatDate(leave.start_date)}</td>
        <td>${formatDate(leave.end_date)}</td>
        <td style="max-width:220px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(leave.reason)}</td>
        <td>${getStatusBadge(leave.status)}</td>
      </tr>
    `
    )
    .join('');
}

function renderUpcomingLeaves(leaves) {
  const container = document.getElementById('upcomingLeavesList');
  if (!container) return;

  const upcoming = leaves.filter((l) => String(l.status).toLowerCase() !== 'rejected').slice(0, 3);
  if (!upcoming.length) {
    container.innerHTML = `<div style="padding:24px;text-align:center;color:var(--text-muted);font-size:0.875rem;">No upcoming leaves scheduled.</div>`;
    return;
  }

  container.innerHTML = upcoming
    .map(
      (l) => `
      <div class="upcoming-item">
        <div>
          <div style="font-weight:600;font-size:0.875rem;">${escapeHtml(l.leave_type || l.type)} Leave</div>
          <div style="font-size:0.78rem;color:var(--text-muted);">${formatDate(l.start_date)} – ${formatDate(l.end_date)}</div>
        </div>
        ${getStatusBadge(l.status)}
      </div>
    `
    )
    .join('');
}

async function loadEmployeeProfile() {
  try {
    const data = await ApiService.getProfile();
    const profile = data.profile || data.user || data;

    document.getElementById('profileName').textContent = profile.name || '-';
    document.getElementById('profileEmail').textContent = profile.email || '-';
    document.getElementById('profileDepartment').textContent = profile.department || '-';
    document.getElementById('profileDesignation').textContent = profile.designation || profile.role || '-';
    document.getElementById('profileEmployeeId').textContent = profile.employee_id || profile.id || '-';
    document.getElementById('profileJoinedDate').textContent = formatDate(profile.joined_date || profile.created_at);

    const avatarEl = document.getElementById('profileAvatar');
    if (avatarEl && profile.name) {
      avatarEl.textContent = profile.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);
    }
  } catch (err) {
    showToast(err.message || 'Failed to load profile.', 'error');
  }
}
