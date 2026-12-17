// Pricing Plans, Add-ons & Clean Initial State for KAVRON (Beyond Limits)
// Realistic, affordable pricing tailored for businesses and creators

export const PRICING_PLANS = [
  {
    id: "plan-starter",
    name: "Starter Launch",
    badge: "Essential",
    tagline: "Ideal for personal portfolios, individual creators, and emerging small businesses.",
    price: 59,
    priceInr: 4999,
    discountPercent: 0,
    enabled: true,
    billingType: "one-time",
    timeline: "3 - 5 business days",
    accent: "#38bdf8",
    popular: false,
    features: [
      "Choice of any Flagship Website Design",
      "Up to 5 Fully Responsive Mobile & Desktop Pages",
      "Direct WhatsApp Chat Button & Contact Form",
      "Google Maps & Social Profile Integration",
      "Essential SEO Meta Tags & Favicon",
      "High-Speed Hosting Deployment Assistance",
      "14 Days Post-Launch Warranty Support"
    ],
    notIncluded: [
      "Custom E-Commerce Store Checkout",
      "Member Authentication & Database Portal",
      "Custom AI Assistant Integration"
    ]
  },
  {
    id: "plan-professional",
    name: "Business Growth",
    badge: "Most Popular",
    tagline: "Engineered for boutiques, local businesses, clinics, and professional brands.",
    price: 119,
    priceInr: 9999,
    discountPercent: 0,
    enabled: true,
    billingType: "one-time",
    timeline: "1 - 2 weeks",
    accent: "#6366f1",
    popular: true,
    features: [
      "Deeply Customized Layout & Unique Visual Identity",
      "Up to 10 Responsive Sections / Pages",
      "Interactive Product Catalog or Service Showcase",
      "Direct WhatsApp Ordering & Lead Capture",
      "Google Business & Technical SEO Setup",
      "Subtle Micro-Animations & Custom Components",
      "Sub-Second Page Load Optimization (<1.2s LCP)",
      "30 Days Priority Maintenance Support by Karthik C."
    ],
    notIncluded: [
      "Complex Custom Backend Algorithms",
      "Multi-Vendor Marketplace Infrastructure"
    ]
  },
  {
    id: "plan-business-premium",
    name: "Web Application & E-Commerce",
    badge: "Full-Stack",
    tagline: "Complete web platform with product checkout, customer accounts, or admin tools.",
    price: 239,
    priceInr: 19999,
    discountPercent: 0,
    enabled: true,
    billingType: "one-time",
    timeline: "2 - 3 weeks",
    accent: "#10b981",
    popular: false,
    features: [
      "Full Custom Architecture & Component Library",
      "E-Commerce Product Checkout OR Member Portal",
      "UPI QR & Online Payment Gateway Integration",
      "Private Admin Control Dashboard",
      "Dynamic Product / Inventory Management",
      "Automated Order Receipts & Lead Alerts",
      "Priority Speed Edge CDN Deployment",
      "60 Days Dedicated Support by Karthik C."
    ],
    notIncluded: [
      "Native iOS / Android App Store Publishing"
    ]
  },
  {
    id: "plan-enterprise",
    name: "Custom Software & AI Solutions",
    badge: "Tailored Architecture",
    tagline: "For bespoke web applications, AI assistants, examination portals & complex platforms.",
    price: 479,
    priceInr: 39999,
    discountPercent: 0,
    enabled: true,
    billingType: "starting estimate",
    timeline: "3 - 4 weeks",
    accent: "#f59e0b",
    popular: false,
    features: [
      "Complete Full-Stack Application (React + Python/Node + Database)",
      "Custom Database Schema (PostgreSQL/MongoDB)",
      "Role-Based Access Control (Admin / Staff / Client)",
      "Intelligent AI Assistant / Chatbot Integration",
      "Automated Testing & Security Hardening",
      "CI/CD Pipeline & Custom Domain Deployment",
      "Comprehensive Handover & 100% Source Code Ownership",
      "Direct Architecture Consultation with Karthik C."
    ],
    notIncluded: []
  }
];

export const ADDONS_DATA = [
  {
    id: "addon-domain-hosting",
    name: "Custom Domain & 1-Year Fast Hosting",
    price: 29,
    priceInr: 2499,
    description: "Custom domain configuration, high-speed CDN hosting, and automated SSL certificate renewal."
  },
  {
    id: "addon-seo-boost",
    name: "Technical SEO & Speed Optimization",
    price: 25,
    priceInr: 1999,
    description: "Rich Schema.org structured data, OpenGraph preview cards, XML sitemap, and sub-second asset compression."
  },
  {
    id: "addon-chat-widget",
    name: "WhatsApp Floating Booking Widget",
    price: 15,
    priceInr: 999,
    description: "Direct floating WhatsApp button with prefilled customer inquiry templates sent directly to your phone."
  },
  {
    id: "addon-ai-bot",
    name: "AI Knowledge Chatbot Integration",
    price: 49,
    priceInr: 3999,
    description: "Smart AI assistant trained on your business FAQs to guide and assist visitors 24/7."
  },
  {
    id: "addon-maintenance",
    name: "Monthly Maintenance & Health Monitoring",
    price: 19,
    priceInr: 1499,
    recurring: true,
    description: "Weekly automated backups, performance checks, security monitoring, and priority updates."
  }
];

// Clean Initial Projects (Realistic single verified project, no dummy workers)
export const SEED_PROJECTS = [
  {
    id: "KX-2026-001",
    customerEmail: "contact@almostfriends.in",
    customerName: "Rahul Sharma",
    customerPhone: "+91 98490 12345",
    projectName: "Almost Friends Studio Platform",
    templateId: "almost-friends-studio",
    plan: "Business Growth",
    totalAmount: 119,
    advanceRate: 30,
    advanceAmount: 36,
    balanceRemaining: 83,
    status: "Advance received: project started",
    progressPercent: 40,
    orderDate: "2026-10-20",
    estimatedCompletion: "2026-10-28",
    utrNumber: "UPI-428910384729",
    payerName: "Rahul Sharma",
    paymentProofScreenshot: "/assets/payment/upi-qr.png",
    verificationNote: "Verified against HDFC Bank statement by Karthik C.",
    requirements: {
      businessName: "Almost Friends Studio",
      industry: "Photography & Creative Media",
      primaryColor: "#6366f1",
      requiredPages: ["Home", "Portfolio Reel", "Services & Packages", "About", "Book on WhatsApp"],
      hasLogo: true,
      notes: "Need high-res 4K video reel showcase and instant WhatsApp booking integration."
    },
    milestones: [
      { name: "Project Request & Intake", completed: true, date: "2026-10-20" },
      { name: "30% Advance Deposit Received", completed: true, date: "2026-10-20" },
      { name: "Bank Statement Check & Kickoff by Karthik C.", completed: true, date: "2026-10-21" },
      { name: "Interactive Layout & Media Architecture", completed: true, date: "2026-10-22" },
      { name: "Client Review & Final Deployment", completed: false, date: "Pending" }
    ]
  }
];

// Clean Initial Inbound Client Inquiries
export const SEED_ENQUIRIES = [
  {
    id: "LEAD-101",
    name: "Vikram Reddy",
    email: "vikram@reddyfoods.in",
    phone: "+91 98490 12345",
    company: "Reddy Cloud Kitchen & Foods",
    projectType: ["Restaurant & Food Website", "WhatsApp Ordering"],
    budget: "₹8,000 - ₹12,000",
    timeline: "Within 10 Days",
    description: "Looking to launch an online cloud kitchen menu with direct WhatsApp food orders and UPI QR payments.",
    status: "New",
    date: "2026-10-22"
  }
];

// Clean Initial Registered Clients Database
export const SEED_CLIENTS = [
  {
    id: "usr_client_101",
    name: "Rahul Sharma",
    email: "contact@almostfriends.in",
    phone: "+91 98490 12345",
    password: "password123",
    company: "Almost Friends Studio",
    role: "customer",
    isVerified: true,
    registeredAt: "2026-10-20T10:30:00Z",
    totalOrders: 1,
    status: "Active"
  },
  {
    id: "usr_wrk_101",
    name: "Suresh Verma",
    email: "suresh.support@kavron.com",
    phone: "+91 98765 43210",
    password: "password123",
    company: "KAVRON Operations",
    role: "worker",
    workerId: "KAV-WRK-101",
    department: "Live Customer Support & Inquiries",
    status: "Active",
    isVerified: true,
    registeredAt: "2026-10-21T09:00:00Z",
    approvedAt: "2026-10-21T09:30:00Z"
  },
  {
    id: "usr_wrk_102",
    name: "Ananya Rao",
    email: "ananya.rao@gmail.com",
    phone: "+91 98123 45678",
    password: "password123",
    company: "KAVRON Staff Applicant",
    role: "worker",
    workerId: "KAV-WRK-102",
    department: "Project Supervisor & Delivery",
    status: "Pending Approval",
    isVerified: true,
    registeredAt: "2026-10-23T10:15:00Z"
  }
];
