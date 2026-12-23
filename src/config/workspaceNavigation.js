/**
 * ============================================================================
 * KAVRON ENTERPRISE WORKSPACE NAVIGATION REGISTRY
 * ----------------------------------------------------------------------------
 * Standard real-world SaaS domain architecture:
 * Instead of mixing 20+ unrelated tabs in one bar, every capability is grouped
 * under its business department with consistent semantic color coding,
 * plain-English summaries, and step-by-step operator guides.
 * ============================================================================
 */

export const DOMAIN_THEMES = {
  finance: {
    key: 'finance',
    name: 'Executive & Finance',
    accent: '#10b981',
    accentSoft: 'rgba(16, 185, 129, 0.14)',
    border: 'rgba(16, 185, 129, 0.42)',
    bannerBg: 'linear-gradient(135deg, rgba(16, 185, 129, 0.14) 0%, rgba(11, 18, 32, 0.96) 65%)',
    text: '#6ee7b7'
  },
  ai: {
    key: 'ai',
    name: 'AI & Company OS',
    accent: '#a855f7',
    accentSoft: 'rgba(168, 85, 247, 0.14)',
    border: 'rgba(168, 85, 247, 0.42)',
    bannerBg: 'linear-gradient(135deg, rgba(168, 85, 247, 0.15) 0%, rgba(11, 18, 32, 0.96) 65%)',
    text: '#d8b4fe'
  },
  delivery: {
    key: 'delivery',
    name: 'Projects & Client Work',
    accent: '#3b82f6',
    accentSoft: 'rgba(59, 130, 246, 0.15)',
    border: 'rgba(59, 130, 246, 0.45)',
    bannerBg: 'linear-gradient(135deg, rgba(37, 99, 235, 0.18) 0%, rgba(11, 18, 32, 0.96) 65%)',
    text: '#93c5fd'
  },
  people: {
    key: 'people',
    name: 'People, Staff & Clients',
    accent: '#22d3ee',
    accentSoft: 'rgba(34, 211, 238, 0.14)',
    border: 'rgba(34, 211, 238, 0.42)',
    bannerBg: 'linear-gradient(135deg, rgba(34, 211, 238, 0.14) 0%, rgba(11, 18, 32, 0.96) 65%)',
    text: '#67e8f9'
  },
  security: {
    key: 'security',
    name: 'Security & Governance',
    accent: '#f43f5e',
    accentSoft: 'rgba(244, 63, 94, 0.14)',
    border: 'rgba(244, 63, 94, 0.42)',
    bannerBg: 'linear-gradient(135deg, rgba(244, 63, 94, 0.14) 0%, rgba(11, 18, 32, 0.96) 65%)',
    text: '#fda4af'
  }
};

/**
 * Builds grouped Admin Console navigation from live badge counters.
 * Preserves every existing Admin section ID so zero features or routes break.
 */
export function getAdminNavigationGroups(counts = {}) {
  const {
    pendingPaymentsCount = 0,
    ordersCount = 0,
    enquiriesCount = 0,
    liveChatUnreadCount = 0,
    liveChatCount = 0,
    voiceCallsCount = 0,
    pendingWorkersCount = 0,
    allWorkersCount = 0,
    catalogCount = 0,
    clientsCount = 0
  } = counts;

  return [
    {
      id: 'exec-finance',
      title: '1. Executive & Finance',
      domain: 'finance',
      items: [
        {
          id: 'automation-hub',
          label: '24/7 AI Concierge & ML Automation',
          badge: 'Live AI',
          badgeTone: 'amber',
          shortDesc: 'Configure per-second/minute platform automations, 24/7 Customer AI Architect auto-responder, ML lead scoring & scheduled DB maintenance.',
          steps: ['Choose Founder Presence Mode (Auto when offline / Co-Pilot)', 'Inspect ML lead priority rankings & trigger full automation sweep']
        },
        {
          id: 'founder-os',
          label: 'Founder P&L, Runway & Compliance',
          shortDesc: 'CEO cockpit combining real collected cash vs contracted revenue, expenses, salaries, GST, pending approvals, and Indian regulatory checklists.',
          steps: ['Inspect cash vs net P&L cards', 'Approve or reject pending claims, leaves, POs & refunds', 'Manage salary disbursements, vendors & compliance statuses']
        },
        {
          id: 'company-growth',
          label: 'Company Growth, Shares & AI Advisor',
          badge: 'CEO Health',
          badgeTone: 'emerald',
          shortDesc: 'Dedicated company health dashboard showing projects taken vs going well vs rejected, net profit movement, 70/30 share index graphs, AI slow-growth advisor & AWS/Chatbot connectors.',
          steps: ['Check top Health Verdict & Share Index', 'Inspect Project Outcomes & 70/30 Equity graphs', 'Run AI Growth Architect or connect previous AWS chatbots']
        },
        {
          id: 'overview',
          label: 'Executive Revenue Overview',
          shortDesc: 'At-a-glance business health metrics, monthly cash collection, active order volume, and revenue breakdown.',
          steps: ['Track verified orders', 'Review quick KPIs across clients and revenue']
        },
        {
          id: 'lifecycle-payouts',
          label: '30 / 70 Employee Payouts',
          shortDesc: 'Enforces the KAVRON revenue split: 30% developer share on completed projects vs 70% company margin.',
          steps: ['Verify project delivery completion', 'Record developer UTR payout reference and receipt']
        },
        {
          id: 'payments',
          label: 'UPI Payment Verification',
          badge: pendingPaymentsCount > 0 ? `${pendingPaymentsCount} Pending` : null,
          badgeTone: pendingPaymentsCount > 0 ? 'amber' : 'neutral',
          shortDesc: 'Inspect client UPI references, verify actual settled transactions, and approve milestone unlocks.',
          steps: ['Cross-check UTR number in bank statement', 'Approve or flag payment verification requests']
        },
        {
          id: 'payment-security',
          label: 'Fraud & Screenshot Forensics',
          shortDesc: 'Automated forensic checks on uploaded payment evidence: EXIF inspection, duplicate UTR blockers, and suspicious risk alerts.',
          steps: ['Review risk score & extracted metadata', 'Reject tampered screenshots or confirm genuine gateway records']
        },
        {
          id: 'v2-controls',
          label: 'Entry Rules (₹1/₹100), Repos & Backups',
          shortDesc: 'Manage ₹1 project chat / ₹100 advanced consultancy settings, staff repo submissions, payout requests, and DB backups.',
          steps: ['Configure ₹1 / ₹100 consultancy packages', 'Review developer payout requests and trigger safe DB backups']
        },
        {
          id: 'rates',
          label: 'Catalog Pricing & Customizer',
          shortDesc: 'Control live service packages, hourly add-ons, and pricing tiers persisted straight to SQLite.',
          steps: ['Update package pricing in INR', 'Save to update the public pricing catalog immediately']
        }
      ]
    },
    {
      id: 'ai-company-os',
      title: '2. AI & Company OS',
      domain: 'ai',
      items: [
        {
          id: 'enterprise-os',
          label: 'Company OS (Depts, HR, ATS, DevOps)',
          shortDesc: 'Unified company operating system covering 13 departments, employee OKRs, job recruitment ATS, CI/CD DevOps, CRM leads & 10 AI agents.',
          steps: ['Select a department or sub-module tab', 'Create vacancies, OKRs, CI pipelines, CRM leads, or run multi-agent AI goals']
        },
        {
          id: 'enterprise-suite',
          label: 'AI Control Suite (22+ Tools & Locks)',
          shortDesc: 'Run enterprise AI generators, issue verified PDF invoices & refunds, publish token-gated client previews, agreements, tasks & security locks.',
          steps: ['Pick a sub-tab (AI Tools, Financials, Project Ops, HR, or Security Lock)', 'Select or quick-create a project workspace to manage previews and agreements']
        },
        {
          id: 'ai-studio',
          label: 'AI Studio & Services Hub',
          shortDesc: 'Administer client AI Studio service orders, assign specialist AI tasks to staff, and monitor model usage.',
          steps: ['Assign incoming AI Studio orders to specialists', 'Monitor deliverable completion and quality']
        },
        {
          id: 'lifecycle-analytics',
          label: 'Business Analytics & Charts',
          shortDesc: 'Visual project pipeline conversion rates, team utilization, and stage-by-stage completion intelligence.',
          steps: ['Inspect lead-to-project conversion metrics', 'Spot delivery bottlenecks across active projects']
        }
      ]
    },
    {
      id: 'projects-delivery',
      title: '3. Projects & Client Delivery',
      domain: 'delivery',
      items: [
        {
          id: 'lifecycle-enquiries',
          label: 'Project Enquiries & Quotes (Form 1)',
          shortDesc: 'Review new incoming client enquiries, inspect attachments, issue official price quotes, and unlock Form 2 milestones.',
          steps: ['Inspect client requirements', 'Send custom quote (advance + balance split) or request clarification']
        },
        {
          id: 'lifecycle-projects',
          label: 'Projects, Matching & Delivery',
          shortDesc: 'Assign verified developers using skill matching, track development progress, manage revisions, and finalize project sign-off.',
          steps: ['Run skill matching to find the best developer', 'Monitor tasks, deliverables & client approval state']
        },
        {
          id: 'orders',
          label: 'Project Orders Registry',
          badge: ordersCount > 0 ? String(ordersCount) : null,
          badgeTone: 'neutral',
          shortDesc: 'Master table of all website/software orders created through checkout or milestone contracts.',
          steps: ['Filter orders by status', 'Update order lifecycle state or verify settlement']
        },
        {
          id: 'templates',
          label: 'Live Demos & Link Manager',
          badge: catalogCount > 0 ? String(catalogCount) : null,
          badgeTone: 'neutral',
          shortDesc: 'Publish live client demo previews and showcase portfolio URLs visible on the Work page.',
          steps: ['Paste live Vercel/custom preview URLs', 'Edit categories or toggle demo visibility']
        },
        {
          id: 'live-chats',
          label: 'Direct Client Live Chats',
          badge: liveChatUnreadCount > 0 ? `${liveChatUnreadCount} Unread` : String(liveChatCount),
          badgeTone: liveChatUnreadCount > 0 ? 'rose' : 'neutral',
          shortDesc: 'Respond in real time to visitors and paying clients messaging through the live website widget.',
          steps: ['Open an unread thread on the left', 'Reply as Founder/Supervisor directly to the customer']
        },
        {
          id: 'voice-agent',
          label: 'AI Voice Agent Call Transcripts',
          badge: voiceCallsCount > 0 ? String(voiceCallsCount) : null,
          badgeTone: 'neutral',
          shortDesc: 'Inspect AI voice consultation call logs, intent detection, and structured conversation transcripts.',
          steps: ['Select a call log entry', 'Review detected intent and spoken turns']
        }
      ]
    },
    {
      id: 'people-teams',
      title: '4. People, Staff & Clients',
      domain: 'people',
      items: [
        {
          id: 'recruitment-system',
          label: 'Candidate Review, 1-Time Interview & Decisions',
          badge: 'Hiring',
          badgeTone: 'amber',
          shortDesc: '1) Approve candidate -> 2) Grant 1-time Live Interview link -> 3) Decide: Direct Employ, Send to Training, or Reject.',
          steps: ['Approve application & schedule 1-time interview', 'Decide Direct Work, Training Track, or Reject after interview']
        },
        {
          id: 'client-projects-sync',
          label: 'Client ₹1 Projects, Repos & Daily Updates',
          badge: 'Live Sync',
          badgeTone: 'blue',
          shortDesc: 'Verify client ₹1 payments, set GitHub Repo URLs, assign working employees, and edit or post live daily updates.',
          steps: ['Verify ₹1 UTR to unlock Client Project Dashboard', 'Attach GitHub Repo URL & edit/post daily updates with email notification']
        },
        {
          id: 'training-academy',
          label: 'Training Classes, Materials & Tasks',
          badge: 'Founder-Led',
          badgeTone: 'emerald',
          shortDesc: 'Share Zoom live class links, upload study resources, assign employee tasks, and post company announcements for selected employees.',
          steps: ['Publish Zoom classes & study materials', 'Assign tasks & company announcements']
        },
        {
          id: 'workers',
          label: 'Staff & Worker Approvals',
          badge: pendingWorkersCount > 0 ? `${pendingWorkersCount} Pending` : String(allWorkersCount),
          badgeTone: pendingWorkersCount > 0 ? 'amber' : 'neutral',
          shortDesc: 'Approve OTP-verified staff applications, issue Worker IDs, and manage active staff status.',
          steps: ['Review pending staff account requests', 'Approve or deactivate staff access']
        },
        {
          id: 'lifecycle-employees',
          label: 'Employees Directory',
          shortDesc: 'Manage registered engineering staff, hourly skills, availability status, and workload allocation.',
          steps: ['Add new employee skill profiles', 'Check current capacity before assigning projects']
        },
        {
          id: 'clients',
          label: 'Clients & Login Activity',
          badge: clientsCount > 0 ? String(clientsCount) : null,
          badgeTone: 'neutral',
          shortDesc: 'Monitor registered client accounts, verification status, login timestamps, and role assignments.',
          steps: ['Search clients by email or company', 'Verify active status and last authentication session']
        },
        {
          id: 'leads',
          label: 'Website Contact Leads',
          badge: enquiriesCount > 0 ? String(enquiriesCount) : null,
          badgeTone: 'neutral',
          shortDesc: 'General contact form submissions and inquiry leads awaiting follow-up from sales or founders.',
          steps: ['Read inquiry details', 'Update lead status after contacting client']
        }
      ]
    },
    {
      id: 'security-settings',
      title: '5. Security & Platform Settings',
      domain: 'security',
      items: [
        {
          id: 'audit',
          label: 'Security & Audit Logs',
          shortDesc: 'Immutable admin security audit trail tracking role checks, OTP challenges, login events, and config mutations.',
          steps: ['Filter logs by event or actor', 'Inspect suspicious attempts or OTP challenge health']
        },
        {
          id: 'branding',
          label: 'Brand & Identity Settings',
          shortDesc: 'Review company identity config, UPI deposit handle, support contact routes, and platform environment checks.',
          steps: ['Verify active UPI & contact identity', 'Keep production config consistent across portals']
        }
      ]
    }
  ];
}

/**
 * Builds structured Employee Workspace navigation groups.
 */
export function getEmployeeNavigationGroups(counts = {}) {
  const {
    projectsCount = 0,
    payoutsCount = 0,
    examsCount = 0,
    classesCount = 0,
    interviewsCount = 0,
    tasksCount = 0,
    notificationsCount = 0,
    accessState = null
  } = counts;
  const workUnlocked = accessState ? Boolean(accessState.workUnlocked ?? accessState.fullPortalUnlocked) : false;
  const trainingUnlocked = accessState ? Boolean(accessState.trainingUnlocked && !workUnlocked) : false;
  const examUnlocked = accessState ? Boolean(accessState.applicationApprovedForExam || examsCount > 0) : examsCount > 0;
  const interviewUnlocked = accessState ? Boolean(accessState.interviewAccessUnlocked && !workUnlocked && !trainingUnlocked) : false;

  // Type 1: Direct Employee Portal (Assigned Client Work, Daily Updates, Tasks, Payouts)
  if (workUnlocked) {
    return [
      {
        id: 'emp-direct-portal',
        title: 'Direct Employee Portal',
        domain: 'delivery',
        items: [
          {
            id: 'overview',
            label: 'Overview (Direct Work)',
            shortDesc: 'Welcome to your Direct Employee Portal. View projects assigned from Admin, post daily updates, and submit deliverables.',
            steps: ['Select an assigned client project', 'Submit daily progress updates so clients see live changes']
          },
          ...(examsCount > 0 ? [{
            id: 'examinations',
            label: 'My Examinations',
            badge: String(examsCount),
            badgeTone: 'amber',
            shortDesc: 'Write assigned examinations directly here or via the provided link (50%+ required for next step).',
            steps: ['Complete assigned questions or external exam link']
          }] : []),
          {
            id: 'daily-work',
            label: 'Assigned Projects & Daily Updates',
            badge: projectsCount > 0 ? String(projectsCount) : null,
            badgeTone: 'blue',
            shortDesc: 'View client projects assigned by Admin based on your skills and post daily progress updates.',
            steps: ['Open assigned project & GitHub repo', 'Post what you completed today']
          },
          {
            id: 'tasks',
            label: 'My Assigned Tasks',
            badge: tasksCount > 0 ? String(tasksCount) : null,
            badgeTone: 'amber',
            shortDesc: 'Assigned development tasks, deadlines, and deliverable URLs.',
            steps: ['Mark task In Progress -> Submitted', 'Attach live preview or GitHub link']
          },
          {
            id: 'workspace',
            label: 'Project Delivery & Chat',
            badge: projectsCount > 0 ? String(projectsCount) : null,
            badgeTone: 'neutral',
            shortDesc: 'Coordinate deliverables and communicate directly with Founder Karthik C.',
            steps: ['Review admin instructions', 'Upload completed build links']
          },
          {
            id: 'payments',
            label: 'My 30% Payouts',
            badge: String(payoutsCount),
            badgeTone: 'emerald',
            shortDesc: 'Track verified 30% developer payout shares for completed work.',
            steps: ['Inspect approved payouts and UTR references']
          },
          {
            id: 'notifications',
            label: 'Notifications',
            badge: notificationsCount > 0 ? String(notificationsCount) : null,
            badgeTone: notificationsCount > 0 ? 'rose' : 'neutral',
            shortDesc: 'New project assignments, announcements, and admin feedback.',
            steps: ['Stay updated on new assignments']
          },
          {
            id: 'profile',
            label: 'My Profile & Resume',
            shortDesc: 'Your verified career profile, skills, and account security.',
            steps: ['Keep your skills and contact details up to date']
          }
        ]
      }
    ];
  }

  // Type 2: Training Employee Portal (First 20 Free ₹0 -> ₹3,000/month after 20; Founder-led Zoom & Materials)
  if (trainingUnlocked) {
    return [
      {
        id: 'emp-training-portal',
        title: 'Training Employee Portal (Founder-Led)',
        domain: 'people',
        items: [
          {
            id: 'overview',
            label: 'Overview (Seat & Batch Policy)',
            shortDesc: 'Welcome to KAVRON Training Portal. First 20 members train for ₹0 (free); members after 20 pay ₹3,000/month. Taught personally by Karthik C.',
            steps: ['Check your assigned batch seat number & fee tier', 'Join live Zoom sessions & complete frontend/backend study sources']
          },
          {
            id: 'training',
            label: 'Zoom Classes & Study Materials',
            badge: classesCount > 0 ? `${classesCount} Classes` : null,
            badgeTone: 'emerald',
            shortDesc: 'Join live Zoom classes taught personally by Founder Karthik C. and study full-stack frontend & backend materials.',
            steps: ['Join upcoming Zoom sessions on schedule', 'Study shared repositories, PDFs & coding assignments']
          },
          {
            id: 'notifications',
            label: 'Notifications',
            badge: notificationsCount > 0 ? String(notificationsCount) : null,
            badgeTone: notificationsCount > 0 ? 'rose' : 'neutral',
            shortDesc: 'Class schedules, study resource uploads, and promotion updates.',
            steps: ['Watch for live class notices']
          },
          {
            id: 'profile',
            label: 'My Profile',
            shortDesc: 'Your verified profile details and password settings.',
            steps: ['Keep contact info current']
          }
        ]
      }
    ];
  }

  // Onboarding Stages (Common Registration -> Browser Exam -> Google Meet / Zoom Interview)
  return [
    {
      id: 'emp-portal-core',
      title: 'Employee Onboarding & Selection',
      domain: 'people',
      items: [
        {
          id: 'overview',
          label: 'Overview (Selection Stage)',
          shortDesc: 'Common Employee Registration -> Browser Examination -> Google Meet / Zoom Interview -> Direct Work Portal or Training Portal.',
          steps: ['Await Administrator review of your resume & details', 'Write the browser exam when shortlisted, then join your Google Meet / Zoom interview']
        },
        {
          id: 'application',
          label: 'Common Application & Resume',
          shortDesc: 'Your submitted registration details, resume, and reasons for joining KAVRON.',
          steps: ['Review submitted details & application timeline']
        },
        ...(examUnlocked ? [{
          id: 'examinations',
          label: 'Browser Examination Link',
          badge: examsCount > 0 ? String(examsCount) : null,
          badgeTone: 'amber',
          shortDesc: 'Open the external examination portal website assigned by Administrator in your browser and complete the test.',
          steps: ['Click Open External Examination to take the test in your browser', 'Administrator confirms passers & shortlists for Google Meet interview']
        }] : []),
        ...(interviewUnlocked ? [{
          id: 'interviews',
          label: 'Google Meet / Zoom Interview',
          badge: interviewsCount > 0 ? String(interviewsCount) : null,
          badgeTone: 'blue',
          shortDesc: 'Your scheduled Google Meet / Zoom interview date and single-use meeting link.',
          steps: ['Join Google Meet / Zoom at the scheduled IST time', 'After interview, Founder assigns Direct Employee Portal or Training Employee Portal']
        }] : []),
        {
          id: 'notifications',
          label: 'Notifications',
          badge: notificationsCount > 0 ? String(notificationsCount) : null,
          badgeTone: notificationsCount > 0 ? 'rose' : 'neutral',
          shortDesc: 'Shortlisting updates, exam instructions, and Google Meet links.',
          steps: ['Check messages from Founder Karthik C.']
        },
        {
          id: 'profile',
          label: 'My Profile',
          shortDesc: 'Personal account & security settings.',
          steps: ['Update contact details or password']
        }
      ]
    }
  ];
}

/**
 * Builds structured Client Portal navigation groups.
 */
export function getCustomerNavigationGroups(counts = {}) {
  const { ordersCount = 0, unlockedProjectsCount = 0 } = counts;
  return [
    {
      id: 'cust-workspace',
      title: '1. Project Selection & Live Workspace',
      domain: 'delivery',
      items: [
        {
          id: 'consultancy',
          label: '1. Select Project & Pay ₹1',
          shortDesc: 'Choose or describe your project and complete ₹1 onboarding verification to unlock your private Client Project Dashboard.',
          steps: ['Select a project or enter your project title', 'Submit ₹1 UPI UTR reference to unlock live tracking']
        },
        {
          id: 'live-dashboard',
          label: '2. Live Project Dashboard',
          badge: unlockedProjectsCount > 0 ? String(unlockedProjectsCount) : null,
          badgeTone: unlockedProjectsCount > 0 ? 'emerald' : 'neutral',
          shortDesc: 'View your GitHub Repository link, daily progress updates posted by our team & Admin, live changes, and email summaries.',
          steps: ['Open GitHub Repo URL set by Administrator', 'Follow daily work updates & live project changes']
        },
        {
          id: 'orders',
          label: 'Orders & Invoices',
          badge: String(ordersCount),
          badgeTone: 'neutral',
          shortDesc: 'Track verified orders, receipts, and project milestones.',
          steps: ['Check order settlement status']
        }
      ]
    },
    {
      id: 'cust-account',
      title: '2. Project Milestones & Account',
      domain: 'people',
      items: [
        {
          id: 'lifecycle',
          label: 'Milestones & Deliverables',
          shortDesc: 'Review formal quotations, approve builds, and inspect preview links.',
          steps: ['Approve quotations and inspect staging links']
        },
        {
          id: 'profile',
          label: 'My Profile',
          shortDesc: 'View and update your verified name, company, and phone number.',
          steps: ['Keep contact details up to date']
        }
      ]
    }
  ];
}
