/**
 * LeaveFlow — Employees Directory Logic
 */

let directoryEmployees = [];

document.addEventListener('DOMContentLoaded', () => {
  const page = document.getElementById('employeesDirectoryPage');
  if (!page) return;

  const user = requireAuth('admin');
  if (!user) return;
  renderAppShell({ activePage: 'employees', breadcrumb: 'Employees', role: 'admin' });
  loadEmployeesDirectory();
  initDirectoryFilters();
  initAddEmployeeModal();
});

function initAddEmployeeModal() {
  const modal = document.getElementById('addEmployeeModal');
  const openBtn = document.getElementById('openAddEmpBtn');
  const closeBtn = document.getElementById('closeAddEmpBtn');
  const cancelBtn = document.getElementById('cancelAddEmpBtn');
  const form = document.getElementById('addEmployeeForm');
  if (!modal || !form) return;

  const close = () => modal.classList.add('d-none');
  if (openBtn) openBtn.onclick = () => modal.classList.remove('d-none');
  if (closeBtn) closeBtn.onclick = close;
  if (cancelBtn) cancelBtn.onclick = close;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await ApiService.addEmployee({
        name: document.getElementById('newEmpName').value.trim(),
        email: document.getElementById('newEmpEmail').value.trim(),
        department: document.getElementById('newEmpDept').value.trim(),
        designation: document.getElementById('newEmpDesignation').value.trim(),
        password: document.getElementById('newEmpPassword').value,
      });
      showToast('Employee added successfully!', 'success');
      form.reset();
      close();
      await loadEmployeesDirectory();
    } catch (err) {
      showToast(err.message || 'Failed to add employee.', 'error');
    }
  });
}

async function loadEmployeesDirectory() {
  try {
    const data = await ApiService.getAdminEmployees();
    directoryEmployees = Array.isArray(data) ? data : data.employees || [];
    populateDepartmentFilter(directoryEmployees);
    renderEmployeeCards(directoryEmployees);
  } catch (err) {
    showToast(err.message || 'Failed to load employees.', 'error');
  }
}

function populateDepartmentFilter(employees) {
  const select = document.getElementById('deptFilter');
  if (!select) return;
  const depts = [...new Set(employees.map((e) => e.department).filter(Boolean))];
  select.innerHTML =
    '<option value="">All Departments</option>' +
    depts.map((d) => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('');
}

function initDirectoryFilters() {
  const search = document.getElementById('empSearch');
  const dept = document.getElementById('deptFilter');

  const filter = () => {
    const q = (search?.value || '').trim().toLowerCase();
    const d = (dept?.value || '').toLowerCase();
    const filtered = directoryEmployees.filter((e) => {
      const matchQ =
        !q ||
        String(e.name || '').toLowerCase().includes(q) ||
        String(e.email || '').toLowerCase().includes(q) ||
        String(e.designation || '').toLowerCase().includes(q);
      const matchD = !d || String(e.department || '').toLowerCase() === d;
      return matchQ && matchD;
    });
    renderEmployeeCards(filtered);
  };

  if (search) search.addEventListener('input', filter);
  if (dept) dept.addEventListener('change', filter);
}

function renderEmployeeCards(employees) {
  const grid = document.getElementById('employeeCardsGrid');
  if (!grid) return;

  if (!employees.length) {
    grid.innerHTML = `<div style="grid-column:1/-1;">${renderEmptyState('No employees found')}</div>`;
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  grid.innerHTML = employees
    .map((emp) => {
      const initials = (emp.name || 'E')
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);
      return `
        <div class="saas-card employee-card">
          <div style="display:flex;align-items:center;gap:12px;">
            <div class="avatar-circle" style="width:44px;height:44px;font-size:0.95rem;">${escapeHtml(initials)}</div>
            <div style="min-width:0;">
              <div style="font-weight:700;font-size:0.95rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(emp.name)}</div>
              <div style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(emp.designation || 'Employee')}</div>
            </div>
          </div>
          <div style="font-size:0.82rem;color:var(--text-secondary);display:flex;flex-direction:column;gap:4px;">
            <div><strong>Department:</strong> ${escapeHtml(emp.department || '-')}</div>
            <div><strong>Email:</strong> ${escapeHtml(emp.email)}</div>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;padding-top:10px;border-top:1px solid var(--border-subtle);">
            <span style="font-size:0.78rem;color:var(--text-muted);">Leave Balance</span>
            <span class="status-badge status-approved">${escapeHtml(emp.leave_balance ?? 12)} days</span>
          </div>
        </div>
      `;
    })
    .join('');
}
