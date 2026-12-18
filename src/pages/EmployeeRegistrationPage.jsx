import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Code2,
  FileText,
  GraduationCap,
  Lock,
  MailCheck,
  Save,
  Send,
  ShieldCheck,
  Upload,
  User
} from 'lucide-react';
import { apiRequest, setAuthToken } from '../utils/apiClient';
import {
  clearCachedRegistrationToken,
  getCachedRegistrationToken,
  sendOtpDispatch,
  verifyOtpCode
} from '../utils/otpService';

const SECTIONS = [
  { id: 'personal', label: '1. Personal Info', icon: User },
  { id: 'education', label: '2. Education', icon: GraduationCap },
  { id: 'experience', label: '3. Experience', icon: Briefcase },
  { id: 'skills', label: '4. Tech Skills', icon: Code2 },
  { id: 'portfolio', label: '5. Portfolio & Docs', icon: FileText },
  { id: 'preferences', label: '6. Role & Consent', icon: ShieldCheck }
];

const INITIAL_FORM = {
  fullName: '',
  dob: '',
  gender: '',
  mobileNumber: '',
  whatsappNumber: '',
  currentAddress: '',
  permanentAddress: '',
  city: '',
  state: '',
  emergencyContact: '',
  highestQualification: '',
  collegeUniversity: '',
  degreeSpecialization: '',
  graduationYear: '',
  previousEducation: '',
  academicAchievements: '',
  certifications: '',
  relevantCourses: '',
  isFresher: true,
  previousWorkExperience: '',
  previousCompany: '',
  jobPosition: '',
  experienceDuration: '',
  internshipDetails: '',
  professionalAchievements: '',
  programmingLanguages: '',
  frontendSkills: '',
  backendSkills: '',
  databaseSkills: '',
  aiMlSkills: '',
  cybersecuritySkills: '',
  cloudSkills: '',
  otherSkills: '',
  projectsCompleted: '',
  projectDemoLinksText: '',
  portfolioUrl: '',
  githubUrl: '',
  linkedinUrl: '',
  preferredDepartment: 'Engineering',
  preferredJobRole: '',
  expectedSalaryInr: '',
  availability: 'Immediate',
  employmentType: 'FULL_TIME',
  workMode: 'REMOTE',
  personalIntro: '',
  whyJoinKarvan: '',
  consentAccepted: false,
  declarationAccepted: false
};

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export default function EmployeeRegistrationPage({ onNavigate, onSessionChange }) {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [activeTab, setActiveTab] = useState('personal');
  const [form, setForm] = useState(INITIAL_FORM);
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [resumePdf, setResumePdf] = useState(null);
  const [extraDocuments, setExtraDocuments] = useState([]);
  const [existingApp, setExistingApp] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Quick inline OTP verification state if applicant isn't signed in yet
  const [authEmail, setAuthEmail] = useState('');
  const [authName, setAuthName] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authMode, setAuthMode] = useState('register'); // 'register' | 'login'
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  const loadExistingPortal = async () => {
    try {
      const me = await apiRequest('/api/auth/me');
      if (me?.user) {
        setUser(me.user);
        setForm((prev) => ({ ...prev, fullName: prev.fullName || me.user.name || '' }));
        const portal = await apiRequest('/api/recruitment/portal').catch(() => null);
        if (portal?.application) {
          const a = portal.application;
          setExistingApp(a);
          setForm({
            fullName: a.full_name || me.user.name || '',
            dob: a.dob || '',
            gender: a.gender || '',
            mobileNumber: a.mobile_number || '',
            whatsappNumber: a.whatsapp_number || '',
            currentAddress: a.current_address || '',
            permanentAddress: a.permanent_address || '',
            city: a.city || '',
            state: a.state || '',
            emergencyContact: a.emergency_contact || '',
            highestQualification: a.education?.highest_qualification || '',
            collegeUniversity: a.education?.college_university || '',
            degreeSpecialization: a.education?.degree_specialization || '',
            graduationYear: a.education?.graduation_year || '',
            previousEducation: a.education?.previous_education || '',
            academicAchievements: a.education?.academic_achievements || '',
            certifications: a.education?.certifications || '',
            relevantCourses: a.education?.relevant_courses || '',
            isFresher: a.experience ? Boolean(a.experience.is_fresher) : true,
            previousWorkExperience: a.experience?.previous_work_experience || '',
            previousCompany: a.experience?.previous_company || '',
            jobPosition: a.experience?.job_position || '',
            experienceDuration: a.experience?.experience_duration || '',
            internshipDetails: a.experience?.internship_details || '',
            professionalAchievements: a.experience?.professional_achievements || '',
            programmingLanguages: a.skills?.programming_languages || '',
            frontendSkills: a.skills?.frontend_skills || '',
            backendSkills: a.skills?.backend_skills || '',
            databaseSkills: a.skills?.database_skills || '',
            aiMlSkills: a.skills?.ai_ml_skills || '',
            cybersecuritySkills: a.skills?.cybersecurity_skills || '',
            cloudSkills: a.skills?.cloud_skills || '',
            otherSkills: a.skills?.other_skills || '',
            projectsCompleted: a.projects?.projects_completed || '',
            projectDemoLinksText: (a.projects?.projectDemoLinks || []).join('\n'),
            portfolioUrl: a.portfolio_url || '',
            githubUrl: a.github_url || '',
            linkedinUrl: a.linkedin_url || '',
            preferredDepartment: a.preferred_department || 'Engineering',
            preferredJobRole: a.preferred_job_role || '',
            expectedSalaryInr: a.expected_salary_inr ? String(a.expected_salary_inr) : '',
            availability: a.availability || 'Immediate',
            employmentType: a.employment_type || 'FULL_TIME',
            workMode: a.work_mode || 'REMOTE',
            personalIntro: a.personal_intro || '',
            whyJoinKarvan: a.why_join_karvan || '',
            consentAccepted: Boolean(a.consent_accepted),
            declarationAccepted: Boolean(a.declaration_accepted)
          });
        }
      }
    } finally {
      setAuthChecking(false);
    }
  };

  useEffect(() => {
    loadExistingPortal();
  }, []);

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const purpose = authMode === 'login' ? 'login' : 'register';
      const res = await sendOtpDispatch({
        email: authEmail,
        userName: authName || 'Applicant',
        purpose
      });
      if (!res.success) {
        setError(res.error || 'Could not send verification OTP.');
        return;
      }
      setOtpSent(true);
      setMessage(res.message || 'A 6-digit OTP verification code has been sent to your email.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const cleanEmail = String(authEmail || '').trim().toLowerCase();
      const purpose = authMode === 'login' ? 'login' : 'register';

      let cachedVerifToken = purpose === 'register' ? getCachedRegistrationToken(cleanEmail, otpCode) : '';
      let res = null;

      if (!cachedVerifToken) {
        res = await verifyOtpCode({
          email: cleanEmail,
          code: otpCode,
          purpose
        });
        if (!res.success) {
          setError(res.error || 'Invalid or expired verification code.');
          return;
        }
        cachedVerifToken = res.verificationToken || '';
      }

      if (purpose === 'register' && cachedVerifToken) {
        try {
          const regRes = await apiRequest('/api/auth/register', {
            method: 'POST',
            body: JSON.stringify({
              name: authName.trim() || cleanEmail.split('@')[0],
              email: cleanEmail,
              phone: '+91 9000000000',
              ...(authPassword.length >= 6 ? { password: authPassword } : {}),
              verificationToken: cachedVerifToken,
              role: 'customer'
            })
          });
          clearCachedRegistrationToken(cleanEmail);
          if (regRes.token) setAuthToken(regRes.token);
          if (onSessionChange && regRes.user) onSessionChange(regRes.user);
        } catch (regErr) {
          if (regErr.status === 409) {
            setError('An account with this email already exists. Switch to Existing Account Sign-In below to verify via login OTP.');
            setAuthMode('login');
            setOtpSent(false);
            setOtpCode('');
            return;
          }
          throw regErr;
        }
      } else if (res) {
        if (res.token) setAuthToken(res.token);
        if (onSessionChange && res.user) onSessionChange(res.user);
      }

      setMessage('Email verified! You may now complete and save your KARVAN employment application.');
      await loadExistingPortal();
    } catch (err) {
      setError(err.message || 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Profile photograph must be PNG, JPEG, or WEBP.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Profile photograph exceeds 5 MB maximum.');
      return;
    }
    const dataUrl = await readFileAsDataUrl(file);
    setProfilePhoto({ name: file.name, dataUrl });
  };

  const handleResumeUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Resume upload must be a valid PDF file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Resume PDF exceeds 10 MB maximum.');
      return;
    }
    const dataUrl = await readFileAsDataUrl(file);
    setResumePdf({ name: file.name, dataUrl });
  };

  const handleExtraDocsUpload = async (e, docType = 'SUPPORTING_DOC') => {
    const files = Array.from(e.target.files || []).slice(0, 4);
    if (!files.length) return;
    setError('');
    const list = [];
    for (const f of files) {
      if (f.size > 8 * 1024 * 1024) {
        setError(`${f.name} exceeds 8 MB maximum.`);
        return;
      }
      const dataUrl = await readFileAsDataUrl(f);
      list.push({ name: f.name, docType, dataUrl });
    }
    setExtraDocuments((prev) => [...prev, ...list].slice(0, 8));
  };

  const buildPayload = () => ({
    ...form,
    projectDemoLinks: String(form.projectDemoLinksText || '')
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean),
    profilePhoto,
    resumePdf,
    extraDocuments
  });

  const handleSave = async (submitFinal) => {
    setError('');
    setMessage('');
    if (submitFinal) {
      if (!String(form.fullName || '').trim() || !String(form.mobileNumber || '').trim()) {
        setError('Full legal name and mobile number are required in Personal Info.');
        setActiveTab('personal');
        return;
      }
      if (!String(form.highestQualification || '').trim() || !String(form.collegeUniversity || '').trim()) {
        setError('Highest qualification and college/university are required in Education.');
        setActiveTab('education');
        return;
      }
      if (!String(form.preferredJobRole || '').trim()) {
        setError('Preferred position applied for is required in Preferences.');
        setActiveTab('preferences');
        return;
      }
      if (!form.consentAccepted || !form.declarationAccepted) {
        setError('You must accept both the Privacy Policy Notice and Accuracy Declaration before submitting.');
        setActiveTab('preferences');
        return;
      }
    }
    setBusy(true);
    try {
      const endpoint = submitFinal ? '/api/recruitment/applications/submit' : '/api/recruitment/applications/draft';
      const res = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(buildPayload())
      });
      if (!res?.success || !res?.application?.id) {
        throw new Error(res?.error || 'Backend did not confirm application persistence.');
      }
      setExistingApp(res.application);
      setProfilePhoto(null);
      setResumePdf(null);
      setExtraDocuments([]);
      setMessage(
        submitFinal
          ? `Official Application Submitted! Application ID: ${res.application.id} — Status: Application Received (PENDING REVIEW). Track your progress in Candidate Portal.`
          : (res.message || 'Draft saved securely.')
      );
    } catch (err) {
      setError(err.message || 'Unable to process application.');
    } finally {
      setBusy(false);
    }
  };

  const inputCls = 'kav-ent-input';
  const labelCls = 'kav-ent-label';

  if (authChecking) {
    return (
      <div className="kav-ent-compat min-h-screen bg-slate-950 flex items-center justify-center pt-20">
        <div className="text-sm font-semibold text-slate-300">Loading KARVAN Employee Registration Portal...</div>
      </div>
    );
  }

  return (
    <div className="kav-ent-compat min-h-screen bg-slate-950 pt-24 pb-16 px-4 sm:px-6 lg:px-8 text-slate-900">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 shadow-lg mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs uppercase tracking-widest text-blue-300 font-bold mb-1">KARVAN Enterprise Recruitment System</div>
            <h1 className="text-2xl sm:text-3xl font-extrabold">Employee Registration & Career Application</h1>
            <p className="text-sm text-slate-300 mt-1">
              Submit verified credentials, resume, portfolio & declarations. Save drafts anytime; once approved, unlock exams & live video interviews.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {existingApp && (
              <button
                type="button"
                onClick={() => onNavigate?.('/recruitment-portal')}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white"
              >
                Open Candidate Portal ({existingApp.id})
              </button>
            )}
          </div>
        </div>

        {/* Auth Gate Banner if Not Signed In */}
        {!user ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2.5 rounded-xl bg-blue-50 text-blue-700">
                <MailCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">Step 0: Verify Your Email Address to Continue</h2>
                <p className="text-xs text-slate-600">
                  Every KARVAN candidate application is tied to a verified email account so you can save drafts, take timed exams, and join live video interviews securely.
                </p>
              </div>
            </div>

            {error && <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">{error}</div>}
            {message && <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">{message}</div>}

            {!otpSent ? (
              <form onSubmit={handleSendOtp} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div>
                  <label className={labelCls}>Full Legal Name</label>
                  <input required value={authName} onChange={(e) => setAuthName(e.target.value)} className={inputCls} placeholder="e.g. Aarav Nair" />
                </div>
                <div>
                  <label className={labelCls}>Verified Email Address</label>
                  <input required type="email" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} className={inputCls} placeholder="applicant@example.com" />
                </div>
                {authMode === 'register' && (
                  <div>
                    <label className={labelCls}>Account Password (min 6 chars)</label>
                    <input type="password" minLength={6} value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} className={inputCls} placeholder="Optional login password" />
                  </div>
                )}
                <button disabled={busy} type="submit" className="px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold">
                  {busy ? 'Sending OTP...' : 'Send Email Verification OTP'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div>
                  <label className={labelCls}>Email Address</label>
                  <div className="flex gap-2">
                    <input disabled value={authEmail} className={`${inputCls} bg-slate-100`} />
                    <button type="button" onClick={() => { setOtpSent(false); setOtpCode(''); setError(''); }} className="px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 shrink-0">
                      Change
                    </button>
                  </div>
                </div>
                <div>
                  <label className={labelCls}>6-Digit Email OTP</label>
                  <input required maxLength={6} value={otpCode} onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))} className={inputCls} placeholder="Enter 6-digit OTP" />
                </div>
                <button disabled={busy} type="submit" className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold">
                  {busy ? 'Verifying...' : 'Verify OTP & Unlock Application'}
                </button>
              </form>
            )}

            <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>{authMode === 'register' ? 'Already have a registered KARVAN account?' : 'Applying as a brand new candidate?'}</span>
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => { setAuthMode(authMode === 'register' ? 'login' : 'register'); setOtpSent(false); setOtpCode(''); setError(''); }} className="font-bold text-blue-700 hover:underline">
                  {authMode === 'register' ? 'Verify Existing Account Instead' : 'New Candidate Registration OTP'}
                </button>
                <button type="button" onClick={() => onNavigate?.('/login')} className="font-bold text-slate-700 hover:underline">
                  Password Sign In
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            {/* Existing Submission Status Banner */}
            {existingApp && !existingApp.is_draft && (
              <div className="px-6 py-4 bg-blue-50 border-b border-blue-200 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-blue-900">
                  <strong>Application ID: {existingApp.id}</strong> — Current Status:{' '}
                  <span className="px-2 py-0.5 rounded bg-blue-700 text-white font-bold">{existingApp.status}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate?.('/recruitment-portal')}
                  className="text-xs font-bold text-blue-700 hover:underline"
                >
                  Track Progress & Exams in Candidate Portal &rarr;
                </button>
              </div>
            )}

            {/* Section Stepper */}
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 flex flex-wrap gap-2">
              {SECTIONS.map((s) => {
                const Icon = s.icon;
                const active = activeTab === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveTab(s.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                      active ? 'bg-slate-900 text-white shadow-sm' : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {s.label}
                  </button>
                );
              })}
            </div>

            {error && <div className="mx-6 mt-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">{error}</div>}
            {message && (
              <div className="mx-6 mt-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" /> {message}
              </div>
            )}

            <div className="p-6 sm:p-8 space-y-6">
              {activeTab === 'personal' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Full Legal Name *</label>
                    <input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Verified Email Address</label>
                    <input disabled value={user.email} className={`${inputCls} bg-slate-100 text-slate-600`} />
                  </div>
                  <div>
                    <label className={labelCls}>Profile Photograph (PNG/JPG/WEBP, Max 5MB)</label>
                    <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer text-xs font-semibold text-slate-700">
                      <Upload className="w-4 h-4 text-blue-600" />
                      <span>{profilePhoto ? `Selected: ${profilePhoto.name}` : existingApp?.profile_photo_doc_id ? 'Photo on file (click to replace)' : 'Upload Profile Photo'}</span>
                      <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handlePhotoUpload} />
                    </label>
                  </div>
                  <div>
                    <label className={labelCls}>Date of Birth</label>
                    <input type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Gender (Optional)</label>
                    <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className={inputCls}>
                      <option value="">Prefer not to say</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Non-Binary">Non-Binary</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Mobile Number *</label>
                    <input value={form.mobileNumber} onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })} className={inputCls} placeholder="+91 98765 43210" />
                  </div>
                  <div>
                    <label className={labelCls}>WhatsApp Number</label>
                    <input value={form.whatsappNumber} onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })} className={inputCls} placeholder="+91 98765 43210" />
                  </div>
                  <div>
                    <label className={labelCls}>Emergency Contact Name & Phone</label>
                    <input value={form.emergencyContact} onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })} className={inputCls} />
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelCls}>Current Residential Address</label>
                    <input value={form.currentAddress} onChange={(e) => setForm({ ...form, currentAddress: e.target.value })} className={inputCls} />
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelCls}>Permanent Address</label>
                    <input value={form.permanentAddress} onChange={(e) => setForm({ ...form, permanentAddress: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>City</label>
                    <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>State</label>
                    <input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className={inputCls} />
                  </div>
                </div>
              )}

              {activeTab === 'education' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Highest Qualification</label>
                    <input value={form.highestQualification} onChange={(e) => setForm({ ...form, highestQualification: e.target.value })} className={inputCls} placeholder="B.Tech / M.Tech / MCA / B.Sc" />
                  </div>
                  <div>
                    <label className={labelCls}>College / University Name</label>
                    <input value={form.collegeUniversity} onChange={(e) => setForm({ ...form, collegeUniversity: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Degree & Specialization</label>
                    <input value={form.degreeSpecialization} onChange={(e) => setForm({ ...form, degreeSpecialization: e.target.value })} className={inputCls} placeholder="Computer Science & Engineering" />
                  </div>
                  <div>
                    <label className={labelCls}>Current Academic Year / Graduation Year</label>
                    <input value={form.graduationYear} onChange={(e) => setForm({ ...form, graduationYear: e.target.value })} className={inputCls} placeholder="2025 / Final Year" />
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelCls}>Previous Education (10th / 12th / Diploma)</label>
                    <textarea rows={2} value={form.previousEducation} onChange={(e) => setForm({ ...form, previousEducation: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Academic Achievements & Honors</label>
                    <textarea rows={2} value={form.academicAchievements} onChange={(e) => setForm({ ...form, academicAchievements: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Certifications & Relevant Courses</label>
                    <textarea rows={2} value={form.certifications} onChange={(e) => setForm({ ...form, certifications: e.target.value })} className={inputCls} />
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelCls}>Academic Marksheets / Certificates (Optional PDF/PNG/JPG)</label>
                    <input type="file" multiple accept=".pdf,image/png,image/jpeg" onChange={(e) => handleExtraDocsUpload(e, 'ACADEMIC_DOC')} className="text-xs text-slate-700" />
                  </div>
                </div>
              )}

              {activeTab === 'experience' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-xs font-bold text-slate-700">Experience Level:</span>
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, isFresher: true })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold ${form.isFresher ? 'bg-blue-700 text-white' : 'bg-white border border-slate-300 text-slate-700'}`}
                    >
                      Fresher / Student
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, isFresher: false })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold ${!form.isFresher ? 'bg-blue-700 text-white' : 'bg-white border border-slate-300 text-slate-700'}`}
                    >
                      Experienced Professional
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className={labelCls}>Previous Company / Organization</label>
                      <input value={form.previousCompany} onChange={(e) => setForm({ ...form, previousCompany: e.target.value })} className={inputCls} />
                    </div>
                    <div>
                      <label className={labelCls}>Job Position / Title</label>
                      <input value={form.jobPosition} onChange={(e) => setForm({ ...form, jobPosition: e.target.value })} className={inputCls} />
                    </div>
                    <div>
                      <label className={labelCls}>Experience Duration</label>
                      <input value={form.experienceDuration} onChange={(e) => setForm({ ...form, experienceDuration: e.target.value })} className={inputCls} placeholder="e.g. 2.5 Years / 6 Months" />
                    </div>
                    <div>
                      <label className={labelCls}>Previous Work Summary</label>
                      <input value={form.previousWorkExperience} onChange={(e) => setForm({ ...form, previousWorkExperience: e.target.value })} className={inputCls} />
                    </div>
                    <div className="md:col-span-2">
                      <label className={labelCls}>Internship Details</label>
                      <textarea rows={2} value={form.internshipDetails} onChange={(e) => setForm({ ...form, internshipDetails: e.target.value })} className={inputCls} />
                    </div>
                    <div className="md:col-span-2">
                      <label className={labelCls}>Professional Achievements & Production Impact</label>
                      <textarea rows={2} value={form.professionalAchievements} onChange={(e) => setForm({ ...form, professionalAchievements: e.target.value })} className={inputCls} />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'skills' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Programming Languages</label>
                    <input value={form.programmingLanguages} onChange={(e) => setForm({ ...form, programmingLanguages: e.target.value })} className={inputCls} placeholder="JavaScript, TypeScript, Python, Java" />
                  </div>
                  <div>
                    <label className={labelCls}>Frontend Development</label>
                    <input value={form.frontendSkills} onChange={(e) => setForm({ ...form, frontendSkills: e.target.value })} className={inputCls} placeholder="React, Next.js, Tailwind CSS" />
                  </div>
                  <div>
                    <label className={labelCls}>Backend Development</label>
                    <input value={form.backendSkills} onChange={(e) => setForm({ ...form, backendSkills: e.target.value })} className={inputCls} placeholder="Node.js, Express, FastAPI, REST/WS" />
                  </div>
                  <div>
                    <label className={labelCls}>Database Technologies</label>
                    <input value={form.databaseSkills} onChange={(e) => setForm({ ...form, databaseSkills: e.target.value })} className={inputCls} placeholder="PostgreSQL, SQLite, Redis, MongoDB" />
                  </div>
                  <div>
                    <label className={labelCls}>AI & Machine Learning</label>
                    <input value={form.aiMlSkills} onChange={(e) => setForm({ ...form, aiMlSkills: e.target.value })} className={inputCls} placeholder="LLMs, RAG, PyTorch, LangGraph" />
                  </div>
                  <div>
                    <label className={labelCls}>Cybersecurity</label>
                    <input value={form.cybersecuritySkills} onChange={(e) => setForm({ ...form, cybersecuritySkills: e.target.value })} className={inputCls} placeholder="OWASP, RBAC, TLS, AppSec" />
                  </div>
                  <div>
                    <label className={labelCls}>Cloud Technologies</label>
                    <input value={form.cloudSkills} onChange={(e) => setForm({ ...form, cloudSkills: e.target.value })} className={inputCls} placeholder="AWS, Docker, Kubernetes, CI/CD" />
                  </div>
                  <div>
                    <label className={labelCls}>Other Technical Skills</label>
                    <input value={form.otherSkills} onChange={(e) => setForm({ ...form, otherSkills: e.target.value })} className={inputCls} placeholder="WebRTC, UI/UX Systems, Testing" />
                  </div>
                </div>
              )}

              {activeTab === 'portfolio' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Portfolio Website URL (https://...)</label>
                    <input value={form.portfolioUrl} onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })} className={inputCls} placeholder="https://portfolio.example.com" />
                  </div>
                  <div>
                    <label className={labelCls}>GitHub Profile URL (https://...)</label>
                    <input value={form.githubUrl} onChange={(e) => setForm({ ...form, githubUrl: e.target.value })} className={inputCls} placeholder="https://github.com/username" />
                  </div>
                  <div>
                    <label className={labelCls}>LinkedIn Profile URL (https://...)</label>
                    <input value={form.linkedinUrl} onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })} className={inputCls} placeholder="https://linkedin.com/in/username" />
                  </div>
                  <div>
                    <label className={labelCls}>Resume Upload (Strict PDF, Max 10MB)</label>
                    <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-blue-300 bg-blue-50/50 hover:bg-blue-50 cursor-pointer text-xs font-semibold text-blue-900">
                      <Upload className="w-4 h-4 text-blue-600" />
                      <span>{resumePdf ? `Selected: ${resumePdf.name}` : 'Select Resume PDF File'}</span>
                      <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={handleResumeUpload} />
                    </label>
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelCls}>Projects Completed & Key Architecture Details</label>
                    <textarea rows={3} value={form.projectsCompleted} onChange={(e) => setForm({ ...form, projectsCompleted: e.target.value })} className={inputCls} />
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelCls}>Project Demonstration Links (one https:// URL per line)</label>
                    <textarea rows={2} value={form.projectDemoLinksText} onChange={(e) => setForm({ ...form, projectDemoLinksText: e.target.value })} className={inputCls} />
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelCls}>Project Screenshots / Certificates / Supporting Documents</label>
                    <input type="file" multiple accept=".pdf,image/png,image/jpeg,image/webp" onChange={(e) => handleExtraDocsUpload(e, 'CERTIFICATE_OR_PROJECT')} className="text-xs text-slate-700" />
                    {extraDocuments.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {extraDocuments.map((d, idx) => (
                          <span key={idx} className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-medium text-slate-700">
                            {d.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'preferences' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className={labelCls}>Interested Department *</label>
                      <select value={form.preferredDepartment} onChange={(e) => setForm({ ...form, preferredDepartment: e.target.value })} className={inputCls}>
                        <option value="Engineering">Engineering</option>
                        <option value="AI Research">AI Research</option>
                        <option value="Cybersecurity">Cybersecurity</option>
                        <option value="Design & UI/UX">Design & UI/UX</option>
                        <option value="Operations">Operations</option>
                        <option value="Sales & Growth">Sales & Growth</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Preferred Job Role *</label>
                      <input value={form.preferredJobRole} onChange={(e) => setForm({ ...form, preferredJobRole: e.target.value })} className={inputCls} placeholder="e.g. Full-Stack Software Engineer" />
                    </div>
                    <div>
                      <label className={labelCls}>Expected Annual Compensation (INR)</label>
                      <input type="number" min="0" value={form.expectedSalaryInr} onChange={(e) => setForm({ ...form, expectedSalaryInr: e.target.value })} className={inputCls} placeholder="850000" />
                    </div>
                    <div>
                      <label className={labelCls}>Joining Availability</label>
                      <input value={form.availability} onChange={(e) => setForm({ ...form, availability: e.target.value })} className={inputCls} placeholder="Immediate / 15 Days / 30 Days" />
                    </div>
                    <div>
                      <label className={labelCls}>Employment Engagement Type</label>
                      <select value={form.employmentType} onChange={(e) => setForm({ ...form, employmentType: e.target.value })} className={inputCls}>
                        <option value="FULL_TIME">Full-Time</option>
                        <option value="PART_TIME">Part-Time</option>
                        <option value="INTERNSHIP">Internship</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Work Location Preference</label>
                      <select value={form.workMode} onChange={(e) => setForm({ ...form, workMode: e.target.value })} className={inputCls}>
                        <option value="REMOTE">Remote</option>
                        <option value="OFFICE">Office-Based</option>
                        <option value="HYBRID">Hybrid</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className={labelCls}>Personal Introduction</label>
                    <textarea rows={2} value={form.personalIntro} onChange={(e) => setForm({ ...form, personalIntro: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Why Do You Want to Join KARVAN?</label>
                    <textarea rows={2} value={form.whyJoinKarvan} onChange={(e) => setForm({ ...form, whyJoinKarvan: e.target.value })} className={inputCls} />
                  </div>

                  {/* Mandatory Privacy Notice & Accuracy Declaration */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs text-slate-700">
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-blue-700" /> Privacy Notice & Candidate Declaration
                    </div>
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.consentAccepted}
                        onChange={(e) => setForm({ ...form, consentAccepted: e.target.checked })}
                        className="mt-0.5 rounded border-slate-300"
                      />
                      <span>
                        I consent to KARVAN securely processing and storing my submitted application documents privately for recruitment verification, mock examination, and live interview evaluation.
                      </span>
                    </label>
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.declarationAccepted}
                        onChange={(e) => setForm({ ...form, declarationAccepted: e.target.checked })}
                        className="mt-0.5 rounded border-slate-300"
                      />
                      <span>
                        I solemnly declare that all personal, educational, experience, and project information submitted in this application is truthful and accurate.
                      </span>
                    </label>
                  </div>
                </div>
              )}

              {/* Persistent Save & Submit Action Bar */}
              <div className="pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSave(false)}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center gap-2"
                >
                  <Save className="w-4 h-4 text-slate-600" /> Save Draft for Later
                </button>

                <div className="flex items-center gap-3">
                  {activeTab !== 'preferences' && (
                    <button
                      type="button"
                      onClick={() => {
                        const idx = SECTIONS.findIndex((s) => s.id === activeTab);
                        if (idx >= 0 && idx < SECTIONS.length - 1) setActiveTab(SECTIONS[idx + 1].id);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
                    >
                      Next Section &rarr;
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSave(true)}
                    className="px-6 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold flex items-center gap-2 shadow-sm"
                  >
                    <Send className="w-4 h-4" /> {busy ? 'Submitting...' : 'Submit Official Application'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
