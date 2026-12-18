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
          label: 'Recruitment, External Exams & IST Interviews',
          badge: 'Hiring OS',
          badgeTone: 'amber',
          shortDesc: '10-stage candidate pipeline: review profiles & resumes, share external exam links & confirm results, approve & schedule IST video interviews, record 7-category evaluations & activate employees.',
          steps: ['Review candidate profile & shortlist', 'Assign external exam link -> Approve & schedule IST Zoom/Meet interview -> Activate employee']
        },
        {
          id: 'training-academy',
          label: 'Training Academy, Zoom Classes & Tasks',
          badge: 'Founder-Led',
          badgeTone: 'emerald',
          shortDesc: 'Coordinate Zoom live classes, publish study materials & external learning resources, assign employee tasks & review submissions, and publish company announcements.',
          steps: ['Schedule Zoom class link & publish study materials', 'Assign employee tasks & broadcast company announcements']
        },
        {
          id: 'workers',
          label: 'Staff & Worker Approvals',
          badge: pendingWorkersCount > 0 ? `${pendingWorkersCount} Pending` : String(allWorkersCount),
          badgeTone: pendingWorkersCount > 0 ? 'amber' : 'neutral',
          shortDesc: 'Approve OTP-verified worker applications, issue official Worker IDs (KAV-WRK-xxx), and grant Employee Workspace access.',
          steps: ['Verify worker email/phone OTP badge', 'Assign Worker ID & click Approve to auto-enable their Employee Portal']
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
  const fullPortalUnlocked = accessState ? Boolean(accessState.fullPortalUnlocked) : true;
  const examUnlocked = accessState ? Boolean(accessState.applicationApprovedForExam || accessState.fullPortalUnlocked) : true;
  const interviewUnlocked = accessState ? Boolean(accessState.interviewAccessUnlocked || accessState.fullPortalUnlocked) : true;

  const coreItems = [
    {
      id: 'overview',
      label: 'Overview',
      shortDesc: fullPortalUnlocked
        ? 'Welcome cockpit showing Employee ID, department, designation, account status, upcoming Zoom classes, and important notifications.'
        : 'Recruitment & verification status cockpit. Full portal features unlock once Administrator approves selection after your live interview.',
      steps: fullPortalUnlocked
        ? ['Review upcoming Zoom training classes & tasks', 'Check company announcements & recruitment status']
        : ['Await Admin approval & shortlist -> Complete external exam -> Attend scheduled live interview -> Receive full portal access']
    },
    {
      id: 'profile',
      label: 'My Profile',
      shortDesc: 'Personal details, educational qualifications, technical skills, uploaded resume, portfolio links & account security.',
      steps: ['Keep mobile, skills, and photograph updated', 'Change account password or sign out securely']
    },
    {
      id: 'application',
      label: 'My Application',
      shortDesc: 'Original candidate application history, 10-stage recruitment timeline, examination & selection status.',
      steps: ['Track all recruitment milestones & admin notes', 'Download submitted candidate documents']
    },
    ...(examUnlocked ? [{
      id: 'examinations',
      label: 'My Examinations',
      badge: examsCount > 0 ? String(examsCount) : null,
      badgeTone: 'amber',
      shortDesc: 'Assigned external examination links, instructions, deadlines, and Administrator-confirmed completion results.',
      steps: ['Open external examination URL on time', 'View confirmed result & Administrator remarks']
    }] : []),
    ...(interviewUnlocked ? [{
      id: 'interviews',
      label: 'My Interviews',
      badge: interviewsCount > 0 ? String(interviewsCount) : null,
      badgeTone: 'blue',
      shortDesc: 'Scheduled IST video interview dates, times, instructions, direct Zoom/Google Meet Join links & history.',
      steps: ['Check scheduled IST date first', 'Click Join Live Interview once Administrator shares the meeting URL']
    }] : []),
    ...(fullPortalUnlocked ? [
      {
        id: 'training',
        label: 'My Training',
        badge: classesCount > 0 ? `${classesCount} Classes` : null,
        badgeTone: 'emerald',
        shortDesc: 'Upcoming Zoom classes coordinated by Karthik C., direct Join Class links, training notices & shared study materials.',
        steps: ['Open upcoming Zoom session link on schedule', 'Access assigned PDFs, code repos & external resources']
      },
      {
        id: 'tasks',
        label: 'My Tasks',
        badge: tasksCount > 0 ? String(tasksCount) : null,
        badgeTone: 'amber',
        shortDesc: 'Assigned engineering/training tasks, deadlines, progress status updates, deliverable link submissions & feedback.',
        steps: ['Move task IN_PROGRESS -> SUBMITTED', 'Submit GitHub/Vercel link & deliverable summary']
      }
    ] : []),
    {
      id: 'notifications',
      label: 'Notifications',
      badge: notificationsCount > 0 ? String(notificationsCount) : null,
      badgeTone: notificationsCount > 0 ? 'rose' : 'neutral',
      shortDesc: 'Application updates, external exams, IST interview changes, training invites, tasks & company announcements.',
      steps: ['Stay updated on new announcements', 'Check training or interview schedule changes']
    }
  ];

  const groups = [
    {
      id: 'emp-portal-core',
      title: '1. Employee Portal & Coordination',
      domain: 'people',
      items: coreItems
    }
  ];

  if (fullPortalUnlocked) {
    groups.push({
      id: 'emp-engineering',
      title: '2. Project Delivery & Company OS',
      domain: 'delivery',
      items: [
        {
          id: 'workspace',
          label: 'Assigned Projects & Chat',
          badge: String(projectsCount),
          badgeTone: 'neutral',
          shortDesc: 'View assigned client briefs (with client PII safely isolated), submit build deliverables, update tasks, and message Admin privately.',
          steps: ['Select your assigned project', 'Update task stages and upload build URLs or artifacts']
        },
        {
          id: 'ai-tasks',
          label: 'AI Studio Assigned Tasks',
          shortDesc: 'Deliver specialized AI Studio client service requests assigned to your queue.',
          steps: ['Inspect AI brief & inputs', 'Submit completed AI output for admin QA']
        },
        {
          id: 'enterprise-hub',
          label: 'AI Code Guard, Tasks & Attendance',
          shortDesc: 'Clock in/out attendance, submit leave requests, inspect tasks, and run isolated static AI security code scans before pushing.',
          steps: ['Check In at shift start', 'Paste code snippets to scan for XSS/SQLi/leaked keys']
        },
        {
          id: 'department-os',
          label: 'Depts, HR, OKRs & AI Agents',
          shortDesc: 'Track quarterly OKR progress, submit expense claims, collaborate in department meetings, manage CRM leads & run permitted AI agents.',
          steps: ['Update OKR progress (+25%)', 'Submit verified expense receipts or query approved AI Agents']
        },
        {
          id: 'payments',
          label: 'My 30% Share Payouts',
          badge: String(payoutsCount),
          badgeTone: 'neutral',
          shortDesc: 'Transparent ledger of all 30% developer share disbursements and UTR transaction references.',
          steps: ['Verify completed project share amounts', 'Track bank transfer reference numbers']
        }
      ]
    });
  }

  return groups;
}

/**
 * Builds structured Client Portal navigation groups.
 */
export function getCustomerNavigationGroups(counts = {}) {
  const { ordersCount = 0, savedCount = 0 } = counts;
  return [
    {
      id: 'cust-consult',
      title: '1. Consultancy & Active Work',
      domain: 'delivery',
      items: [
        {
          id: 'consultancy',
          label: 'Project Chat (₹1) / Consultancy (₹100)',
          shortDesc: 'Start an entry project chat (₹1) or book full architectural consultancy (₹100) with requirements, support tickets, and direct chat.',
          steps: ['Choose Entry Chat or Advanced Consultancy', 'Complete verified gateway payment to unlock chat & specs']
        },
        {
          id: 'lifecycle',
          label: 'Enquiries, Milestones & Form 2',
          shortDesc: 'Track your project quotes, unlock detailed technical specifications after advance verification, and approve completed builds.',
          steps: ['Review admin quote', 'Submit detailed specs after advance payment and review delivery']
        },
        {
          id: 'orders',
          label: 'Active Projects & Orders',
          badge: String(ordersCount),
          badgeTone: 'neutral',
          shortDesc: 'Full order history with payment verification status, UTR references, and delivery stage.',
          steps: ['Track order settlement state', 'Inspect purchased templates and project contracts']
        }
      ]
    },
    {
      id: 'cust-portal',
      title: '2. AI Portal, Previews & Invoices',
      domain: 'ai',
      items: [
        {
          id: 'enterprise-portal',
          label: 'Client Previews, Timeline & Invoices',
          shortDesc: 'Open private staging previews, inspect your 16-stage timeline, sign versioned digital agreements, download PDF invoices & ask the AI Assistant.',
          steps: ['Preview staging deployments with passcode', 'Approve agreements & download official PDF invoices']
        },
        {
          id: 'ai-services',
          label: 'My AI Services & Support',
          shortDesc: 'Track custom AI automation/chatbot service subscriptions and dedicated AI deliverables.',
          steps: ['Open active AI service order', 'Request revisions or support directly']
        },
        {
          id: 'customer-success-os',
          label: 'Maintenance SLA, Store & Alerts',
          shortDesc: 'Manage post-launch AMC maintenance plans, domain renewal tracking, SaaS add-ons, CSAT feedback & email/SMS alert toggles.',
          steps: ['Subscribe to monthly/annual SLA support', 'Configure notification delivery preferences']
        }
      ]
    },
    {
      id: 'cust-account',
      title: '3. Account & Direct Communication',
      domain: 'people',
      items: [
        {
          id: 'recruitment-portal',
          label: 'Career Application, Exams & Interview',
          shortDesc: 'Complete your KARVAN employee registration, check Admin approval status, attend timed mock exams, watch the Founder Intro Video & join Live WebRTC interviews.',
          steps: ['Submit or track your EMP application', 'Attend timed exams and join live video interview upon shortlist']
        },
        {
          id: 'saved',
          label: 'Saved Wishlist Designs',
          badge: String(savedCount),
          badgeTone: 'neutral',
          shortDesc: 'Templates and live architecture concepts bookmarked for your upcoming project.',
          steps: ['Revisit bookmarked designs', 'Start a project directly from any saved template']
        },
        {
          id: 'messages',
          label: 'Direct Developer Messages',
          shortDesc: 'Communicate securely with Lead Architect Karthik C. about scope, milestones, and launch timelines.',
          steps: ['Send follow-up questions anytime', 'Keep all decisions documented per project']
        },
        {
          id: 'profile',
          label: 'My Account Profile',
          shortDesc: 'View and update your verified name, company, phone, and OTP security details.',
          steps: ['Update company or phone info', 'Keep OTP recovery contact current']
        }
      ]
    }
  ];
}
