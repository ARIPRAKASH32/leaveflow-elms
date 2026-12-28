/**
 * LeaveFlow — Admin Dashboard, Manage Leaves & Manage Employees Logic
 */

let adminLeaves = [];
let adminEmployees = [];

document.addEventListener('DOMContentLoaded', () => {
  const adminDash = document.getElementById('adminDashboardPage');
  const manageLeaves = document.getElementById('manageLeavesPage');
  const manageEmployees = document.getElementById('manageEmployeesPage');

  if (adminDash) {
    const user = requireAuth('admin');
    if (!user) return;
    renderAppShell({ activePage: 'admin-dashboard', breadcrumb: 'Admin Dashboard', role: 'admin' });
    loadAdminDashboard();
  }

  if (manageLeaves) {
    const user = requireAuth('admin');
    if (!user) return;
    renderAppShell({ activePage: 'manage-leaves', breadcrumb: 'Leave Requests', role: 'admin' });
    loadAdminLeaves();
    initAdminLeaveFilters();
  }

  if (manageEmployees) {
    const user = requireAuth('admin');
    if (!user) return;
    renderAppShell({ activePage: 'manage-employees', breadcrumb: 'Employees', role: 'admin' });
    loadAdminEmployees();
    initEmployeeSearch();
  }
});

async function loadAdminDashboard() {
  try {
    const [leavesRes, employeesRes] = await Promise.all([
      ApiService.getAdminLeaves(),
      ApiService.getAdminEmployees(),
    ]);

    const leaves = Array.isArray(leavesRes) ? leavesRes : leavesRes.leaves || [];
    const employees = Array.isArray(employeesRes) ? employeesRes : employeesRes.employees || [];

    document.getElementById('adminTotalEmployees').textContent = employees.length;
    document.getElementById('adminPendingLeaves').textContent = leaves.filter((l) => String(l.status).toLowerCase() === 'pending').length;
    document.getElementById('adminApprovedLeaves').textContent = leaves.filter((l) => String(l.status).toLowerCase() === 'approved').length;
    document.getElementById('adminRejectedLeaves').textContent = leaves.filter((l) => String(l.status).toLowerCase() === 'rejected').length;

    renderAdminRecentLeaves(leaves.slice(0, 6));
    renderAdminMonthlyChart();
  } catch (err) {
    showToast(err.message || 'Failed to load admin dashboard.', 'error');
  }
}

function renderAdminMonthlyChart() {
  const ctx = document.getElementById('adminMonthlyChart');
  if (!ctx || !window.Chart) return;
  new Chart(ctx, {
    type: 'bar',
    data: {
      labels: ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      datasets: [{
        label: 'Leave Requests',
        data: [8, 12, 6, 15, 10, 18],
        backgroundColor: '#087A45',
        borderRadius: 6,
      }],
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true, grid: { color: '#F1F4F9' } }, x: { grid: { display: false } } },
    },
  });
}

function renderAdminRecentLeaves(leaves) {
  const tbody = document.getElementById('adminRecentLeavesBody');
  if (!tbody) return;

  if (!leaves.length) {
    tbody.innerHTML = `<tr><td colspan="5">${renderEmptyState('No leave requests')}</td></tr>`;
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  tbody.innerHTML = leaves
    .map(
      (leave) => `
      <tr>
        <td style="font-weight:600;">${escapeHtml(leave.employee_name || leave.employee || 'Employee')}</td>
        <td>${escapeHtml(leave.leave_type || leave.type)}</td>
        <td>${formatDate(leave.start_date)} – ${formatDate(leave.end_date)}</td>
        <td style="max-width:200px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(leave.reason)}</td>
        <td>${getStatusBadge(leave.status)}</td>
      </tr>
    `
    )
    .join('');
}

async function loadAdminLeaves() {
  try {
    const data = await ApiService.getAdminLeaves();
    adminLeaves = Array.isArray(data) ? data : data.leaves || [];
    populateEmployeeFilterDropdown(adminLeaves);
    renderManageLeavesTable(adminLeaves);
  } catch (err) {
    showToast(err.message || 'Failed to load leave requests.', 'error');
    renderManageLeavesTable([]);
  }
}

function populateEmployeeFilterDropdown(leaves) {
  const select = document.getElementById('adminEmployeeFilter');
  if (!select) return;
  const names = [...new Set(leaves.map((l) => l.employee_name || l.employee).filter(Boolean))];
  select.innerHTML =
    '<option value="">All Employees</option>' +
    names.map((name) => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
}

function initAdminLeaveFilters() {
  const searchInput = document.getElementById('adminLeaveSearch');
  const statusFilter = document.getElementById('adminStatusFilter');
  const employeeFilter = document.getElementById('adminEmployeeFilter');

  const applyFilters = () => {
    const query = (searchInput?.value || '').trim().toLowerCase();
    const status = (statusFilter?.value || '').toLowerCase();
    const employee = (employeeFilter?.value || '').toLowerCase();

    const filtered = adminLeaves.filter((leave) => {
      const empName = String(leave.employee_name || leave.employee || '').toLowerCase();
      const leaveType = String(leave.leave_type || leave.type || '').toLowerCase();
      const leaveStatus = String(leave.status || '').toLowerCase();
      const reason = String(leave.reason || '').toLowerCase();

      return (
        (!query || empName.includes(query) || leaveType.includes(query) || reason.includes(query)) &&
        (!status || leaveStatus === status) &&
        (!employee || empName === employee)
      );
    });
    renderManageLeavesTable(filtered);
  };

  if (searchInput) searchInput.addEventListener('input', applyFilters);
  if (statusFilter) statusFilter.addEventListener('change', applyFilters);
  if (employeeFilter) employeeFilter.addEventListener('change', applyFilters);
}

function renderManageLeavesTable(leaves) {
  const tbody = document.getElementById('manageLeavesBody');
  if (!tbody) return;

  if (!leaves.length) {
    tbody.innerHTML = `<tr><td colspan="7">${renderEmptyState('No matching leave requests')}</td></tr>`;
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  tbody.innerHTML = leaves
    .map((leave) => {
      const isPending = String(leave.status || '').toLowerCase() === 'pending';
      return `
        <tr>
          <td style="font-weight:600;">${escapeHtml(leave.employee_name || leave.employee || 'Employee')}</td>
          <td>${escapeHtml(leave.leave_type || leave.type)}</td>
          <td>${formatDate(leave.start_date)}</td>
          <td>${formatDate(leave.end_date)}</td>
          <td style="max-width:200px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(leave.reason)}</td>
          <td>${getStatusBadge(leave.status)}</td>
          <td style="text-align:right;">
            ${
              isPending
                ? `
                  <div style="display:inline-flex;gap:6px;">
                    <button class="btn-saas btn-saas-success" style="padding:6px 10px;font-size:0.78rem;" onclick="handleLeaveDecision('${escapeHtml(leave.id)}', 'approved')">Approve</button>
                    <button class="btn-saas btn-saas-danger" style="padding:6px 10px;font-size:0.78rem;" onclick="handleLeaveDecision('${escapeHtml(leave.id)}', 'rejected')">Reject</button>
                  </div>
                `
                : `
                  <button class="btn-saas btn-saas-secondary" style="padding:6px 10px;font-size:0.78rem;" onclick="openEditStatusModal('${escapeHtml(leave.id)}', '${escapeHtml(leave.status)}')">
                    Edit
                  </button>
                `
            }
          </td>
        </tr>
      `;
    })
    .join('');
}

function openEditStatusModal(leaveId, currentStatus) {
  const targetStatus = String(currentStatus).toLowerCase() === 'approved' ? 'rejected' : 'approved';
  const label = targetStatus === 'approved' ? 'Re-Approve' : 'Reject';
  showConfirmModal({
    title: 'Edit Leave Decision',
    message: `Current status is "${currentStatus}". Would you like to ${label.toLowerCase()} this leave request?`,
    confirmText: label,
    confirmClass: targetStatus === 'approved' ? 'btn-saas-success' : 'btn-saas-danger',
    onConfirm: async () => {
      try {
        await ApiService.updateLeaveStatus(leaveId, targetStatus);
        showToast(`Leave request ${targetStatus}.`, 'success');
        await loadAdminLeaves();
      } catch (err) {
        showToast(err.message || 'Failed to update leave status.', 'error');
      }
    },
  });
}

function handleLeaveDecision(leaveId, newStatus) {
  const isApprove = newStatus === 'approved';
  showConfirmModal({
    title: isApprove ? 'Approve Leave Request' : 'Reject Leave Request',
    message: `Are you sure you want to ${isApprove ? 'approve' : 'reject'} this leave request?`,
    confirmText: isApprove ? 'Approve' : 'Reject',
    confirmClass: isApprove ? 'btn-saas-success' : 'btn-saas-danger',
    onConfirm: async () => {
      try {
        await ApiService.updateLeaveStatus(leaveId, newStatus);
        showToast(`Leave request ${newStatus}.`, 'success');
        await loadAdminLeaves();
      } catch (err) {
        showToast(err.message || 'Failed to update leave status.', 'error');
      }
    },
  });
}

async function loadAdminEmployees() {
  try {
    const data = await ApiService.getAdminEmployees();
    adminEmployees = Array.isArray(data) ? data : data.employees || [];
    renderEmployeesTable(adminEmployees);
  } catch (err) {
    showToast(err.message || 'Failed to load employees.', 'error');
    renderEmployeesTable([]);
  }
}

function initEmployeeSearch() {
  const searchInput = document.getElementById('employeeSearchInput');
  if (!searchInput) return;

  searchInput.addEventListener('input', () => {
    const query = searchInput.value.trim().toLowerCase();
    const filtered = adminEmployees.filter((emp) => {
      const name = String(emp.name || '').toLowerCase();
      const email = String(emp.email || '').toLowerCase();
      const dept = String(emp.department || '').toLowerCase();
      return name.includes(query) || email.includes(query) || dept.includes(query);
    });
    renderEmployeesTable(filtered);
  });
}

function renderEmployeesTable(employees) {
  const tbody = document.getElementById('manageEmployeesBody');
  if (!tbody) return;

  if (!employees.length) {
    tbody.innerHTML = `<tr><td colspan="5">${renderEmptyState('No employees found')}</td></tr>`;
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  tbody.innerHTML = employees
    .map(
      (emp) => `
      <tr>
        <td style="font-weight:600;">${escapeHtml(emp.name)}</td>
        <td>${escapeHtml(emp.email)}</td>
        <td>${escapeHtml(emp.department || '-')}</td>
        <td>${escapeHtml(emp.designation || emp.role || 'Employee')}</td>
        <td><span class="status-badge status-approved">${escapeHtml(emp.leave_balance ?? '-')} days</span></td>
      </tr>
    `
    )
    .join('');
}
