/**
 * LeaveFlow — Apply Leave & Leave History Logic
 */

let allMyLeaves = [];

document.addEventListener('DOMContentLoaded', () => {
  const applyPage = document.getElementById('applyLeavePage');
  const historyPage = document.getElementById('leaveHistoryPage');

  if (applyPage) {
    const user = requireAuth('employee');
    if (!user) return;
    renderAppShell({ activePage: 'apply-leave', breadcrumb: 'Apply Leave', role: 'employee' });
    initApplyLeaveForm();
  }

  if (historyPage) {
    const user = requireAuth('employee');
    if (!user) return;
    renderAppShell({ activePage: 'leave-history', breadcrumb: 'Leave History', role: 'employee' });
    loadLeaveHistory();
    initLeaveHistoryFilters();
  }
});

function initApplyLeaveForm() {
  const form = document.getElementById('applyLeaveForm');
  const typeCards = document.querySelectorAll('.leave-type-card');
  const leaveTypeInput = document.getElementById('leaveType');
  const startDateInput = document.getElementById('startDate');
  const endDateInput = document.getElementById('endDate');
  const durationBadge = document.getElementById('leaveDurationBadge');

  if (!form) return;

  typeCards.forEach((card) => {
    card.addEventListener('click', () => {
      typeCards.forEach((c) => c.classList.remove('selected'));
      card.classList.add('selected');
      leaveTypeInput.value = card.dataset.type;
    });
  });

  const today = new Date().toISOString().split('T')[0];
  if (startDateInput) startDateInput.min = today;
  if (endDateInput) endDateInput.min = today;

  const updateDuration = () => {
    if (!startDateInput.value || !endDateInput.value) {
      if (durationBadge) durationBadge.textContent = '0 days';
      return;
    }
    const start = new Date(startDateInput.value);
    const end = new Date(endDateInput.value);
    const diff = Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1;
    if (durationBadge) {
      durationBadge.textContent = diff > 0 ? `${diff} day${diff > 1 ? 's' : ''}` : 'Invalid range';
    }
  };

  startDateInput.addEventListener('change', () => {
    endDateInput.min = startDateInput.value || today;
    if (endDateInput.value && endDateInput.value < startDateInput.value) {
      endDateInput.value = startDateInput.value;
    }
    updateDuration();
  });
  endDateInput.addEventListener('change', updateDuration);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const leaveType = leaveTypeInput.value;
    const startDate = startDateInput.value;
    const endDate = endDateInput.value;
    const reason = document.getElementById('leaveReason').value.trim();

    if (!leaveType || !startDate || !endDate || reason.length < 5) {
      showToast('Please complete all required fields (reason min 5 chars).', 'warning');
      return;
    }
    if (endDate < startDate) {
      showToast('End date cannot be earlier than start date.', 'error');
      return;
    }

    const submitBtn = document.getElementById('applyLeaveBtn');
    try {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting...';

      await ApiService.applyLeave({
        leave_type: leaveType,
        start_date: startDate,
        end_date: endDate,
        reason,
      });

      showToast('Leave request submitted successfully!', 'success');
      form.reset();
      if (durationBadge) durationBadge.textContent = '0 days';
    } catch (err) {
      showToast(err.message || 'Failed to submit leave request.', 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<i data-lucide="send" style="width:16px;height:16px;"></i> Submit Request';
      if (window.lucide) window.lucide.createIcons();
    }
  });
}

async function loadLeaveHistory() {
  try {
    const data = await ApiService.getLeaves();
    allMyLeaves = Array.isArray(data) ? data : data.leaves || [];
    renderLeaveHistoryTable(allMyLeaves);
  } catch (err) {
    showToast(err.message || 'Failed to load leave history.', 'error');
    renderLeaveHistoryTable([]);
  }
}

function initLeaveHistoryFilters() {
  const searchInput = document.getElementById('leaveSearchInput');
  const statusFilter = document.getElementById('leaveStatusFilter');
  const typeFilter = document.getElementById('leaveTypeFilter');

  const applyFilters = () => {
    const query = (searchInput?.value || '').trim().toLowerCase();
    const status = (statusFilter?.value || '').toLowerCase();
    const type = (typeFilter?.value || '').toLowerCase();

    const filtered = allMyLeaves.filter((leave) => {
      const leaveType = String(leave.leave_type || leave.type || '').toLowerCase();
      const leaveStatus = String(leave.status || '').toLowerCase();
      const reason = String(leave.reason || '').toLowerCase();
      return (
        (!query || reason.includes(query) || leaveType.includes(query)) &&
        (!status || leaveStatus === status) &&
        (!type || leaveType === type)
      );
    });
    renderLeaveHistoryTable(filtered);
  };

  if (searchInput) searchInput.addEventListener('input', applyFilters);
  if (statusFilter) statusFilter.addEventListener('change', applyFilters);
  if (typeFilter) typeFilter.addEventListener('change', applyFilters);
}

function renderLeaveHistoryTable(leaves) {
  const tbody = document.getElementById('leaveHistoryBody');
  if (!tbody) return;

  if (!leaves.length) {
    tbody.innerHTML = `<tr><td colspan="6">${renderEmptyState('No leave applications found')}</td></tr>`;
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  tbody.innerHTML = leaves
    .map((leave) => {
      const isPending = String(leave.status || '').toLowerCase() === 'pending';
      return `
        <tr>
          <td style="font-weight:600;">${escapeHtml(leave.leave_type || leave.type)}</td>
          <td>${formatDate(leave.start_date)}</td>
          <td>${formatDate(leave.end_date)}</td>
          <td style="max-width:240px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(leave.reason)}</td>
          <td>${getStatusBadge(leave.status)}</td>
          <td style="text-align:right;">
            ${
              isPending
                ? `<button class="btn-saas btn-saas-danger" style="padding:6px 12px;font-size:0.78rem;" onclick="handleCancelLeave('${escapeHtml(leave.id)}')">Cancel</button>`
                : '<span style="color:var(--text-muted);font-size:0.8rem;">—</span>'
            }
          </td>
        </tr>
      `;
    })
    .join('');
}

function handleCancelLeave(leaveId) {
  showConfirmModal({
    title: 'Cancel Leave Request',
    message: 'Are you sure you want to cancel this pending leave request? This action cannot be undone.',
    confirmText: 'Yes, Cancel Leave',
    confirmClass: 'btn-saas-danger',
    onConfirm: async () => {
      try {
        await ApiService.cancelLeave(leaveId);
        showToast('Leave request cancelled.', 'success');
        await loadLeaveHistory();
      } catch (err) {
        showToast(err.message || 'Failed to cancel leave request.', 'error');
      }
    },
  });
}
