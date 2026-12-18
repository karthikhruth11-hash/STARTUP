import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Megaphone,
  Plus,
  RefreshCw,
  Trash2,
  Video
} from 'lucide-react';
import { apiRequest } from '../../utils/apiClient';
import {
  EnterpriseBadge,
  EnterpriseCard,
  EnterpriseEmptyState,
  EnterpriseField,
  EnterpriseSkeleton,
  EnterpriseStatCard,
  EnterpriseToast
} from '../ui/EnterpriseUi';

export default function AdminTrainingAcademy() {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [subTab, setSubTab] = useState('classes'); // 'classes' | 'materials' | 'tasks' | 'announcements'

  const [trainingOverview, setTrainingOverview] = useState({ classes: [], sources: [] });
  const [coordOverview, setCoordOverview] = useState({ stats: {}, upcomingClasses: [], tasks: [], announcements: [] });
  const [employees, setEmployees] = useState([]);

  // Class Form (Founder-led Zoom / External Live Class Coordination)
  const [editingClassId, setEditingClassId] = useState('');
  const [classForm, setClassForm] = useState({
    title: '',
    subject: 'Full-Stack Engineering',
    description: '',
    classDate: new Date().toISOString().slice(0, 10),
    startTime: '18:00',
    endTime: '19:00',
    durationMinutes: 60,
    meetingPlatform: 'ZOOM',
    externalMeetingUrl: '',
    department: 'ALL',
    assignedEmails: ''
  });

  // Study Material Form
  const [materialForm, setMaterialForm] = useState({
    id: '',
    title: '',
    sourceType: 'PDF',
    resourceCategory: 'PDF',
    trackLevel: 'BASICS_TRAINING',
    department: 'ALL',
    assignedEmails: '',
    url: '',
    description: '',
    isPublished: true
  });

  // Task Form + Review Draft
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    priority: 'HIGH',
    deadlineAt: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
    instructions: '',
    assignedEmail: '',
    department: ''
  });
  const [taskReviewDraft, setTaskReviewDraft] = useState({});

  // Company Announcement Form
  const [announceForm, setAnnounceForm] = useState({
    title: '',
    category: 'GENERAL',
    content: '',
    audienceType: 'ALL',
    audienceTarget: ''
  });

  const loadAll = useCallback(async () => {
    try {
      const [trnRes, coordRes, dirRes] = await Promise.all([
        apiRequest('/api/admin/training/overview').catch(() => ({ classes: [], sources: [] })),
        apiRequest('/api/coordination/admin/overview').catch(() => ({ stats: {}, tasks: [], announcements: [] })),
        apiRequest('/api/coordination/admin/directory').catch(() => ({ employees: [] }))
      ]);
      setTrainingOverview({ classes: trnRes?.classes || [], sources: trnRes?.sources || [] });
      setCoordOverview(coordRes || {});
      setEmployees(dirRes?.employees || []);
    } catch (err) {
      setError(err.message || 'Unable to load training coordination hub.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveClass = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (editingClassId) {
        await apiRequest(`/api/coordination/admin/classes/${encodeURIComponent(editingClassId)}`, {
          method: 'PUT',
          body: JSON.stringify({ ...classForm, notifyEmployees: true })
        });
        setNotice('Training class updated and assigned employees notified.');
      } else {
        await apiRequest('/api/coordination/admin/classes', {
          method: 'POST',
          body: JSON.stringify(classForm)
        });
        setNotice('Zoom live class published & email invitations dispatched.');
      }
      setEditingClassId('');
      setClassForm({
        title: '',
        subject: 'Full-Stack Engineering',
        description: '',
        classDate: new Date().toISOString().slice(0, 10),
        startTime: '18:00',
        endTime: '19:00',
        durationMinutes: 60,
        meetingPlatform: 'ZOOM',
        externalMeetingUrl: '',
        department: 'ALL',
        assignedEmails: ''
      });
      await loadAll();
    } catch (err) {
      setError(err.message || 'Unable to save training class.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelClass = async (classId) => {
    setBusy(true);
    try {
      await apiRequest(`/api/coordination/admin/classes/${encodeURIComponent(classId)}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'CANCELLED', notifyEmployees: true })
      });
      setNotice('Training class cancelled.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMaterial = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (materialForm.id) {
        await apiRequest(`/api/coordination/admin/materials/${encodeURIComponent(materialForm.id)}`, {
          method: 'PUT',
          body: JSON.stringify(materialForm)
        });
        setNotice('Study material updated.');
      } else {
        await apiRequest('/api/coordination/admin/materials', {
          method: 'POST',
          body: JSON.stringify(materialForm)
        });
        setNotice('Study material published to employees.');
      }
      setMaterialForm({ id: '', title: '', sourceType: 'PDF', resourceCategory: 'PDF', trackLevel: 'BASICS_TRAINING', department: 'ALL', assignedEmails: '', url: '', description: '', isPublished: true });
      await loadAll();
    } catch (err) {
      setError(err.message || 'Unable to save study resource.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteMaterial = async (id) => {
    setBusy(true);
    try {
      await apiRequest(`/api/coordination/admin/materials/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setNotice('Study material removed.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await apiRequest('/api/coordination/admin/tasks', {
        method: 'POST',
        body: JSON.stringify({ action: 'CREATE', ...taskForm })
      });
      setNotice('Task assigned and employee notified.');
      setTaskForm({ title: '', description: '', priority: 'HIGH', deadlineAt: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10), instructions: '', assignedEmail: '', department: '' });
      await loadAll();
    } catch (err) {
      setError(err.message || 'Failed to assign task.');
    } finally {
      setBusy(false);
    }
  };

  const handleReviewTask = async (taskId, nextStatus) => {
    const feedback = taskReviewDraft[taskId] || '';
    setBusy(true);
    try {
      await apiRequest('/api/coordination/admin/tasks', {
        method: 'POST',
        body: JSON.stringify({ action: 'REVIEW', taskId, status: nextStatus, adminFeedback: feedback })
      });
      setNotice(`Task marked as ${nextStatus}.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handlePublishAnnouncement = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await apiRequest('/api/coordination/admin/announcements', {
        method: 'POST',
        body: JSON.stringify(announceForm)
      });
      setNotice('Company announcement published & employee notifications dispatched.');
      setAnnounceForm({ title: '', category: 'GENERAL', content: '', audienceType: 'ALL', audienceTarget: '' });
      await loadAll();
    } catch (err) {
      setError(err.message || 'Unable to publish announcement.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <EnterpriseSkeleton rows={4} />;
  }

  const classes = trainingOverview.classes || [];
  const materials = trainingOverview.sources || [];
  const tasks = coordOverview.tasks || [];
  const announcements = coordOverview.announcements || [];

  return (
    <div className="kav-ent-compat" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '0.85rem' }}>
        <EnterpriseStatCard label="Zoom Live Classes" value={classes.length} hint="Founder-led live sessions" icon={Video} tone="blue" />
        <EnterpriseStatCard label="Study Materials" value={materials.length} hint="PDFs, code repos & guides" icon={BookOpen} tone="emerald" />
        <EnterpriseStatCard label="Assigned Tasks" value={tasks.length} hint={`${tasks.filter((t) => t.status === 'SUBMITTED').length} ready for review`} icon={ClipboardList} tone="amber" />
        <EnterpriseStatCard label="Announcements" value={announcements.length} hint="Company & training notices" icon={Megaphone} tone="violet" />
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {[
            { id: 'classes', label: `Zoom Live Classes (${classes.length})`, icon: Video },
            { id: 'materials', label: `Study Materials (${materials.length})`, icon: BookOpen },
            { id: 'tasks', label: `Employee Tasks (${tasks.length})`, icon: ClipboardList },
            { id: 'announcements', label: `Announcements (${announcements.length})`, icon: Megaphone }
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`kav-ent-btn ${subTab === t.id ? 'kav-ent-btn-primary' : 'kav-ent-btn-ghost'}`}
                style={{ fontSize: '0.78rem' }}
              >
                <Icon size={14} /> {t.label}
              </button>
            );
          })}
        </div>
        <button type="button" onClick={loadAll} className="kav-ent-btn kav-ent-btn-ghost" style={{ fontSize: '0.75rem' }}>
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {error && <EnterpriseToast type="error" message={error} onDismiss={() => setError('')} />}
      {notice && <EnterpriseToast type="success" message={notice} onDismiss={() => setNotice('')} />}

      {/* TAB 1: ZOOM LIVE CLASSES COORDINATION */}
      {subTab === 'classes' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 1fr) minmax(360px, 1.3fr)', gap: '1rem', alignItems: 'start' }}>
          <EnterpriseCard title={editingClassId ? 'Edit Training Class' : 'Schedule Zoom Training Class'} subtitle="Share Zoom or Google Meet URLs with employees (Asia/Kolkata IST).">
            <form onSubmit={handleSaveClass} style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
              <EnterpriseField label="Class Title *">
                <input required className="kav-ent-input" value={classForm.title} onChange={(e) => setClassForm((p) => ({ ...p, title: e.target.value }))} placeholder="e.g. React Architecture & State Patterns" />
              </EnterpriseField>
              <EnterpriseField label="Subject / Topic *">
                <input required className="kav-ent-input" value={classForm.subject} onChange={(e) => setClassForm((p) => ({ ...p, subject: e.target.value }))} />
              </EnterpriseField>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
                <EnterpriseField label="Date (IST)">
                  <input type="date" className="kav-ent-input" value={classForm.classDate} onChange={(e) => setClassForm((p) => ({ ...p, classDate: e.target.value }))} />
                </EnterpriseField>
                <EnterpriseField label="Start Time (IST)">
                  <input type="time" className="kav-ent-input" value={classForm.startTime} onChange={(e) => setClassForm((p) => ({ ...p, startTime: e.target.value }))} />
                </EnterpriseField>
                <EnterpriseField label="Duration (min)">
                  <input type="number" className="kav-ent-input" value={classForm.durationMinutes} onChange={(e) => setClassForm((p) => ({ ...p, durationMinutes: Number(e.target.value) }))} />
                </EnterpriseField>
              </div>
              <EnterpriseField label="Zoom / Google Meet Class Link *">
                <input required type="url" className="kav-ent-input" value={classForm.externalMeetingUrl} onChange={(e) => setClassForm((p) => ({ ...p, externalMeetingUrl: e.target.value }))} placeholder="https://zoom.us/j/..." />
              </EnterpriseField>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                <EnterpriseField label="Department Target">
                  <select className="kav-ent-select" value={classForm.department} onChange={(e) => setClassForm((p) => ({ ...p, department: e.target.value }))}>
                    <option value="ALL">Select By Email / Open</option>
                    <option value="Engineering">Engineering</option>
                    <option value="AI & ML">AI & ML</option>
                    <option value="Operations">Operations</option>
                  </select>
                </EnterpriseField>
                <EnterpriseField label="Or Specific Emails (comma separated)">
                  <input className="kav-ent-input" value={classForm.assignedEmails} onChange={(e) => setClassForm((p) => ({ ...p, assignedEmails: e.target.value }))} placeholder="emp1@..., emp2@..." />
                </EnterpriseField>
              </div>
              <EnterpriseField label="Description & Agenda">
                <textarea rows={2} className="kav-ent-textarea" value={classForm.description} onChange={(e) => setClassForm((p) => ({ ...p, description: e.target.value }))} />
              </EnterpriseField>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button disabled={busy} type="submit" className="kav-ent-btn kav-ent-btn-primary">
                  <Plus size={14} /> {editingClassId ? 'Save Class Changes' : 'Publish Zoom Class & Notify'}
                </button>
                {editingClassId && (
                  <button type="button" onClick={() => setEditingClassId('')} className="kav-ent-btn kav-ent-btn-ghost">Cancel</button>
                )}
              </div>
            </form>
          </EnterpriseCard>

          <EnterpriseCard title="Scheduled & Published Training Classes" subtitle="Edit Zoom links, reschedule, or cancel sessions anytime.">
            {classes.length === 0 ? (
              <EnterpriseEmptyState icon={Video} title="No Classes Scheduled" description="Create your first Zoom class link to invite employees." />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {classes.map((cls) => (
                  <div key={cls.id} className="kav-ent-card-soft" style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ color: '#fff', fontSize: '0.88rem' }}>{cls.title}</strong>
                      <EnterpriseBadge tone={cls.status === 'CANCELLED' ? 'rose' : 'emerald'}>{cls.status}</EnterpriseBadge>
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#cbd5e1' }}>
                      {cls.subject} • {cls.class_date} {cls.start_time} IST ({cls.duration_minutes} min)
                    </div>
                    {cls.external_meeting_url && (
                      <div style={{ fontSize: '0.73rem', color: '#93c5fd', wordBreak: 'break-all' }}>{cls.external_meeting_url}</div>
                    )}
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {cls.external_meeting_url && (
                        <a href={cls.external_meeting_url} target="_blank" rel="noreferrer" className="kav-ent-btn kav-ent-btn-emerald" style={{ fontSize: '0.72rem', textDecoration: 'none' }}>
                          <ExternalLink size={12} /> Open Zoom Link
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingClassId(cls.id);
                          setClassForm({
                            title: cls.title || '',
                            subject: cls.subject || '',
                            description: cls.description || '',
                            classDate: cls.class_date || '',
                            startTime: cls.start_time || '18:00',
                            endTime: cls.end_time || '19:00',
                            durationMinutes: cls.duration_minutes || 60,
                            meetingPlatform: cls.meeting_platform || 'ZOOM',
                            externalMeetingUrl: cls.external_meeting_url || '',
                            department: 'ALL',
                            assignedEmails: Array.isArray(cls.assignedEmails) ? cls.assignedEmails.join(', ') : ''
                          });
                        }}
                        className="kav-ent-btn kav-ent-btn-ghost"
                        style={{ fontSize: '0.72rem' }}
                      >
                        Edit Link
                      </button>
                      {cls.status !== 'CANCELLED' && (
                        <button type="button" onClick={() => handleCancelClass(cls.id)} className="kav-ent-btn kav-ent-btn-danger" style={{ fontSize: '0.72rem' }}>
                          Cancel Class
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </EnterpriseCard>
        </div>
      )}

      {/* TAB 2: STUDY MATERIALS */}
      {subTab === 'materials' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 1fr) minmax(360px, 1.3fr)', gap: '1rem', alignItems: 'start' }}>
          <EnterpriseCard title="Publish Study Materials & Links" subtitle="Share PDFs, external learning resources, code repositories, and syllabus notes.">
            <form onSubmit={handleSaveMaterial} style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
              <EnterpriseField label="Resource Title *">
                <input required className="kav-ent-input" value={materialForm.title} onChange={(e) => setMaterialForm((p) => ({ ...p, title: e.target.value }))} placeholder="e.g. Week 1 SQL & API Architecture Guide" />
              </EnterpriseField>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                <EnterpriseField label="Category">
                  <select className="kav-ent-select" value={materialForm.sourceType} onChange={(e) => setMaterialForm((p) => ({ ...p, sourceType: e.target.value, resourceCategory: e.target.value }))}>
                    <option value="PDF">PDF Document</option>
                    <option value="REPO">GitHub / Programming Resource</option>
                    <option value="LINK">External Learning Link</option>
                    <option value="SYLLABUS">Syllabus / Notes</option>
                  </select>
                </EnterpriseField>
                <EnterpriseField label="Department Scope">
                  <select className="kav-ent-select" value={materialForm.department} onChange={(e) => setMaterialForm((p) => ({ ...p, department: e.target.value }))}>
                    <option value="ALL">All Employees</option>
                    <option value="Engineering">Engineering</option>
                    <option value="AI & ML">AI & ML</option>
                    <option value="Operations">Operations</option>
                  </select>
                </EnterpriseField>
              </div>
              <EnterpriseField label="Resource URL / Link *">
                <input required className="kav-ent-input" value={materialForm.url} onChange={(e) => setMaterialForm((p) => ({ ...p, url: e.target.value }))} placeholder="https://drive.google.com/... or https://github.com/..." />
              </EnterpriseField>
              <EnterpriseField label="Specific Employee Emails (optional)">
                <input className="kav-ent-input" value={materialForm.assignedEmails} onChange={(e) => setMaterialForm((p) => ({ ...p, assignedEmails: e.target.value }))} placeholder="Leave empty for all employees in selected department" />
              </EnterpriseField>
              <EnterpriseField label="Notes / Instructions">
                <textarea rows={2} className="kav-ent-textarea" value={materialForm.description} onChange={(e) => setMaterialForm((p) => ({ ...p, description: e.target.value }))} />
              </EnterpriseField>
              <button disabled={busy} type="submit" className="kav-ent-btn kav-ent-btn-primary">
                <Plus size={14} /> {materialForm.id ? 'Update Study Material' : 'Publish Study Material'}
              </button>
            </form>
          </EnterpriseCard>

          <EnterpriseCard title="Published Training Resources" subtitle="Accessible to assigned employees in My Training.">
            {materials.length === 0 ? (
              <EnterpriseEmptyState icon={BookOpen} title="No Study Materials Yet" description="Add PDFs, GitHub repos, or external guides using the form." />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {materials.map((m) => (
                  <div key={m.id} className="kav-ent-card-soft" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem' }}>
                    <div>
                      <div style={{ fontWeight: 700, color: '#fff', fontSize: '0.84rem' }}>{m.title}</div>
                      <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>{m.source_type} • {m.url}</div>
                    </div>
                    <button type="button" onClick={() => handleDeleteMaterial(m.id)} className="kav-ent-btn kav-ent-btn-danger" style={{ fontSize: '0.72rem', padding: '0.35rem 0.6rem' }}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </EnterpriseCard>
        </div>
      )}

      {/* TAB 3: EMPLOYEE TASK MANAGEMENT */}
      {subTab === 'tasks' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 1fr) minmax(360px, 1.3fr)', gap: '1rem', alignItems: 'start' }}>
          <EnterpriseCard title="Assign Work / Training Task" subtitle="Create tasks with deadlines and instructions for individual employees or departments.">
            <form onSubmit={handleCreateTask} style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
              <EnterpriseField label="Task Title *">
                <input required className="kav-ent-input" value={taskForm.title} onChange={(e) => setTaskForm((p) => ({ ...p, title: e.target.value }))} placeholder="e.g. Build REST API Integration Module" />
              </EnterpriseField>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                <EnterpriseField label="Priority">
                  <select className="kav-ent-select" value={taskForm.priority} onChange={(e) => setTaskForm((p) => ({ ...p, priority: e.target.value }))}>
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="URGENT">URGENT</option>
                  </select>
                </EnterpriseField>
                <EnterpriseField label="Deadline">
                  <input type="date" className="kav-ent-input" value={taskForm.deadlineAt} onChange={(e) => setTaskForm((p) => ({ ...p, deadlineAt: e.target.value }))} />
                </EnterpriseField>
              </div>
              <EnterpriseField label="Assign to Specific Employee">
                <select className="kav-ent-select" value={taskForm.assignedEmail} onChange={(e) => setTaskForm((p) => ({ ...p, assignedEmail: e.target.value }))}>
                  <option value="">-- Choose Employee (or set Department below) --</option>
                  {employees.map((e) => <option key={e.email} value={e.email}>{e.name} ({e.employeeId}) — {e.department}</option>)}
                </select>
              </EnterpriseField>
              <EnterpriseField label="Or Assign Entire Department">
                <input className="kav-ent-input" value={taskForm.department} onChange={(e) => setTaskForm((p) => ({ ...p, department: e.target.value }))} placeholder="e.g. Engineering (optional if employee chosen)" />
              </EnterpriseField>
              <EnterpriseField label="Task Description & Instructions">
                <textarea rows={3} className="kav-ent-textarea" value={taskForm.description} onChange={(e) => setTaskForm((p) => ({ ...p, description: e.target.value }))} />
              </EnterpriseField>
              <button disabled={busy} type="submit" className="kav-ent-btn kav-ent-btn-primary">
                <Plus size={14} /> Assign Task & Notify Employee
              </button>
            </form>
          </EnterpriseCard>

          <EnterpriseCard title="Task Submissions & Review Queue" subtitle="Review project deliverables and approve completion or request revisions.">
            {tasks.length === 0 ? (
              <EnterpriseEmptyState icon={ClipboardList} title="No Tasks Assigned" description="Tasks created on the left appear here with live submission status." />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {tasks.map((t) => (
                  <div key={t.id} className="kav-ent-card-soft" style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ color: '#fff', fontSize: '0.85rem' }}>{t.title}</strong>
                      <EnterpriseBadge tone={t.status === 'COMPLETED' ? 'emerald' : t.status === 'SUBMITTED' ? 'blue' : 'amber'}>{t.status}</EnterpriseBadge>
                    </div>
                    <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>
                      Assigned: {t.assigned_email || t.department || 'All'} • Due: {t.deadline_at || 'N/A'} • Priority: {t.priority}
                    </div>
                    {t.submission_url && (
                      <a href={t.submission_url} target="_blank" rel="noreferrer" style={{ fontSize: '0.75rem', color: '#6ee7b7' }}>
                        Submitted Link: {t.submission_url}
                      </a>
                    )}
                    {t.deliverable_note && <div style={{ fontSize: '0.73rem', color: '#cbd5e1' }}>Note: {t.deliverable_note}</div>}
                    <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                      <input
                        className="kav-ent-input"
                        placeholder="Admin review feedback..."
                        value={taskReviewDraft[t.id] ?? t.admin_feedback ?? ''}
                        onChange={(e) => setTaskReviewDraft((p) => ({ ...p, [t.id]: e.target.value }))}
                      />
                      <button disabled={busy} type="button" onClick={() => handleReviewTask(t.id, 'COMPLETED')} className="kav-ent-btn kav-ent-btn-emerald" style={{ fontSize: '0.72rem', whiteSpace: 'nowrap' }}>
                        <CheckCircle2 size={12} /> Complete
                      </button>
                      <button disabled={busy} type="button" onClick={() => handleReviewTask(t.id, 'REVISIONS_REQUIRED')} className="kav-ent-btn kav-ent-btn-danger" style={{ fontSize: '0.72rem', whiteSpace: 'nowrap' }}>
                        Revisions
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </EnterpriseCard>
        </div>
      )}

      {/* TAB 4: COMPANY ANNOUNCEMENTS */}
      {subTab === 'announcements' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 1fr) minmax(360px, 1.3fr)', gap: '1rem', alignItems: 'start' }}>
          <EnterpriseCard title="Publish Company Announcement" subtitle="Target all employees, a specific department, or selected employee emails.">
            <form onSubmit={handlePublishAnnouncement} style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
              <EnterpriseField label="Announcement Title *">
                <input required className="kav-ent-input" value={announceForm.title} onChange={(e) => setAnnounceForm((p) => ({ ...p, title: e.target.value }))} />
              </EnterpriseField>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                <EnterpriseField label="Category">
                  <select className="kav-ent-select" value={announceForm.category} onChange={(e) => setAnnounceForm((p) => ({ ...p, category: e.target.value }))}>
                    <option value="GENERAL">General Notice</option>
                    <option value="TRAINING">Training Update</option>
                    <option value="PROJECT">Project Announcement</option>
                    <option value="URGENT">Important Notice</option>
                  </select>
                </EnterpriseField>
                <EnterpriseField label="Target Audience">
                  <select className="kav-ent-select" value={announceForm.audienceType} onChange={(e) => setAnnounceForm((p) => ({ ...p, audienceType: e.target.value }))}>
                    <option value="ALL">All Employees</option>
                    <option value="DEPARTMENT">Specific Department</option>
                    <option value="SELECTED">Selected Emails</option>
                  </select>
                </EnterpriseField>
              </div>
              {announceForm.audienceType !== 'ALL' && (
                <EnterpriseField label={announceForm.audienceType === 'DEPARTMENT' ? 'Department Name' : 'Comma-separated Employee Emails'}>
                  <input className="kav-ent-input" value={announceForm.audienceTarget} onChange={(e) => setAnnounceForm((p) => ({ ...p, audienceTarget: e.target.value }))} />
                </EnterpriseField>
              )}
              <EnterpriseField label="Announcement Message *">
                <textarea required rows={3} className="kav-ent-textarea" value={announceForm.content} onChange={(e) => setAnnounceForm((p) => ({ ...p, content: e.target.value }))} />
              </EnterpriseField>
              <button disabled={busy} type="submit" className="kav-ent-btn kav-ent-btn-primary">
                <Megaphone size={14} /> Publish Notice & Alert Employees
              </button>
            </form>
          </EnterpriseCard>

          <EnterpriseCard title="Published Announcements Archive" subtitle="Delivered to targeted employees inside Notifications.">
            {announcements.length === 0 ? (
              <EnterpriseEmptyState icon={Megaphone} title="No Announcements Yet" description="Company-wide notices published here notify employees immediately." />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {announcements.map((a) => (
                  <div key={a.id} className="kav-ent-card-soft" style={{ fontSize: '0.8rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ color: '#fff' }}>{a.title}</strong>
                      <EnterpriseBadge tone="blue">{a.category} • {a.audience_type}</EnterpriseBadge>
                    </div>
                    <div style={{ color: '#cbd5e1', marginTop: '0.35rem', whiteSpace: 'pre-line' }}>{a.content}</div>
                  </div>
                ))}
              </div>
            )}
          </EnterpriseCard>
        </div>
      )}
    </div>
  );
}
