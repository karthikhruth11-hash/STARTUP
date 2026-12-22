import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { TEMPLATES_DATA } from '../data/templatesData';
import { SERVICES_DATA } from '../data/servicesData';
import { PRICING_PLANS, ADDONS_DATA } from '../data/plansData';
import { BUSINESS_CONFIG } from '../config/businessConfig';
import { 
  validatePhoneNumber, 
  validateEmail,
  isPhoneDuplicate, 
  sendOtpSms, 
  verifyOtpCode,
  getCachedRegistrationToken,
  clearCachedRegistrationToken,
  getActiveOtpsList,
  getOtpDispatchHistory,
  fetchAdminOtpAudit,
  getGatewayConfig,
  saveGatewayConfig,
  testLiveGatewayConnection
} from '../utils/otpService';
import {
  getStoredVoiceCallLogs,
  saveVoiceCallLog,
  deleteVoiceCallLogById,
  clearAllVoiceCallLogs
} from '../utils/aiVoiceAgentService';
import {
  dispatchRealSimCardOutboundCall,
  getTelephonyGatewayConfig,
  saveTelephonyGatewayConfig
} from '../utils/telephonyGatewayService';
import { apiRequest, getAuthToken, setAuthToken } from '../utils/apiClient';


const AppContext = createContext();

export const BRAND_PRESETS = {
  karthix: {
    mode: "karthix",
    brandName: BUSINESS_CONFIG.companyName,
    shortName: BUSINESS_CONFIG.shortName,
    tagline: BUSINESS_CONFIG.tagline,
    logoImage: BUSINESS_CONFIG.logoImage,
    founder: BUSINESS_CONFIG.founderName,
    supportingMsg: "KAVRON — Beyond Limits. Custom website creation, full-stack web applications, mobile apps, and security firewalls engineered directly by Karthik C.",
    email: BUSINESS_CONFIG.email,
    adminEmail: BUSINESS_CONFIG.adminEmail,
    phone: BUSINESS_CONFIG.phone,
    whatsappUrl: BUSINESS_CONFIG.whatsappUrl,
    linkedinUrl: BUSINESS_CONFIG.linkedinUrl,
    portfolioUrl: BUSINESS_CONFIG.portfolioUrl,
    sagwAiUrl: BUSINESS_CONFIG.sagwAiUrl,
    githubUrl: BUSINESS_CONFIG.githubUrl,
    founderPhoto: BUSINESS_CONFIG.founderPhoto,
    upiId: BUSINESS_CONFIG.upiId,
    upiPayeeName: BUSINESS_CONFIG.upiPayeeName,
    upiQrImage: BUSINESS_CONFIG.upiQrImage,
    location: BUSINESS_CONFIG.location,
    primaryColor: "#2563EB",
    secondaryColor: "#22D3EE"
  },
  novara: {
    mode: "novara",
    brandName: "KAVRON",
    shortName: "Kavron",
    tagline: "BEYOND LIMITS",
    logoImage: BUSINESS_CONFIG.logoImage,
    founder: "Karthik C.",
    supportingMsg: "KAVRON — Beyond Limits. Custom website creation, full-stack web applications, mobile apps, and security firewalls engineered directly by Karthik C.",
    email: BUSINESS_CONFIG.email,
    adminEmail: BUSINESS_CONFIG.adminEmail,
    phone: BUSINESS_CONFIG.phone,
    whatsappUrl: BUSINESS_CONFIG.whatsappUrl,
    linkedinUrl: BUSINESS_CONFIG.linkedinUrl,
    portfolioUrl: BUSINESS_CONFIG.portfolioUrl,
    sagwAiUrl: BUSINESS_CONFIG.sagwAiUrl,
    githubUrl: BUSINESS_CONFIG.githubUrl,
    founderPhoto: BUSINESS_CONFIG.founderPhoto,
    upiId: BUSINESS_CONFIG.upiId,
    upiPayeeName: BUSINESS_CONFIG.upiPayeeName,
    upiQrImage: BUSINESS_CONFIG.upiQrImage,
    location: BUSINESS_CONFIG.location,
    primaryColor: "#2563EB",
    secondaryColor: "#22D3EE"
  }
};

const PAGE_PATH_MAP = {
  home: '/',
  explore: '/explore',
  category: '/explore',
  catalog: '/explore',
  demo: '/demo',
  'live-demo': '/demo',
  services: '/services',
  'service-detail': '/services',
  pricing: '/pricing',
  portfolio: '/portfolio',
  about: '/about',
  process: '/process',
  'ai-studio': '/ai-studio',
  faq: '/faq',
  contact: '/contact',
  dashboard: '/dashboard',
  employee: '/employee',
  admin: '/admin',
  login: '/login',
  'client-auth': '/login',
  register: '/register',
  'worker-auth': '/worker-auth',
  staff: '/worker-auth',
  worker: '/worker-auth',
  careers: '/careers',
  'employee-apply': '/employee-apply',
  'recruitment-portal': '/recruitment-portal',
  privacy: '/privacy',
  terms: '/terms'
};

function getAppBasePath() {
  const raw = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : '/';
  const cleaned = raw.replace(/\/+$/, '');
  return cleaned === '' ? '' : cleaned;
}

function pageFromPathname(pathname) {
  const base = getAppBasePath();
  let raw = String(pathname || '/');
  if (base && raw.toLowerCase().startsWith(base.toLowerCase())) {
    raw = raw.slice(base.length) || '/';
  }
  const clean = raw.toLowerCase().replace(/\/+$/, '') || '/';
  const match = Object.entries(PAGE_PATH_MAP).find(([, path]) => path === clean);
  return match ? match[0] : 'home';
}

function pathnameForPage(page) {
  const base = getAppBasePath();
  const route = PAGE_PATH_MAP[page] || '/';
  return base ? `${base}${route}` : route;
}

export function AppProvider({ children }) {
  // Brand Configuration (persisted with automatic cache sanitization)
  const [brandConfig, setBrandConfig] = useState(() => {
    const saved = localStorage.getItem('karthix_brand_config');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Automatically overwrite stale/mock details previously cached in browser localStorage
        if (
          !parsed.brandName ||
          parsed.brandName !== BUSINESS_CONFIG.companyName ||
          parsed.tagline !== BUSINESS_CONFIG.tagline ||
          !parsed.email || 
          parsed.email.includes('karthixtech.com') || 
          parsed.email.includes('novaradigital') ||
          !parsed.phone ||
          parsed.phone.includes('800') ||
          parsed.phone.includes('527') ||
          !parsed.phone.includes('9177164536') ||
          parsed.location?.includes('Hybrid')
        ) {
          const sanitized = {
            ...parsed,
            brandName: BUSINESS_CONFIG.companyName,
            shortName: BUSINESS_CONFIG.shortName,
            tagline: BUSINESS_CONFIG.tagline,
            logoImage: BUSINESS_CONFIG.logoImage,
            founder: BUSINESS_CONFIG.founderName,
            supportingMsg: "KAVRON — Beyond Limits. Custom website creation, full-stack web applications, mobile apps, and security firewalls engineered directly by Karthik C.",
            email: BUSINESS_CONFIG.email,
            adminEmail: BUSINESS_CONFIG.adminEmail,
            phone: BUSINESS_CONFIG.phone,
            whatsappUrl: BUSINESS_CONFIG.whatsappUrl,
            location: BUSINESS_CONFIG.location,
            upiId: BUSINESS_CONFIG.upiId,
            upiPayeeName: BUSINESS_CONFIG.upiPayeeName
          };
          localStorage.setItem('karthix_brand_config', JSON.stringify(sanitized));
          return sanitized;
        }
        return parsed;
      } catch (e) {
        console.error("Error reading saved brand config", e);
      }
    }
    return BRAND_PRESETS.karthix;
  });

  // Welcome Intro Animation (Disabled by default for instant, friction-free agency load)
  const [showWelcome, setShowWelcome] = useState(false);

  // Navigation Routing State (Synced cleanly with browser pathname)
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== 'undefined') {
      return pageFromPathname(window.location.pathname);
    }
    return 'home';
  });
  const [routeParams, setRouteParams] = useState({});
  const [routeAccessNotice, setRouteAccessNotice] = useState('');

  // Active Live Demo state
  const [activeDemoId, setActiveDemoId] = useState('portfolio-alex-ai');
  const [demoDevice, setDevice] = useState('desktop');
  const [demoAccent, setDemoAccent] = useState('#6366f1');

  // Active Service Detail slug
  const [activeServiceSlug, setActiveServiceSlug] = useState('website-development');

  // Marketplace filter state
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Server-authoritative Authentication State (Never initialize privileged roles from localStorage)
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  // Registered Clients Database (Real users only — purges any legacy demo seed & duplicate entries)
  const [registeredUsers, setRegisteredUsers] = useState(() => {
    const DUMMY_EMAILS = new Set(['contact@almostfriends.in', 'suresh.support@kavron.com', 'ananya.rao@gmail.com', 'vikram@reddyfoods.in']);
    const DUMMY_IDS = new Set(['usr_client_101', 'usr_wrk_101', 'usr_wrk_102']);
    const saved = localStorage.getItem('karthix_registered_users');
    const initialList = saved ? (() => {
      try {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    })() : [];

    const dedupMap = new Map();
    for (const u of initialList) {
      const email = String(u?.email || '').trim().toLowerCase();
      if (!email || DUMMY_EMAILS.has(email) || DUMMY_IDS.has(u?.id)) continue;
      if (!dedupMap.has(email)) {
        dedupMap.set(email, u);
      }
    }

    return Array.from(dedupMap.values()).map((u) => {
      let cleanPhone = (u.phone || '').trim();
      const digits = cleanPhone.replace(/[^0-9]/g, '');
      if (digits === '919177164536' || digits === '9177164536') {
        cleanPhone = '';
      }
      return {
        ...u,
        phone: cleanPhone,
        phoneVerified: u.phoneVerified !== undefined ? u.phoneVerified : true,
        loginCount: u.loginCount || 1,
        lastLoginAt: u.lastLoginAt || u.registeredAt || new Date().toISOString(),
        registeredAt: u.registeredAt || new Date().toISOString(),
        lastAuthMethod: u.lastAuthMethod || 'Email OTP',
        onboarding_call_eligible: u.onboarding_call_eligible !== undefined ? u.onboarding_call_eligible : (u.role !== 'worker'),
        onboarding_call_status: u.onboarding_call_status || (u.loginCount > 1 ? 'completed' : 'pending'),
        onboarding_call_initiated_at: u.onboarding_call_initiated_at || null,
        onboarding_call_completed_at: u.onboarding_call_completed_at || null,
        onboarding_call_attempt_count: u.onboarding_call_attempt_count || (u.loginCount > 1 ? 1 : 0),
        preferred_call_language: u.preferred_call_language || 'en',
        automated_call_consent: u.automated_call_consent !== undefined ? u.automated_call_consent : true,
        automated_call_consent_at: u.automated_call_consent_at || u.registeredAt || new Date().toISOString(),
        automated_call_opt_out_at: u.automated_call_opt_out_at || null
      };
    });
  });

  // AI Voice Agent Active Session & Permanent Call Logs
  const [activeVoiceCall, setActiveVoiceCall] = useState(null);
  const [voiceCallLogs, setVoiceCallLogs] = useState(() => getStoredVoiceCallLogs());

  // Listen to live voice call updates from any component/tab
  useEffect(() => {
    const handleVoiceUpdate = () => {
      setVoiceCallLogs(getStoredVoiceCallLogs());
    };
    window.addEventListener('kavron_voice_call_update', handleVoiceUpdate);
    return () => window.removeEventListener('kavron_voice_call_update', handleVoiceUpdate);
  }, []);


  // Login Activity & Security Audit Trail (Real events only)
  const [loginAuditTrail, setLoginAuditTrail] = useState(() => {
    const saved = localStorage.getItem('karthix_login_audit');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((x) => x?.id !== 'LOG-1001' && x?.userEmail !== 'contact@almostfriends.in');
        }
      } catch (e) {
        console.error("Failed to parse login audit", e);
      }
    }
    return [];
  });

  useEffect(() => {
    localStorage.setItem('karthix_login_audit', JSON.stringify(loginAuditTrail));
  }, [loginAuditTrail]);

  // Dynamic Catalog Templates & Live Demos (Persisted & Editable by Admin)
  const [templates, setTemplates] = useState(() => {
    const saved = localStorage.getItem('karthix_all_templates');
    const version = localStorage.getItem('karthix_templates_version');
    
    // Automatically initialize or upgrade to v7 catalog
    if (version !== 'v7_kavron_domains_catalog' || !saved) {
      localStorage.setItem('karthix_templates_version', 'v7_kavron_domains_catalog');
      localStorage.setItem('karthix_all_templates', JSON.stringify(TEMPLATES_DATA));
      return TEMPLATES_DATA;
    }

    try {
      const parsed = JSON.parse(saved);
      // Validate that all required domains have at least 3 live demos
      const requiredCategories = ['ai-chatbots', 'business-textile', 'web-applications', 'mobile-apps', 'creative-portfolios', 'cybersecurity'];
      const hasAllCategories = Array.isArray(parsed) && requiredCategories.every(catId => 
        parsed.filter(t => t.category === catId).length >= 3
      );

      if (hasAllCategories && parsed.length >= TEMPLATES_DATA.length) {
        return parsed;
      }
    } catch (e) {
      console.error("Failed to parse saved templates", e);
    }

    // Auto-heal / synchronize with latest factory catalog if any category was missing or stale
    localStorage.setItem('karthix_templates_version', 'v7_kavron_domains_catalog');
    localStorage.setItem('karthix_all_templates', JSON.stringify(TEMPLATES_DATA));
    return TEMPLATES_DATA;
  });

  // Dynamic Pricing Plans (Authoritative from SQLite DB via /api/public/catalog)
  const [pricingPlans, setPricingPlans] = useState(PRICING_PLANS);
  const [addons, setAddons] = useState(ADDONS_DATA);
  const [services, setServices] = useState(SERVICES_DATA);
  const [paymentGateways, setPaymentGateways] = useState({
    upiEnabled: true,
    upiId: BUSINESS_CONFIG.upiId,
    upiPayeeName: BUSINESS_CONFIG.upiPayeeName,
    upiQrImage: BUSINESS_CONFIG.upiQrImage,
    stripeConfigured: false,
    razorpayConfigured: false
  });
  const [catalogLoaded, setCatalogLoaded] = useState(false);

  // Dynamic Template Custom Base Prices (Synced with DB templates)
  const [templateCustomPrices, setTemplateCustomPrices] = useState({});

  // Visitor & Access Statistics (Audio 3: how many members accessed/seen)
  const [visitorStats, setVisitorStats] = useState(() => {
    const saved = localStorage.getItem('karthix_visitor_stats');
    return saved ? JSON.parse(saved) : {
      totalVisits: 382,
      demoViews: 164,
      customizerOpens: 72,
      whatsappInquiries: 39
    };
  });

  // Orders / Projects (Real orders only — purges demo KX-2026-001 & duplicates)
  const [orders, setOrders] = useState(() => {
    const saved = localStorage.getItem('karthix_orders');
    if (!saved) return [];
    try {
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed)) return [];
      const seen = new Set();
      return parsed
        .filter((o) => {
          if (!o?.id || o.id === 'KX-2026-001' || o.customerEmail === 'contact@almostfriends.in') return false;
          if (seen.has(o.id)) return false;
          seen.add(o.id);
          return true;
        })
        .map((o) => {
          const cleanPhone = (o.customerPhone || '').replace(/[^0-9]/g, '');
          if (cleanPhone === '919177164536' || cleanPhone === '9177164536') {
            return { ...o, customerPhone: '' };
          }
          return o;
        });
    } catch {
      return [];
    }
  });

  // Enquiries / Leads (Real leads only — purges demo LEAD-101 & duplicates)
  const [enquiries, setEnquiries] = useState(() => {
    const saved = localStorage.getItem('karthix_enquiries');
    if (!saved) return [];
    try {
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed)) return [];
      const seen = new Set();
      return parsed.filter((e) => {
        if (!e?.id || e.id === 'LEAD-101' || e.email === 'vikram@reddyfoods.in') return false;
        if (seen.has(e.id)) return false;
        seen.add(e.id);
        return true;
      });
    } catch {
      return [];
    }
  });

  const refreshCatalog = async (includeDisabled = false) => {
    try {
      const endpoint = includeDisabled ? '/api/admin/pricing' : '/api/public/catalog';
      const data = await apiRequest(endpoint, { method: 'GET' });
      if (Array.isArray(data.packages)) setPricingPlans(data.packages);
      if (Array.isArray(data.addons)) setAddons(data.addons);
      if (Array.isArray(data.services)) setServices(data.services);
      if (Array.isArray(data.templates)) setTemplates(data.templates);
      if (data.paymentGateways) setPaymentGateways(data.paymentGateways);
      setCatalogLoaded(true);
      return data;
    } catch {
      if (includeDisabled) {
        try {
          const pub = await apiRequest('/api/public/catalog', { method: 'GET' });
          if (Array.isArray(pub.packages)) setPricingPlans(pub.packages);
          if (Array.isArray(pub.addons)) setAddons(pub.addons);
          if (Array.isArray(pub.services)) setServices(pub.services);
          if (Array.isArray(pub.templates)) setTemplates(pub.templates);
          if (pub.paymentGateways) setPaymentGateways(pub.paymentGateways);
        } catch {
          // fallback to initial defaults
        }
      }
      setCatalogLoaded(true);
      return null;
    }
  };

  const refreshSession = async () => {
    try {
      const sessionRes = await apiRequest('/api/auth/session', { method: 'GET' });
      if (sessionRes?.success && sessionRes.user) {
        setCurrentUser(sessionRes.user);
        setAuthChecked(true);
        return { ok: true, user: sessionRes.user };
      }
    } catch (err) {
      if (err.status === 401) {
        setAuthToken('');
        setCurrentUser(null);
      }
    }
    setAuthChecked(true);
    return { ok: false, user: null };
  };

  const refreshAdminUsers = useCallback(async () => {
    if (String(currentUser?.role || '').toUpperCase() !== 'ADMIN') {
      throw new Error('Administrator authentication is required to refresh registered users.');
    }

    const usersRes = await apiRequest('/api/admin/users', { method: 'GET' });
    if (!Array.isArray(usersRes.users)) {
      throw new Error('The server returned an invalid registered-users response.');
    }
    setRegisteredUsers(usersRes.users);
    return { success: true, count: usersRes.users.length };
  }, [currentUser]);

  const refreshOrdersAndAdminData = async (userObj = currentUser) => {
    if (!userObj) return;
    const isAdmin = String(userObj.role || '').toUpperCase() === 'ADMIN';
    try {
      const ordersRes = await apiRequest('/api/orders', { method: 'GET' });
      if (Array.isArray(ordersRes.orders)) {
        setOrders(ordersRes.orders);
      }
      if (isAdmin) {
        const [usersRes, enqRes] = await Promise.all([
          apiRequest('/api/admin/users', { method: 'GET' }),
          apiRequest('/api/admin/enquiries', { method: 'GET' })
        ]);
        if (Array.isArray(usersRes.users)) setRegisteredUsers(usersRes.users);
        if (Array.isArray(enqRes.enquiries)) setEnquiries(enqRes.enquiries);
      }
    } catch (err) {
      if (err.status === 401) {
        // Double-check authoritative session before signing user out
        try {
          const recheck = await apiRequest('/api/auth/session', { method: 'GET' });
          if (recheck?.success && recheck.user) return;
        } catch (sessionErr) {
          if (sessionErr.status === 401) {
            setAuthToken('');
            setCurrentUser(null);
          }
        }
      }
    }
  };

  useEffect(() => {
    // Purge legacy localStorage user cache so client storage cannot forge roles
    try { localStorage.removeItem('karthix_current_user'); } catch { /* ignore */ }

    const verifyAndHydrate = async () => {
      const initialPage = typeof window !== 'undefined' ? pageFromPathname(window.location.pathname) : 'home';
      try {
        const sessionRes = await apiRequest('/api/auth/session', { method: 'GET' });
        if (sessionRes?.success && sessionRes.user) {
          const verifiedUser = sessionRes.user;
          const upperRole = String(verifiedUser.role || '').toUpperCase();
          const isAdmin = upperRole === 'ADMIN';
          const isEmployee = upperRole === 'EMPLOYEE';
          const homeDest = isAdmin ? 'admin' : isEmployee ? 'employee' : 'dashboard';
          setCurrentUser(verifiedUser);
          setAuthChecked(true);

          if (initialPage === 'admin' && !isAdmin) {
            setRouteAccessNotice('Access denied: Administrator privileges are restricted.');
            setCurrentPage(homeDest);
            window.history.replaceState(null, '', pathnameForPage(homeDest));
          } else if (initialPage === 'employee' && !isEmployee && !isAdmin) {
            setRouteAccessNotice('Access denied: Employee workspace requires an Employee account.');
            setCurrentPage('dashboard');
            window.history.replaceState(null, '', '/dashboard');
          } else if (initialPage === 'login' || initialPage === 'register') {
            setCurrentPage(homeDest);
            window.history.replaceState(null, '', pathnameForPage(homeDest));
          }

          await refreshCatalog(isAdmin);
          await refreshOrdersAndAdminData(verifiedUser);
          return;
        }
      } catch (err) {
        if (err.status === 401) {
          setAuthToken('');
          setCurrentUser(null);
        }
      }

      setAuthChecked(true);
      if (initialPage === 'employee') {
        setRouteAccessNotice('Please sign in with your employee account to access the workspace.');
        setCurrentPage('worker-auth');
        if (typeof window !== 'undefined') {
          window.history.replaceState(null, '', pathnameForPage('worker-auth'));
        }
      } else if (initialPage === 'admin' || initialPage === 'dashboard') {
        setRouteAccessNotice('Please sign in with Gmail OTP to access your dashboard.');
        setCurrentPage('login');
        if (typeof window !== 'undefined') {
          window.history.replaceState(null, '', '/login');
        }
      }

      await refreshCatalog(false);
    };

    verifyAndHydrate();
  }, []);

  // Saved Wishlist Templates
  const [savedTemplates, setSavedTemplates] = useState(() => {
    const saved = localStorage.getItem('karthix_saved_templates');
    return saved ? JSON.parse(saved) : ["portfolio-alex-ai", "business-velvet-clothing"];
  });

  // Modals
  const [isCustomizeModalOpen, setIsCustomizeModalOpen] = useState(false);
  const [selectedTemplateForCustomize, setSelectedTemplateForCustomize] = useState(null);
  const [isStartProjectModalOpen, setIsStartProjectModalOpen] = useState(false);

  // Global Currency Preference ('both', 'inr', 'usd')
  const [currencyMode, setCurrencyMode] = useState(() => {
    return localStorage.getItem('karthix_currency_mode') || 'both';
  });

  useEffect(() => {
    localStorage.setItem('karthix_currency_mode', currencyMode);
  }, [currencyMode]);

  const toggleCurrencyMode = () => {
    setCurrencyMode(prev => {
      if (prev === 'both') return 'inr';
      if (prev === 'inr') return 'usd';
      return 'both';
    });
  };

  const formatPrice = (usdAmount, inrAmount = null) => {
    const usd = Number(usdAmount) || 0;
    const inr = inrAmount !== null && inrAmount !== undefined ? Number(inrAmount) : Math.round(usd * 85);
    if (currencyMode === 'inr') return `₹${inr.toLocaleString('en-IN')}`;
    if (currencyMode === 'usd') return `$${usd.toLocaleString('en-US')}`;
    return `₹${inr.toLocaleString('en-IN')} / $${usd.toLocaleString('en-US')}`;
  };

  // Sync to localStorage
  useEffect(() => {
    localStorage.setItem('karthix_brand_config', JSON.stringify(brandConfig));
    document.documentElement.style.setProperty('--primary', brandConfig.primaryColor);
    document.documentElement.style.setProperty('--secondary', brandConfig.secondaryColor);
  }, [brandConfig]);

  useEffect(() => {
    // Keep server as the single source of truth; do not persist authoritative auth role in localStorage
  }, [currentUser]);

  useEffect(() => {
    localStorage.setItem('karthix_orders', JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    localStorage.setItem('karthix_enquiries', JSON.stringify(enquiries));
  }, [enquiries]);

  useEffect(() => {
    localStorage.setItem('karthix_saved_templates', JSON.stringify(savedTemplates));
  }, [savedTemplates]);

  useEffect(() => {
    localStorage.setItem('karthix_registered_users', JSON.stringify(registeredUsers));
  }, [registeredUsers]);

  useEffect(() => {
    localStorage.setItem('karthix_all_templates', JSON.stringify(templates));
  }, [templates]);

  useEffect(() => {
    localStorage.setItem('karthix_template_prices', JSON.stringify(templateCustomPrices));
  }, [templateCustomPrices]);

  useEffect(() => {
    localStorage.setItem('karthix_visitor_stats', JSON.stringify(visitorStats));
  }, [visitorStats]);

  // Brand preset switcher
  const toggleBrandPreset = () => {
    const nextMode = brandConfig.mode === 'karthix' ? 'novara' : 'karthix';
    setBrandConfig(BRAND_PRESETS[nextMode]);
  };

  const updateBrandCustom = (customObj) => {
    setBrandConfig(prev => ({ ...prev, ...customObj }));
  };

  const dismissWelcome = () => {
    sessionStorage.setItem('karthix_welcome_seen', 'true');
    setShowWelcome(false);
  };

  // Routing with RBAC path enforcement & browser history sync
  const navigateTo = (page, params = {}, userOverride = null) => {
    const activeUser = userOverride || currentUser;
    const upperRole = String(activeUser?.role || '').toUpperCase();
    const isAdmin = upperRole === 'ADMIN';
    const isEmployee = upperRole === 'EMPLOYEE';
    const fallbackHome = isAdmin ? 'admin' : isEmployee ? 'employee' : 'dashboard';
    let targetPage = page;

    if (targetPage === 'admin') {
      if (!activeUser) {
        setRouteAccessNotice('Please sign in with your administrator email via Gmail OTP.');
        targetPage = 'login';
      } else if (!isAdmin) {
        setRouteAccessNotice('Access denied: Administrator privileges are restricted.');
        targetPage = fallbackHome;
      } else {
        setRouteAccessNotice('');
      }
    } else if (targetPage === 'employee') {
      if (!activeUser) {
        setRouteAccessNotice('Please sign in with your employee account to access the workspace.');
        targetPage = 'worker-auth';
      } else if (!isEmployee && !isAdmin) {
        setRouteAccessNotice('Access denied: Employee workspace requires an Employee account.');
        targetPage = 'dashboard';
      } else {
        setRouteAccessNotice('');
      }
    } else if (targetPage === 'dashboard') {
      if (!activeUser) {
        setRouteAccessNotice('Please sign in to access your dashboard.');
        targetPage = 'login';
      } else {
        setRouteAccessNotice('');
      }
    } else {
      setRouteAccessNotice('');
    }

    setCurrentPage(targetPage);
    setRouteParams(params);
    if (params && params.id) {
      setActiveDemoId(params.id);
    }
    if (params && params.category) {
      setSelectedCategory(params.category);
    }
    if (typeof window !== 'undefined') {
      const targetPath = pathnameForPage(targetPage);
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ page: targetPage }, '', targetPath);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setVisitorStats(prev => ({ ...prev, totalVisits: prev.totalVisits + 1 }));
  };

  useEffect(() => {
    const onPopState = () => {
      const requested = pageFromPathname(window.location.pathname);
      const isAdmin = String(currentUser?.role || '').toUpperCase() === 'ADMIN';
      if (requested === 'admin') {
        if (!currentUser) {
          setRouteAccessNotice('Please sign in to access your account.');
          setCurrentPage('login');
          window.history.replaceState(null, '', '/login');
          return;
        }
        if (!isAdmin) {
          setRouteAccessNotice('Access denied: Administrator privileges are restricted.');
          setCurrentPage('dashboard');
          window.history.replaceState(null, '', '/dashboard');
          return;
        }
      }
      if (requested === 'dashboard' && !currentUser) {
        setRouteAccessNotice('Please sign in to access your dashboard.');
        setCurrentPage('login');
        window.history.replaceState(null, '', '/login');
        return;
      }
      setRouteAccessNotice('');
      setCurrentPage(requested);
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [currentUser]);

  // Wishlist toggle
  const toggleSaveTemplate = (templateId) => {
    setSavedTemplates(prev => {
      if (prev.includes(templateId)) {
        return prev.filter(id => id !== templateId);
      } else {
        return [...prev, templateId];
      }
    });
  };

  // Order creation with Advance Payment & Verification state
  const createOrder = (orderData) => {
    const total = orderData.totalAmount || 119;
    const totalInr = orderData.totalAmountInr || (orderData.totalAmount ? Math.round(orderData.totalAmount * 85) : 9999);
    const advanceRate = orderData.advanceRate || 30; // 20%, 30%, 50%
    const advanceAmount = Math.round((total * advanceRate) / 100);
    const advanceAmountInr = Math.round((totalInr * advanceRate) / 100);
    const balanceRemaining = total - advanceAmount;
    const balanceRemainingInr = totalInr - advanceAmountInr;

    // Resolve client phone: explicit order phone > currentUser phone > registeredUsers lookup
    let clientPhone = (orderData.customerPhone || '').trim();
    if (!clientPhone && currentUser?.phone) {
      clientPhone = currentUser.phone.trim();
    }
    const clientEmail = (currentUser ? currentUser.email : orderData.customerEmail) || '';
    if (!clientPhone && clientEmail) {
      const match = registeredUsers.find(u => u.email?.toLowerCase() === clientEmail.toLowerCase());
      if (match?.phone) clientPhone = match.phone.trim();
    }
    // Never fallback to Karthik's own founder phone for a client order!
    const digitsOnly = clientPhone.replace(/[^0-9]/g, '');
    if (digitsOnly === '919177164536' || digitsOnly === '9177164536') {
      clientPhone = '';
    }

    const newOrder = {
      id: `KX-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      customerEmail: clientEmail,
      customerName: currentUser ? currentUser.name : (orderData.customerName || "Valued Client"),
      customerPhone: clientPhone,
      projectName: orderData.projectName || "Custom Digital Project",
      templateId: orderData.templateId || "custom",
      plan: orderData.plan || "Professional Growth",
      totalAmount: total,
      totalAmountInr: totalInr,
      advanceRate: advanceRate,
      advanceAmount: advanceAmount,
      advanceAmountInr: advanceAmountInr,
      balanceRemaining: balanceRemaining,
      balanceRemainingInr: balanceRemainingInr,
      // Status strictly following Master Prompt & Audio rules
      status: "Payment submitted: pending verification",
      progressPercent: 10,
      orderDate: new Date().toISOString().split('T')[0],
      estimatedCompletion: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      utrNumber: orderData.utrNumber || "",
      payerName: orderData.payerName || "",
      paymentProofScreenshot: orderData.paymentProofScreenshot || null,
      verificationNote: "Pending bank statement check by Karthik",
      requirements: orderData.requirements || {},
      milestones: [
        { name: "Project Request & Specification Intake", completed: true, date: new Date().toISOString().split('T')[0] },
        { name: "Advance Payment Submitted (Pending Bank Verification)", completed: true, date: new Date().toISOString().split('T')[0] },
        { name: "Bank Statement Check & Kickoff by Karthik C.", completed: false, date: "Awaiting Verification" },
        { name: "Architecture & Interactive Design Review", completed: false, date: "Pending Verification" },
        { name: "Frontend & Full-Stack Development", completed: false, date: "Pending" },
        { name: "Final Client Delivery & Handover", completed: false, date: "Pending" }
      ]
    };

    setOrders(prev => [newOrder, ...prev]);

    // If client is logged in, increment their totalOrders count
    if (currentUser) {
      setRegisteredUsers(prev => prev.map(u => 
        u.email === currentUser.email ? { ...u, totalOrders: (u.totalOrders || 0) + 1 } : u
      ));
    }

    return newOrder;
  };

  // Update Client WhatsApp Phone for an Order (Admin Action)
  const updateOrderPhone = (orderId, newPhone) => {
    const cleanPhone = (newPhone || '').trim();
    setOrders(prev => prev.map(ord => {
      if (ord.id === orderId) {
        return { ...ord, customerPhone: cleanPhone };
      }
      return ord;
    }));

    // If matching registered client exists, update their profile too
    const target = orders.find(o => o.id === orderId);
    if (target?.customerEmail && cleanPhone) {
      setRegisteredUsers(prev => prev.map(u => 
        u.email?.toLowerCase() === target.customerEmail?.toLowerCase()
          ? { ...u, phone: cleanPhone }
          : u
      ));
    }
  };

  // Update Registered Client Phone Directly
  const updateClientPhone = (userId, newPhone) => {
    const cleanPhone = (newPhone || '').trim();
    setRegisteredUsers(prev => prev.map(u => 
      u.id === userId ? { ...u, phone: cleanPhone } : u
    ));
  };

  // Authoritative Server Quote & Order helpers
  const fetchServerQuote = async ({ packageId, serviceSlug, templateId, addonIds = [], advanceRate = 10 }) => {
    return apiRequest('/api/orders/quote', {
      method: 'POST',
      body: JSON.stringify({ packageId, serviceSlug, templateId, addonIds, advanceRate })
    });
  };

  const createServerOrder = async (payload) => {
    const res = await apiRequest('/api/orders/create', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (res.order) {
      setOrders(prev => [res.order, ...prev.filter(o => o.id !== res.order.id)]);
    }
    return res.order;
  };

  const submitServerPaymentVerification = async (payload) => {
    const res = await apiRequest('/api/payments/verify', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (res.order) {
      setOrders(prev => prev.map(o => o.id === res.order.id ? res.order : o));
    }
    return res.order;
  };

  // Payment Verification Actions by Karthik in Admin Panel (persisted to SQLite)
  const approveOrderPayment = async (orderId, notes = "") => {
    try {
      const res = await apiRequest(`/api/admin/orders/${encodeURIComponent(orderId)}/payment`, {
        method: 'PUT',
        body: JSON.stringify({ action: 'approve', notes })
      });
      if (res.order) {
        setOrders(prev => prev.map(ord => ord.id === orderId ? res.order : ord));
        return res.order;
      }
    } catch (err) {
      console.error('Failed to approve payment on server:', err);
    }
    setOrders(prev => prev.map(ord => {
      if (ord.id === orderId) {
        return {
          ...ord,
          paymentStatus: "verified",
          status: "Advance received: project started",
          progressPercent: 25,
          verificationNote: notes || "Verified against HDFC Bank statement by Karthik C.",
          verifiedAt: new Date().toISOString(),
          milestones: (ord.milestones || []).map((m, idx) =>
            idx === 2 ? { ...m, completed: true, date: new Date().toISOString().split('T')[0] } : m
          )
        };
      }
      return ord;
    }));
  };

  const rejectOrderPayment = async (orderId, reason = "") => {
    try {
      const res = await apiRequest(`/api/admin/orders/${encodeURIComponent(orderId)}/payment`, {
        method: 'PUT',
        body: JSON.stringify({ action: 'reject', notes: reason })
      });
      if (res.order) {
        setOrders(prev => prev.map(ord => ord.id === orderId ? res.order : ord));
        return res.order;
      }
    } catch (err) {
      console.error('Failed to reject payment on server:', err);
    }
    setOrders(prev => prev.map(ord => {
      if (ord.id === orderId) {
        return {
          ...ord,
          paymentStatus: "failed",
          status: "Payment rejected: resubmission required",
          progressPercent: 10,
          verificationNote: reason || "UTR number or amount did not match bank statement records. Please verify and resubmit.",
          rejectedAt: new Date().toISOString()
        };
      }
      return ord;
    }));
  };

  // Update order status (Admin general, persisted to SQLite)
  const updateOrderStatus = async (orderId, newStatus, newProgress) => {
    try {
      const res = await apiRequest(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: newStatus, progressPercent: newProgress })
      });
      if (res.order) {
        setOrders(prev => prev.map(ord => ord.id === orderId ? res.order : ord));
        return res.order;
      }
    } catch (err) {
      console.error('Failed to update order status on server:', err);
    }
    setOrders(prev => prev.map(ord => {
      if (ord.id === orderId) {
        return {
          ...ord,
          status: newStatus,
          progressPercent: newProgress !== undefined ? newProgress : ord.progressPercent
        };
      }
      return ord;
    }));
  };

  // Enquiry creation (persisted to SQLite)
  const createEnquiry = (leadData) => {
    const newEnquiry = {
      id: `LEAD-${Math.floor(100 + Math.random() * 900)}`,
      name: leadData.name,
      email: leadData.email,
      phone: leadData.phone || "Not provided",
      company: leadData.company || "Individual",
      projectType: leadData.projectType || leadData.projectTypes || ["Website Development"],
      budget: leadData.budget || "₹9,999",
      timeline: leadData.timeline || "Within 1 Month",
      description: leadData.description,
      status: "New",
      date: new Date().toISOString().split('T')[0]
    };

    setEnquiries(prev => [newEnquiry, ...prev]);
    apiRequest('/api/enquiries', {
      method: 'POST',
      body: JSON.stringify(leadData)
    }).then(res => {
      if (res?.enquiry) {
        setEnquiries(prev => [res.enquiry, ...prev.filter(e => e.id !== newEnquiry.id && e.id !== res.enquiry.id)]);
      }
    }).catch(() => {});
    return newEnquiry;
  };

  const updateEnquiryStatus = async (leadId, newStatus) => {
    setEnquiries(prev => prev.map(enq => enq.id === leadId ? { ...enq, status: newStatus } : enq));
    try {
      await apiRequest(`/api/admin/enquiries/${encodeURIComponent(leadId)}`, {
        method: 'PUT',
        body: JSON.stringify({ status: newStatus })
      });
    } catch {
      // ignore if offline
    }
  };

  const adminApiRequest = async (url, options = {}) => {
    try {
      return await apiRequest(url, options);
    } catch (err) {
      if (err.status === 401) {
        setAuthToken('');
        setCurrentUser(null);
      }
      throw err;
    }
  };

  // Rate & Cost Customization (Authoritative SQLite Database Persistence)
  const updatePricingPlan = async (planId, updatedFields) => {
    const res = await adminApiRequest(`/api/admin/packages/${encodeURIComponent(planId)}`, {
      method: 'PUT',
      body: JSON.stringify(updatedFields)
    });
    if (res?.package) {
      setPricingPlans(prev => prev.map(p => p.id === planId ? res.package : p));
      await refreshCatalog(true);
      return res.package;
    }
    return null;
  };

  const createPricingPlan = async (payload) => {
    const res = await adminApiRequest('/api/admin/packages', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (res?.package) {
      await refreshCatalog(true);
      return res.package;
    }
    return null;
  };

  const updateServiceItem = async (slug, updatedFields) => {
    const res = await adminApiRequest(`/api/admin/services/${encodeURIComponent(slug)}`, {
      method: 'PUT',
      body: JSON.stringify(updatedFields)
    });
    if (res?.service) {
      setServices(prev => prev.map(s => s.slug === slug ? res.service : s));
      await refreshCatalog(true);
      return res.service;
    }
    return null;
  };

  const updateAddonItem = async (addonId, updatedFields) => {
    const res = await adminApiRequest(`/api/admin/addons/${encodeURIComponent(addonId)}`, {
      method: 'PUT',
      body: JSON.stringify(updatedFields)
    });
    if (res?.addon) {
      setAddons(prev => prev.map(a => a.id === addonId ? res.addon : a));
      await refreshCatalog(true);
      return res.addon;
    }
    return null;
  };

  const updateTemplatePrice = async (templateId, newPriceUsd, newPriceInr = null) => {
    const payload = { price: Number(newPriceUsd) };
    if (newPriceInr !== null && newPriceInr !== undefined) {
      payload.priceInr = Number(newPriceInr);
    }
    try {
      const res = await apiRequest(`/api/admin/templates/${encodeURIComponent(templateId)}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      if (res?.template) {
        setTemplates(prev => prev.map(t => t.id === templateId ? res.template : t));
      }
    } catch (err) {
      console.error('Failed to update template price on server:', err);
    }
    setTemplateCustomPrices(prev => ({
      ...prev,
      [templateId]: Number(newPriceUsd)
    }));
  };

  // Add New Live Demo / Website Template (persisted to SQLite)
  const addNewTemplate = async (newTemplateData) => {
    try {
      const res = await apiRequest('/api/admin/templates', {
        method: 'POST',
        body: JSON.stringify(newTemplateData)
      });
      if (res?.template) {
        setTemplates(prev => [res.template, ...prev]);
        return res.template;
      }
    } catch (err) {
      console.error('Failed to create template on server:', err);
    }
    const rawId = (newTemplateData.name || `demo-${Date.now()}`)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const newId = newTemplateData.id || `${rawId}-${Math.floor(100 + Math.random() * 900)}`;
    const newEntry = {
      id: newId,
      name: newTemplateData.name ? newTemplateData.name.trim() : "Custom Client Live Demo",
      category: newTemplateData.category || "business-textile",
      subcategory: newTemplateData.subcategory ? newTemplateData.subcategory.trim() : "Commercial Web Project",
      archetype: newTemplateData.archetype || "custom-external",
      tagline: newTemplateData.tagline ? newTemplateData.tagline.trim() : "Live production website engineered by Karthik C.",
      description: newTemplateData.description ? newTemplateData.description.trim() : "Production-grade responsive web solution.",
      externalUrl: newTemplateData.externalUrl ? newTemplateData.externalUrl.trim() : "",
      price: Number(newTemplateData.price) || 99,
      priceInr: Number(newTemplateData.priceInr) || 7999,
      deliveryDays: newTemplateData.deliveryDays || "3-5 business days",
      accentColor: newTemplateData.accentColor || "#2563EB",
      themeMode: newTemplateData.themeMode || "dark",
      popular: Boolean(newTemplateData.popular),
      rating: 4.96,
      reviewsCount: 14,
      image: newTemplateData.image || "",
      stack: newTemplateData.stack && newTemplateData.stack.length > 0 ? newTemplateData.stack : ["React", "SQLite", "Node.js"],
      features: newTemplateData.features && newTemplateData.features.length > 0 ? newTemplateData.features : ["Mobile and desktop responsive layout"],
      isCustomAdded: true,
      addedAt: new Date().toISOString()
    };
    setTemplates(prev => [newEntry, ...prev]);
    return newEntry;
  };

  // Update Template / Live Demo details and rates (persisted to SQLite)
  const updateTemplate = async (templateId, updatedFields) => {
    try {
      const res = await apiRequest(`/api/admin/templates/${encodeURIComponent(templateId)}`, {
        method: 'PUT',
        body: JSON.stringify(updatedFields)
      });
      if (res?.template) {
        setTemplates(prev => prev.map(t => t.id === templateId ? res.template : t));
        return res.template;
      }
    } catch (err) {
      console.error('Failed to update template on server:', err);
    }
    setTemplates(prev => prev.map(t => t.id === templateId ? { ...t, ...updatedFields } : t));
  };

  // Delete / Remove Demo
  const deleteTemplate = async (templateId) => {
    try {
      await apiRequest(`/api/admin/templates/${encodeURIComponent(templateId)}`, { method: 'DELETE' });
    } catch {
      // ignore
    }
    setTemplates(prev => prev.filter(t => t.id !== templateId));
  };

  // Reset Demos to Factory Default
  const resetTemplatesToDefault = () => {
    localStorage.setItem('karthix_templates_version', 'v7_kavron_domains_catalog');
    localStorage.setItem('karthix_all_templates', JSON.stringify(TEMPLATES_DATA));
    setTemplates(TEMPLATES_DATA);
  };

  // Delete / Deactivate Registered User (Admin Only - server verified)
  const deleteRegisteredUser = async (userId) => {
    try {
      await apiRequest(`/api/admin/users/${encodeURIComponent(userId)}`, { method: 'DELETE' });
      setRegisteredUsers(prev => prev.filter(u => u.id !== userId));
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  // Self-service Profile Update for normal users (permitted fields only; role mutation blocked by backend)
  const updateMyProfile = async (updates) => {
    try {
      const res = await apiRequest('/api/user/profile', {
        method: 'PUT',
        body: JSON.stringify(updates)
      });
      if (res?.success && res.user) {
        setCurrentUser(res.user);
        return { success: true, user: res.user };
      }
      return { success: false, error: 'Failed to update profile.' };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  // Log login attempt to security & audit trail
  const logLoginAttempt = ({ user, method = 'Mobile OTP', status = 'Success', notes = '' }) => {
    const newEntry = {
      id: `LOG-${Math.floor(1000 + Math.random() * 9000)}`,
      userId: user?.id || 'anonymous',
      userName: user?.name || 'Visitor',
      userEmail: user?.email || 'N/A',
      userPhone: user?.phone || 'N/A',
      authMethod: method,
      status,
      phoneVerified: Boolean(user?.phoneVerified ?? true),
      notes,
      timestamp: new Date().toISOString(),
      ipAddress: "127.0.0.1 (Local Session)"
    };
    setLoginAuditTrail(prev => [newEntry, ...prev.slice(0, 99)]);
  };

  // Authentication: Server-authoritative Login (Password for verified USERs, OTP mandatory for ADMIN)
  const login = async (emailOrPhone, password) => {
    const input = (emailOrPhone || '').trim();
    if (!input) {
      return { success: false, error: 'Please enter your registered email address, mobile number, or Worker ID.' };
    }
    if (!password) {
      return { success: false, error: 'Please enter your account password.' };
    }

    const isEmail = input.includes('@');
    const cleanEmail = isEmail ? input.toLowerCase() : '';

    try {
      const apiRes = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ emailOrPhone: input, password })
      });
      if (apiRes?.success && apiRes.user && apiRes.token) {
        const upperRole = String(apiRes.user.role || '').toUpperCase();
        const isAdmin = upperRole === 'ADMIN';
        const isEmployee = upperRole === 'EMPLOYEE';
        setAuthToken(apiRes.token);
        setCurrentUser(apiRes.user);
        setAuthChecked(true);
        logLoginAttempt({ user: apiRes.user, method: 'Password', status: 'Success' });
        navigateTo(isAdmin ? 'admin' : isEmployee ? 'employee' : 'dashboard', {}, apiRes.user);
        await refreshCatalog(isAdmin);
        await refreshOrdersAndAdminData(apiRes.user);
        return { success: true, user: apiRes.user };
      }
    } catch (apiErr) {
      if (apiErr.status === 401 || apiErr.status === 403 || apiErr.status === 404) {
        logLoginAttempt({
          user: { name: 'Login Attempt', email: cleanEmail, phone: input },
          method: 'Password',
          status: apiErr.status === 404 ? 'Blocked' : 'Failed',
          notes: apiErr.message
        });
        return {
          success: false,
          requiresOtp: Boolean(apiErr.data?.requiresOtp),
          isUnregistered: Boolean(apiErr.data?.isUnregistered),
          error: apiErr.message
        };
      }
    }

    return { success: false, error: 'Unable to sign in right now. Please try again.' };
  };

  // Real-Time Backend Email OTP Sign In (Server Verified + Automatic RBAC Role Assignment)
  const loginWithPhoneOtp = async (identifier, otp) => {
    const rawInput = (identifier || '').trim();
    if (!rawInput) {
      return { success: false, error: 'Please enter your registered email address.' };
    }
    if (!otp || !/^\d{6}$/.test(String(otp).replace(/\s+/g, ''))) {
      return { success: false, error: 'Please enter the 6-digit numeric verification code.' };
    }

    const emailVal = validateEmail(rawInput);
    if (!emailVal.isValid) {
      return { success: false, error: emailVal.error };
    }

    const verifyRes = await verifyOtpCode({
      email: emailVal.sanitizedEmail,
      code: String(otp).replace(/\s+/g, ''),
      purpose: 'login'
    });

    if (!verifyRes.success) {
      logLoginAttempt({
        user: { name: 'Email OTP Sign-In Attempt', email: emailVal.sanitizedEmail },
        method: 'Email OTP',
        status: 'Failed',
        notes: verifyRes.error
      });
      return {
        success: false,
        expired: Boolean(verifyRes.expired),
        blocked: Boolean(verifyRes.blocked),
        remainingAttempts: verifyRes.remainingAttempts,
        error: verifyRes.error || 'Invalid or expired verification code.'
      };
    }

    if (verifyRes.user) {
      const upperRole = String(verifyRes.user.role || '').toUpperCase();
      const isAdmin = upperRole === 'ADMIN';
      const isEmployee = upperRole === 'EMPLOYEE';
      if (verifyRes.token) setAuthToken(verifyRes.token);
      setCurrentUser(verifyRes.user);
      setAuthChecked(true);
      logLoginAttempt({ user: verifyRes.user, method: isAdmin ? 'Admin Gmail OTP' : isEmployee ? 'Employee Gmail OTP' : 'Email OTP', status: 'Success' });
      navigateTo(isAdmin ? 'admin' : isEmployee ? 'employee' : 'dashboard', {}, verifyRes.user);
      await refreshCatalog(isAdmin);
      await refreshOrdersAndAdminData(verifyRes.user);
      return { success: true, user: verifyRes.user };
    }

    return { success: false, error: 'Verification failed.' };
  };

  // User & Worker Registration with strict backend Email OTP Verification
  const registerUser = async ({ 
    name, 
    email, 
    phone, 
    company, 
    password, 
    otp = null, 
    verificationToken = null,
    challengeToken = '',
    role = 'customer',
    workerDepartment = 'Customer Live Chat Support',
    workerSpecialization = '',
    employeeId = '',
    designation = '',
    qualification = '',
    experience = '',
    skills = '',
    dob = '',
    location = '',
    whatsapp = ''
  }) => {
    const cleanName = (name || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!cleanName) return { success: false, error: 'Please provide your full legal or business name.' };

    const hasInvalidChars = /[^a-zA-Z\s.'-]/.test(cleanName);
    const isFakePattern = /^(asdf|test|dummy|fake|null|undefined|qwerty|xyz)/i.test(cleanName);
    if (hasInvalidChars || isFakePattern || cleanName.length < 2) {
      return { success: false, error: 'Please enter a valid Full Legal Name (letters only, minimum 2 characters).' };
    }

    const emailVal = validateEmail(cleanEmail);
    if (!emailVal.isValid) return { success: false, error: emailVal.error };

    const phoneVal = validatePhoneNumber(phone);
    if (!phoneVal.isValid) return { success: false, error: phoneVal.error };

    let resolvedVerificationToken = verificationToken ? String(verificationToken).trim() : '';
    if (!resolvedVerificationToken && otp) {
      resolvedVerificationToken = getCachedRegistrationToken(emailVal.sanitizedEmail, otp);
    }
    if (!resolvedVerificationToken) {
      if (!otp) {
        return { success: false, error: 'Please enter the 6-digit email verification code.' };
      }
      const otpVerify = await verifyOtpCode({
        email: emailVal.sanitizedEmail,
        code: String(otp).replace(/\s+/g, ''),
        purpose: 'register',
        challengeToken
      });
      if (!otpVerify.success || !otpVerify.verificationToken) {
        return {
          success: false,
          expired: Boolean(otpVerify.expired),
          blocked: Boolean(otpVerify.blocked),
          remainingAttempts: otpVerify.remainingAttempts,
          error: otpVerify.error || 'Email verification failed.'
        };
      }
      resolvedVerificationToken = otpVerify.verificationToken;
    }

    try {
      const apiRes = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: cleanName,
          email: emailVal.sanitizedEmail,
          phone: phoneVal.displayPhone,
          company,
          password: password || 'password123',
          verificationToken: resolvedVerificationToken,
          role,
          workerDepartment,
          workerSpecialization,
          employeeId,
          designation,
          qualification,
          experience,
          skills,
          dob,
          location,
          whatsapp
        })
      });

      clearCachedRegistrationToken(emailVal.sanitizedEmail);

      const newUser = apiRes.user;
      setRegisteredUsers(prev => [newUser, ...prev.filter(u => u.id !== newUser.id)]);

      if (apiRes.pendingApproval) {
        logLoginAttempt({ user: newUser, method: 'Worker Registration (Pending Approval)', status: 'Submitted' });
        return {
          success: true,
          pendingApproval: true,
          user: newUser,
          message: `Your staff application has been submitted to Founder Karthik C. Worker ID: ${newUser.workerId}`
        };
      }

      if (apiRes.token) setAuthToken(apiRes.token);
      setCurrentUser(newUser);
      setAuthChecked(true);
      logLoginAttempt({ user: newUser, method: 'Email OTP Verified Registration', status: 'Success' });
      navigateTo('dashboard', {}, newUser);
      await refreshCatalog(false);
      await refreshOrdersAndAdminData(newUser);

      setTimeout(() => {
        triggerOneTimeOnboardingCall(newUser);
      }, 1800);

      return { success: true, user: newUser };
    } catch (apiErr) {
      return { success: false, error: apiErr.message || 'Registration failed.' };
    }
  };

  // Strictly One-Time Automated Onboarding Call Trigger (Backend/Context Guarded)
  const triggerOneTimeOnboardingCall = (targetUser) => {
    if (!targetUser || !targetUser.id) return { success: false, reason: 'Invalid user' };

    // Find current record in registered users
    const existing = registeredUsers.find(u => u.id === targetUser.id) || targetUser;

    // 1. Eligibility Check
    if (existing.onboarding_call_eligible === false) {
      return { success: false, reason: 'User not eligible for automated call' };
    }

    // 2. Idempotency Check: strictly never re-trigger if already initiated, completed, or opted out
    if (['initiated', 'completed', 'opted_out', 'rejected'].includes(existing.onboarding_call_status)) {
      return { success: false, reason: 'Onboarding call already processed or customer opted out' };
    }

    // 3. Mark user status atomically in persistent state
    const updatedUser = {
      ...existing,
      onboarding_call_status: 'initiated',
      onboarding_call_initiated_at: new Date().toISOString(),
      onboarding_call_attempt_count: (existing.onboarding_call_attempt_count || 0) + 1
    };

    setRegisteredUsers(prev => prev.map(u => u.id === targetUser.id ? updatedUser : u));
    if (currentUser?.id === targetUser.id) {
      setCurrentUser(updatedUser);
    }

    // 4. Launch call session
    const callSession = {
      id: `call_onboard_${Date.now()}_${targetUser.id}`,
      type: 'outbound_onboarding',
      customerId: targetUser.id,
      customerName: targetUser.name,
      customerPhone: targetUser.phone,
      initiatedAt: new Date().toISOString()
    };

    // 5. Dispatch real cellular phone call directly to the customer's physical SIM card via Telephony Gateway
    dispatchRealSimCardOutboundCall({
      customerPhone: targetUser.phone,
      customerName: targetUser.name,
      customerId: targetUser.id,
      preferredLanguage: targetUser.preferred_call_language || 'te'
    }).catch(err => console.warn('Cellular call gateway dispatch warning:', err));

    setActiveVoiceCall(callSession);
    return { success: true, callSession };
  };

  // Dedicated Inbound Helpline call trigger (+91 91771 64536)
  const startInboundSupportCall = () => {
    const callSession = {
      id: `call_inbound_${Date.now()}`,
      type: 'inbound_support',
      customerId: currentUser?.id || 'guest',
      customerName: currentUser?.name || 'Customer',
      customerPhone: currentUser?.phone || BUSINESS_CONFIG.phone,
      initiatedAt: new Date().toISOString()
    };
    setActiveVoiceCall(callSession);
  };

  const endActiveVoiceCall = () => {
    setActiveVoiceCall(null);
  };

  const handleVoiceCallCompleted = (completedCallRecord) => {
    if (completedCallRecord?.type === 'outbound_onboarding' && completedCallRecord.customerId) {
      setRegisteredUsers(prev => prev.map(u => {
        if (u.id === completedCallRecord.customerId) {
          return {
            ...u,
            onboarding_call_status: completedCallRecord.status || 'completed',
            onboarding_call_completed_at: new Date().toISOString(),
            preferred_call_language: completedCallRecord.language || u.preferred_call_language,
            automated_call_opt_out_at: completedCallRecord.optedOut ? new Date().toISOString() : u.automated_call_opt_out_at
          };
        }
        return u;
      }));
      if (currentUser?.id === completedCallRecord.customerId) {
        setCurrentUser(prev => prev ? {
          ...prev,
          onboarding_call_status: completedCallRecord.status || 'completed',
          onboarding_call_completed_at: new Date().toISOString(),
          preferred_call_language: completedCallRecord.language || prev.preferred_call_language,
          automated_call_opt_out_at: completedCallRecord.optedOut ? new Date().toISOString() : prev.automated_call_opt_out_at
        } : prev);
      }
    }
  };

  const deleteVoiceCallLog = (id) => {
    deleteVoiceCallLogById(id);
    setVoiceCallLogs(getStoredVoiceCallLogs());
  };

  const clearAllVoiceLogs = () => {
    clearAllVoiceCallLogs();
    setVoiceCallLogs([]);
  };


  // Approve Worker by Founder Karthik
  const approveWorker = async (userId, customWorkerId = null, department = null) => {
    try {
      await apiRequest(`/api/admin/users/${encodeURIComponent(userId)}/worker-status`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'Active', workerId: customWorkerId, department })
      });
    } catch {
      // fallback local update
    }
    setRegisteredUsers(prev => prev.map(u => {
      if (u.id === userId) {
        const finalWorkerId = customWorkerId || u.workerId || `KAV-WRK-${Math.floor(100 + Math.random() * 900)}`;
        const updated = {
          ...u,
          status: 'Active',
          workerId: finalWorkerId,
          department: department || u.department || 'Customer Live Chat Support',
          approvedAt: new Date().toISOString()
        };
        logLoginAttempt({ 
          user: updated, 
          method: "Worker Approved by Admin", 
          status: "Approved", 
          notes: `Assigned Worker ID: ${finalWorkerId}` 
        });
        return updated;
      }
      return u;
    }));
  };

  // Reject Worker
  const rejectWorker = async (userId, reason = 'Application declined') => {
    try {
      await apiRequest(`/api/admin/users/${encodeURIComponent(userId)}/worker-status`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'Rejected' })
      });
    } catch {
      // ignore
    }
    setRegisteredUsers(prev => prev.map(u => {
      if (u.id === userId) {
        const updated = { ...u, status: 'Rejected', rejectionReason: reason };
        logLoginAttempt({ user: updated, method: "Worker Declined by Admin", status: "Rejected", notes: reason });
        return updated;
      }
      return u;
    }));
  };

  const logout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network error on logout
    }
    setAuthToken('');
    setCurrentUser(null);
    setRouteAccessNotice('');
    try { localStorage.removeItem('karthix_current_user'); } catch { /* ignore */ }
    await refreshCatalog(false);
    setCurrentPage('login');
    if (typeof window !== 'undefined') {
      window.history.pushState({ page: 'login' }, '', '/login');
    }
  };

  // Customization Wizard / Checkout Modal controls (can open with packageId, serviceSlug, or template)
  const [customizeInitialStep, setCustomizeInitialStep] = useState(1);

  const openCustomizeModal = (templateOrOptions, initialStep = 1) => {
    if (templateOrOptions && templateOrOptions.packageId) {
      setSelectedTemplateForCustomize({
        id: templateOrOptions.templateId || 'custom',
        name: templateOrOptions.name || 'Custom Project Build',
        subcategory: templateOrOptions.subcategory || 'Digital Engineering',
        accentColor: '#2563EB',
        initialPackageId: templateOrOptions.packageId,
        initialServiceSlug: templateOrOptions.serviceSlug || null
      });
      setCustomizeInitialStep(initialStep);
      setIsCustomizeModalOpen(true);
      return;
    }
    if (templateOrOptions && templateOrOptions.id) {
      setSelectedTemplateForCustomize(templateOrOptions);
      setCustomizeInitialStep(initialStep);
      setIsCustomizeModalOpen(true);
      return;
    }
    openStartProjectModal({
      templateName: templateOrOptions?.name,
      subcategory: templateOrOptions?.subcategory,
      externalUrl: templateOrOptions?.externalUrl,
      features: (templateOrOptions?.features || []).join(', '),
      budget: templateOrOptions?.priceInr ? `₹${Number(templateOrOptions.priceInr).toLocaleString('en-IN')}` : undefined,
      projectType: 'Website Creation (Business, Store, Portfolio, Landing Page)'
    });
  };

  const closeCustomizeModal = () => {
    setIsCustomizeModalOpen(false);
    setSelectedTemplateForCustomize(null);
    setCustomizeInitialStep(1);
  };

  // Start Project Modal controls with prefilled model/scope support
  const [startProjectInitialData, setStartProjectInitialData] = useState(null);
  const openStartProjectModal = (initialData = null) => {
    setStartProjectInitialData(initialData);
    setIsStartProjectModalOpen(true);
  };
  const closeStartProjectModal = () => {
    setIsStartProjectModalOpen(false);
    setStartProjectInitialData(null);
  };

  return (
    <AppContext.Provider value={{
      brandConfig,
      toggleBrandPreset,
      updateBrandCustom,
      currencyMode,
      setCurrencyMode,
      toggleCurrencyMode,
      formatPrice,
      showWelcome,
      dismissWelcome,
      currentPage,
      routeParams,
      navigateTo,
      activeDemoId,
      setActiveDemoId,
      demoDevice,
      setDevice,
      demoAccent,
      setDemoAccent,
      activeServiceSlug,
      setActiveServiceSlug,
      selectedCategory,
      setSelectedCategory,
      searchQuery,
      setSearchQuery,
      currentUser,
      authChecked,
      routeAccessNotice,
      setRouteAccessNotice,
      updateMyProfile,
      registeredUsers,
      deleteRegisteredUser,
      visitorStats,
      login,
      loginWithPhoneOtp,
      registerUser,
      approveWorker,
      rejectWorker,
      sendOtpSms,
      verifyOtpCode,
      validatePhoneNumber,
      validateEmail,
      isPhoneDuplicate,
      getActiveOtpsList,
      getOtpDispatchHistory,
      fetchAdminOtpAudit,
      getGatewayConfig,
      saveGatewayConfig,
      testLiveGatewayConnection,
      loginAuditTrail,
      logLoginAttempt,
      logout,
      orders,
      createOrder,
      updateOrderStatus,
      updateOrderPhone,
      updateClientPhone,
      approveOrderPayment,
      rejectOrderPayment,
      enquiries,
      createEnquiry,
      updateEnquiryStatus,
      savedTemplates,
      toggleSaveTemplate,
      isCustomizeModalOpen,
      selectedTemplateForCustomize,
      customizeInitialStep,
      openCustomizeModal,
      closeCustomizeModal,
      isStartProjectModalOpen,
      startProjectInitialData,
      openStartProjectModal,
      closeStartProjectModal,
      pricingPlans,
      updatePricingPlan,
      createPricingPlan,
      updateServiceItem,
      updateAddonItem,
      refreshCatalog,
      refreshSession,
      refreshAdminUsers,
      refreshOrdersAndAdminData,
      fetchServerQuote,
      createServerOrder,
      submitServerPaymentVerification,
      paymentGateways,
      catalogLoaded,
      templates,
      addNewTemplate,
      updateTemplate,
      deleteTemplate,
      resetTemplatesToDefault,
      templateCustomPrices,
      updateTemplatePrice,
      addons,
      services,
      // AI Voice Agent & Calling System
      activeVoiceCall,
      voiceCallLogs,
      triggerOneTimeOnboardingCall,
      startInboundSupportCall,
      endActiveVoiceCall,
      handleVoiceCallCompleted,
      deleteVoiceCallLog,
      clearAllVoiceLogs,
      // Telephony Cellular Gateway
      dispatchRealSimCardOutboundCall,
      getTelephonyGatewayConfig,
      saveTelephonyGatewayConfig
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
