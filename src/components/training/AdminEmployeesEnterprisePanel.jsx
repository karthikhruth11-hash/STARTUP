import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  UserX,
  Users
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';
import {
  EnterpriseBadge,
  EnterpriseCard,
  EnterpriseEmptyState,
  EnterpriseSkeleton,
  EnterpriseStatCard,
  EnterpriseToast
} from '../ui/EnterpriseUi';

export default function AdminEmployeesEnterprisePanel({ onActionCompleted }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [selectedEmp, setSelectedEmp] = useState(null);

  const loadOverview = useCallback(async () => {
    try {
      const res = await apiRequest('/api/admin/employees-overview');
      setData(res);
    } catch (err) {
      setError(err.message || 'Unable to load employees overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleAccountAction = async (emp, action) => {
    if (!emp?.userId) {
      setError('This staff entry does not have an active user account yet. Approve candidate via Recruitment first.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/admin/employees/${encodeURIComponent(emp.userId)}/account-action`, {
        method: 'POST',
        body: JSON.stringify({ action })
      });
      setNotice(`Account updated cleanly (${action}).`);
      await loadOverview();
      onActionCompleted?.();
    } catch (err) {
      setError(err.message || 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <EnterpriseSkeleton rows={3} />;

  const stats = data?.stats || {};
  const directory = data?.directory || [];
  const departments = Array.from(new Set(directory.map((d) => d.department).filter(Boolean)));

  const filtered = directory.filter((emp) => {
    const q = search.trim().toLowerCase();
    const matchSearch = !q || emp.name?.toLowerCase().includes(q) || emp.email?.toLowerCase().includes(q) || emp.employeeId?.toLowerCase().includes(q);
    const matchDept = deptFilter === 'ALL' || emp.department === deptFilter;
    const matchStatus = statusFilter === 'ALL' || emp.status === statusFilter;
    return matchSearch && matchDept && matchStatus;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', marginBottom: '2rem' }}>
      <EnterpriseCard
        badge={<EnterpriseBadge tone="cyan"><Users size={12} /> Staff &amp; Approvals</EnterpriseBadge>}
        title="Staff & Worker Account Approvals"
        subtitle="Review registered staff accounts, approve eligible access, or deactivate inactive members."
        actions={
          <button type="button" onClick={loadOverview} className="kav-ent-btn kav-ent-btn-ghost">
            <RefreshCw size={14} /> Refresh
          </button>
        }
      >
        <div className="kav-ent-grid-auto">
          <EnterpriseStatCard label="Total Staff" value={stats.totalEmployees ?? 0} hint={`${stats.activeEmployees ?? 0} active`} icon={Users} tone="blue" />
          <EnterpriseStatCard label="Pending Approvals" value={stats.pendingRegistrations ?? 0} hint={`${stats.approvedEmployees ?? 0} approved • ${stats.rejectedRegistrations ?? 0} rejected`} icon={ShieldCheck} tone="amber" />
          <EnterpriseStatCard label="Active Accounts" value={stats.activeEmployees ?? 0} hint="Verified staff access" icon={UserCheck} tone="emerald" />
        </div>
      </EnterpriseCard>

      <EnterpriseToast type="error" message={error} onDismiss={() => setError('')} />
      <EnterpriseToast type="success" message={notice} onDismiss={() => setNotice('')} />

      <EnterpriseCard title={`Staff Directory (${filtered.length})`}>
        <div className="kav-ent-grid-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', marginBottom: '1rem' }}>
          <input
            className="kav-ent-input"
            placeholder="Search name, email, EMP ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select className="kav-ent-select" value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
            <option value="ALL">All Departments</option>
            {departments.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <select className="kav-ent-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Pending Approval">Pending Approval</option>
            <option value="Rejected">Rejected</option>
            <option value="Suspended">Deactivated</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <EnterpriseEmptyState icon={Search} title="No Matching Staff" description="Adjust search filters or approve pending registrations below." />
        ) : (
          <div className="kav-ent-table-wrap">
            <table className="kav-ent-table">
              <thead>
                <tr>
                  <th>Name &amp; Email</th>
                  <th>Employee ID</th>
                  <th>Department &amp; Role</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((emp) => (
                  <tr key={emp.email}>
                    <td>
                      <div style={{ fontWeight: 700, color: '#fff' }}>{emp.name}</div>
                      <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>{emp.email}</div>
                    </td>
                    <td>
                      <div style={{ fontFamily: 'var(--font-mono)', color: '#38bdf8', fontSize: '0.76rem' }}>{emp.employeeId}</div>
                      <div style={{ fontSize: '0.72rem', color: '#cbd5e1' }}>{emp.role}</div>
                    </td>
                    <td>
                      <div>{emp.department}</div>
                      <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>{emp.designation}</div>
                    </td>
                    <td>
                      <EnterpriseBadge tone={emp.status === 'Active' ? 'emerald' : emp.status === 'Pending Approval' ? 'amber' : 'rose'}>
                        {emp.status}
                      </EnterpriseBadge>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                        {emp.userId && emp.status !== 'Active' && (
                          <button type="button" disabled={busy} onClick={() => handleAccountAction(emp, 'APPROVE')} className="kav-ent-btn kav-ent-btn-emerald" style={{ padding: '0.3rem 0.6rem', fontSize: '0.72rem' }}>
                            <UserCheck size={12} /> Approve
                          </button>
                        )}
                        {emp.userId && emp.status === 'Active' && (
                          <button type="button" disabled={busy} onClick={() => handleAccountAction(emp, 'DEACTIVATE')} className="kav-ent-btn kav-ent-btn-danger" style={{ padding: '0.3rem 0.6rem', fontSize: '0.72rem' }}>
                            <UserX size={12} /> Deactivate
                          </button>
                        )}
                        <button type="button" onClick={() => setSelectedEmp(emp)} className="kav-ent-btn kav-ent-btn-ghost" style={{ padding: '0.3rem 0.6rem', fontSize: '0.72rem' }}>
                          View Profile
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {selectedEmp && (
          <div className="kav-ent-card-soft" style={{ marginTop: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <h4 style={{ margin: 0, color: '#fff' }}>Profile: {selectedEmp.name} ({selectedEmp.employeeId})</h4>
              <button type="button" onClick={() => setSelectedEmp(null)} className="kav-ent-btn kav-ent-btn-ghost" style={{ padding: '0.25rem 0.6rem', fontSize: '0.72rem' }}>Close</button>
            </div>
            <div className="kav-ent-grid-3" style={{ fontSize: '0.8rem', color: '#cbd5e1' }}>
              <div><strong>Email:</strong> {selectedEmp.email}</div>
              <div><strong>Mobile:</strong> {selectedEmp.phone || 'N/A'}</div>
              <div><strong>Qualification:</strong> {selectedEmp.qualification || 'N/A'}</div>
              <div><strong>Experience:</strong> {selectedEmp.experienceLevel || 'N/A'}</div>
              <div><strong>Skills:</strong> {(selectedEmp.skills || []).join(', ') || 'None specified'}</div>
            </div>
          </div>
        )}
      </EnterpriseCard>
    </div>
  );
}
