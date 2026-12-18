import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  UserX,
  Users,
  Video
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
  const [desigFilter, setDesigFilter] = useState('ALL');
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

  const handleAccountAction = async (target, action, extra = {}) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/admin/employees/${encodeURIComponent(target)}/account-action`, {
        method: 'POST',
        body: JSON.stringify({ action, ...extra })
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
  const designations = Array.from(new Set(directory.map((d) => d.designation).filter(Boolean)));

  const filtered = directory.filter((emp) => {
    const q = search.trim().toLowerCase();
    const matchSearch = !q || emp.name?.toLowerCase().includes(q) || emp.email?.toLowerCase().includes(q) || emp.employeeId?.toLowerCase().includes(q);
    const matchDept = deptFilter === 'ALL' || emp.department === deptFilter;
    const matchDesig = desigFilter === 'ALL' || emp.designation === desigFilter;
    const matchStatus = statusFilter === 'ALL' || emp.status === statusFilter;
    return matchSearch && matchDept && matchDesig && matchStatus;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginBottom: '2rem' }}>
      <EnterpriseCard
        badge={<EnterpriseBadge tone="cyan"><Users size={12} /> Enterprise HR, Training & Exam Overview</EnterpriseBadge>}
        title="Unified Employee Directory, Approvals & Performance Telemetry"
        subtitle="Real-time SQLite aggregations across employee registrations, accounts, examinations, live classes, and training tracks."
        actions={
          <button type="button" onClick={loadOverview} className="kav-ent-btn kav-ent-btn-ghost">
            <RefreshCw size={14} /> Refresh Overview
          </button>
        }
      >
        <div className="kav-ent-grid-auto">
          <EnterpriseStatCard label="Total Employees & Staff" value={stats.totalEmployees ?? 0} hint={`${stats.activeEmployees ?? 0} active`} icon={Users} tone="blue" />
          <EnterpriseStatCard label="Pending Registrations" value={stats.pendingRegistrations ?? 0} hint={`${stats.approvedEmployees ?? 0} approved • ${stats.rejectedRegistrations ?? 0} rejected`} icon={ShieldCheck} tone="amber" />
          <EnterpriseStatCard label="Examinations" value={stats.totalExams ?? 0} hint={`${stats.upcomingExams ?? 0} published • ${stats.completedExams ?? 0} submitted`} icon={ClipboardCheck} tone="violet" />
          <EnterpriseStatCard label="Scheduled Classes" value={stats.scheduledClasses ?? 0} hint={`${stats.activeTrainingPrograms ?? 0} active tracks`} icon={Video} tone="cyan" />
          <EnterpriseStatCard label="Avg Performance" value={`${stats.avgEmployeePerformance ?? 0}%`} hint="Evaluated exam average" icon={TrendingUp} tone="emerald" />
        </div>
      </EnterpriseCard>

      <EnterpriseToast type="error" message={error} onDismiss={() => setError('')} />
      <EnterpriseToast type="success" message={notice} onDismiss={() => setNotice('')} />

      {/* Search & Filters */}
      <EnterpriseCard title={`Employee & Candidate Directory (${filtered.length})`}>
        <div className="kav-ent-grid-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', marginBottom: '1rem' }}>
          <div style={{ position: 'relative' }}>
            <input
              className="kav-ent-input"
              placeholder="Search name, email, EMP ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className="kav-ent-select" value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
            <option value="ALL">All Departments</option>
            {departments.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <select className="kav-ent-select" value={desigFilter} onChange={(e) => setDesigFilter(e.target.value)}>
            <option value="ALL">All Designations</option>
            {designations.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <select className="kav-ent-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Pending Approval">Pending Approval</option>
            <option value="Rejected">Rejected</option>
            <option value="Suspended">Deactivated / Suspended</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <EnterpriseEmptyState icon={Search} title="No Matching Employees" description="Adjust search filters or approve pending registrations below." />
        ) : (
          <div className="kav-ent-table-wrap">
            <table className="kav-ent-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>ID & Role</th>
                  <th>Dept & Designation</th>
                  <th>Status</th>
                  <th>Training & Exams</th>
                  <th>Attendance</th>
                  <th>Admin Actions</th>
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
                      <div style={{ fontSize: '0.75rem' }}>
                        {emp.assignedTrack ? emp.assignedTrack.replace(/_/g, ' ') : 'Unassigned'}
                        {emp.seatNumber ? ` (#${emp.seatNumber})` : ''}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                        Exams: {emp.examAttemptsCount} {emp.avgExamPercentage !== null ? `(${emp.avgExamPercentage}%)` : ''}
                      </div>
                    </td>
                    <td>{emp.attendedClassesCount} classes</td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                        {emp.userId && emp.status !== 'Active' && (
                          <button type="button" disabled={busy} onClick={() => handleAccountAction(emp.userId, 'APPROVE')} className="kav-ent-btn kav-ent-btn-emerald" style={{ padding: '0.3rem 0.6rem', fontSize: '0.72rem' }}>
                            <UserCheck size={12} /> Approve
                          </button>
                        )}
                        {emp.userId && emp.status === 'Active' && (
                          <button type="button" disabled={busy} onClick={() => handleAccountAction(emp.userId, 'DEACTIVATE')} className="kav-ent-btn kav-ent-btn-danger" style={{ padding: '0.3rem 0.6rem', fontSize: '0.72rem' }}>
                            <UserX size={12} /> Deactivate
                          </button>
                        )}
                        {emp.userId && (
                          <button type="button" disabled={busy} onClick={() => handleAccountAction(emp.userId, 'ASSIGN_TRACK', { trackLevel: 'BASICS_TRAINING' })} className="kav-ent-btn kav-ent-btn-cyan" style={{ padding: '0.3rem 0.6rem', fontSize: '0.72rem' }}>
                            <GraduationCap size={12} /> Assign Track
                          </button>
                        )}
                        <button type="button" onClick={() => setSelectedEmp(emp)} className="kav-ent-btn kav-ent-btn-ghost" style={{ padding: '0.3rem 0.6rem', fontSize: '0.72rem' }}>
                          Profile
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
              <div><strong>Readiness Score:</strong> {selectedEmp.overallReadiness !== null ? `${selectedEmp.overallReadiness}/100` : 'Not evaluated'}</div>
            </div>
          </div>
        )}
      </EnterpriseCard>
    </div>
  );
}
