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

// Real-time data only — no pre-seeded fake clients, projects, or workers.
export const SEED_PROJECTS = [];

export const SEED_ENQUIRIES = [];

export const SEED_CLIENTS = [];
