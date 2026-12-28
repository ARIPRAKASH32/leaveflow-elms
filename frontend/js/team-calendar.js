/**
 * LeaveFlow — Team Leave Calendar (Horizontal Workforce Timeline)
 */

let calendarEmployees = [];
let calendarLeaves = [];
let viewStartDate = new Date(2026, 11, 21); // Dec 21, 2026
let viewDaysCount = 14; // Default 2-Week view

document.addEventListener('DOMContentLoaded', () => {
  const page = document.getElementById('teamCalendarPage');
  if (!page) return;

  const user = requireAuth();
  if (!user) return;
  renderAppShell({ activePage: 'leave-calendar', breadcrumb: 'Leave Calendar', role: user.role || 'employee' });

  loadTeamCalendarData();
  initCalendarControls();
});

async function loadTeamCalendarData() {
  try {
    const [empRes, leaveRes] = await Promise.all([
      ApiService.getAdminEmployees(),
      ApiService.getAdminLeaves(),
    ]);
    calendarEmployees = Array.isArray(empRes) ? empRes : empRes.employees || [];
    calendarLeaves = Array.isArray(leaveRes) ? leaveRes : leaveRes.leaves || [];

    populateCalendarFilters();
    renderTeamCalendar();
  } catch (err) {
    showToast(err.message || 'Failed to load team calendar.', 'error');
  }
}

function populateCalendarFilters() {
  const deptSelect = document.getElementById('calDeptFilter');
  if (!deptSelect) return;
  const depts = [...new Set(calendarEmployees.map((e) => e.department).filter(Boolean))];
  deptSelect.innerHTML =
    '<option value="">All Departments</option>' +
    depts.map((d) => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('');
}

function initCalendarControls() {
  document.getElementById('calPrevBtn')?.addEventListener('click', () => {
    viewStartDate.setDate(viewStartDate.getDate() - viewDaysCount);
    renderTeamCalendar();
  });

  document.getElementById('calNextBtn')?.addEventListener('click', () => {
    viewStartDate.setDate(viewStartDate.getDate() + viewDaysCount);
    renderTeamCalendar();
  });

  document.getElementById('calTodayBtn')?.addEventListener('click', () => {
    viewStartDate = new Date(2026, 11, 21);
    renderTeamCalendar();
  });

  document.getElementById('calViewRange')?.addEventListener('change', (e) => {
    viewDaysCount = Number(e.target.value) || 14;
    renderTeamCalendar();
  });

  document.getElementById('calSearchInput')?.addEventListener('input', renderTeamCalendar);
  document.getElementById('calDeptFilter')?.addEventListener('change', renderTeamCalendar);
  document.getElementById('calTypeFilter')?.addEventListener('change', renderTeamCalendar);

  document.getElementById('calClearFilters')?.addEventListener('click', () => {
    document.getElementById('calSearchInput').value = '';
    document.getElementById('calDeptFilter').value = '';
    document.getElementById('calTypeFilter').value = '';
    renderTeamCalendar();
  });

  document.getElementById('closeDrawerBtn')?.addEventListener('click', closeEventDrawer);
  document.getElementById('drawerBackdrop')?.addEventListener('click', closeEventDrawer);
}

function getLeaveColorStyle(type) {
  const t = String(type || '').toLowerCase();
  if (t.includes('paid') || t.includes('earned')) {
    return { bg: '#DDF1E3', color: '#14532D', border: '#BBE4C7' };
  }
  if (t.includes('sick')) {
    return { bg: '#F9DDD6', color: '#7F1D1D', border: '#F3C0B4' };
  }
  if (t.includes('casual')) {
    return { bg: '#EADCF8', color: '#4C1D95', border: '#D7BDF2' };
  }
  return { bg: '#DCEBFC', color: '#1E3A8A', border: '#BBD7FA' };
}

function renderTeamCalendar() {
  const grid = document.getElementById('teamCalendarGrid');
  const rangeLabel = document.getElementById('calRangeLabel');
  if (!grid) return;

  const dates = Array.from({ length: viewDaysCount }, (_, i) => {
    const d = new Date(viewStartDate);
    d.setDate(d.getDate() + i);
    return d;
  });

  if (rangeLabel) {
    const startStr = dates[0].toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const endStr = dates[dates.length - 1].toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    rangeLabel.textContent = `${startStr} – ${endStr}`;
  }

  const search = (document.getElementById('calSearchInput')?.value || '').trim().toLowerCase();
  const dept = (document.getElementById('calDeptFilter')?.value || '').toLowerCase();
  const typeFilter = (document.getElementById('calTypeFilter')?.value || '').toLowerCase();

  const filteredEmployees = calendarEmployees.filter((emp) => {
    const matchSearch = !search || String(emp.name || '').toLowerCase().includes(search);
    const matchDept = !dept || String(emp.department || '').toLowerCase() === dept;
    return matchSearch && matchDept;
  });

  const colTemplate = `240px repeat(${viewDaysCount}, minmax(68px, 1fr))`;

  // Header Row
  let html = `<div class="tc-row tc-header" style="grid-template-columns:${colTemplate};">
    <div class="tc-sticky-col tc-header-cell">Employee</div>
    ${dates
      .map((d) => {
        const isWeekend = d.getDay() === 0 || d.getDay() === 6;
        const isToday = d.toDateString() === new Date(2026, 11, 28).toDateString();
        return `<div class="tc-date-cell ${isWeekend ? 'tc-weekend' : ''} ${isToday ? 'tc-today' : ''}">
          <div class="tc-day-name">${d.toLocaleDateString('en-US', { weekday: 'short' })}</div>
          <div class="tc-day-num">${d.getDate()}</div>
        </div>`;
      })
      .join('')}
  </div>`;

  // Employee Rows
  if (!filteredEmployees.length) {
    html += `<div style="padding:32px;text-align:center;color:var(--text-muted);">No employees match your filters.</div>`;
    grid.innerHTML = html;
    return;
  }

  filteredEmployees.forEach((emp) => {
    const initials = (emp.name || 'E')
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);

    const empLeaves = calendarLeaves.filter((l) => {
      const sameEmp = String(l.employee_name || l.employee || '').toLowerCase() === String(emp.name || '').toLowerCase();
      const matchType = !typeFilter || String(l.leave_type || l.type || '').toLowerCase().includes(typeFilter);
      return sameEmp && matchType;
    });

    html += `<div class="tc-row" style="grid-template-columns:${colTemplate};">
      <div class="tc-sticky-col tc-emp-cell">
        <div class="avatar-circle" style="width:32px;height:32px;font-size:0.75rem;">${escapeHtml(initials)}</div>
        <div style="min-width:0;">
          <div style="font-weight:600;font-size:0.84rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(emp.name)}</div>
          <div style="font-size:0.72rem;color:var(--text-muted);">${escapeHtml(emp.department || 'Team')}</div>
        </div>
      </div>
      ${dates
        .map((d) => {
          const iso = d.toISOString().split('T')[0];
          const isWeekend = d.getDay() === 0 || d.getDay() === 6;
          const matchingLeave = empLeaves.find((l) => iso >= l.start_date && iso <= l.end_date);

          if (matchingLeave) {
            const style = getLeaveColorStyle(matchingLeave.leave_type || matchingLeave.type);
            return `<div class="tc-cell ${isWeekend ? 'tc-weekend' : ''}">
              <button type="button" class="tc-event-pill" onclick="openEventDrawer(${matchingLeave.id})"
                style="background:${style.bg};color:${style.color};border:1px solid ${style.border};"
                title="${escapeHtml(matchingLeave.leave_type || matchingLeave.type)} (${escapeHtml(matchingLeave.status)})">
                ${escapeHtml(matchingLeave.leave_type || matchingLeave.type)}
              </button>
            </div>`;
          }
          return `<div class="tc-cell ${isWeekend ? 'tc-weekend' : ''}"></div>`;
        })
        .join('')}
    </div>`;
  });

  grid.innerHTML = html;
}

function openEventDrawer(leaveId) {
  const leave = calendarLeaves.find((l) => String(l.id) === String(leaveId));
  if (!leave) return;

  const user = getCurrentUser() || {};
  const isAdminOrManager = ['admin', 'manager'].includes(String(user.role || '').toLowerCase());
  const isPending = String(leave.status || '').toLowerCase() === 'pending';

  const body = document.getElementById('eventDrawerBody');
  body.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;">
      <div>
        <div style="font-weight:700;font-size:1.05rem;">${escapeHtml(leave.employee_name || leave.employee || 'Employee')}</div>
        <div style="font-size:0.8rem;color:var(--text-muted);">${escapeHtml(leave.leave_type || leave.type)} Leave</div>
      </div>
      ${getStatusBadge(leave.status)}
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:18px;">
      <div style="padding:12px;background:var(--bg-app);border-radius:10px;">
        <div style="font-size:0.72rem;color:var(--text-muted);">Start Date</div>
        <div style="font-weight:600;font-size:0.875rem;">${formatDate(leave.start_date)}</div>
      </div>
      <div style="padding:12px;background:var(--bg-app);border-radius:10px;">
        <div style="font-size:0.72rem;color:var(--text-muted);">End Date</div>
        <div style="font-weight:600;font-size:0.875rem;">${formatDate(leave.end_date)}</div>
      </div>
    </div>

    <div style="margin-bottom:20px;">
      <div style="font-size:0.78rem;font-weight:600;color:var(--text-muted);margin-bottom:4px;">Reason</div>
      <div style="padding:12px;background:var(--bg-app);border-radius:10px;font-size:0.875rem;">${escapeHtml(leave.reason)}</div>
    </div>

    ${
      isAdminOrManager && isPending
        ? `
      <div style="padding-top:16px;border-top:1px solid var(--border-color);display:flex;gap:10px;">
        <button class="btn-saas btn-saas-success" style="flex:1;" onclick="drawerUpdateStatus('${escapeHtml(leave.id)}', 'approved')">Approve</button>
        <button class="btn-saas btn-saas-danger" style="flex:1;" onclick="drawerUpdateStatus('${escapeHtml(leave.id)}', 'rejected')">Reject</button>
      </div>
    `
        : ''
    }
  `;

  document.getElementById('drawerBackdrop').classList.remove('d-none');
  document.getElementById('eventDrawer').classList.add('open');
}

function closeEventDrawer() {
  document.getElementById('drawerBackdrop').classList.add('d-none');
  document.getElementById('eventDrawer').classList.remove('open');
}

async function drawerUpdateStatus(leaveId, status) {
  try {
    await ApiService.updateLeaveStatus(leaveId, status);
    showToast(`Leave request ${status}.`, 'success');
    closeEventDrawer();
    await loadTeamCalendarData();
  } catch (err) {
    showToast(err.message || 'Failed to update leave status.', 'error');
  }
}
