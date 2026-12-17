// Master Business Identity & Contact Configuration for KAVRON
// Single source of truth for company details, founder, payment, and social links

export const BUSINESS_CONFIG = {
  companyName: "KAVRON",
  shortName: "Kavron",
  tagline: "BEYOND LIMITS",
  logoImage: "/kavron_logo.png",
  founderName: "Karthik C.",
  founderTitle: "Founder & Lead Architect",
  
  // Contact & Socials
  phone: "+91 9177164536",
  whatsappNumber: "+919177164536",
  whatsappUrl: "https://wa.me/919177164536",
  email: "karthikhruth@gmail.com",
  secondaryEmail: "karthikhruth11@gmail.com",
  adminEmail: "karthikhruth@gmail.com",
  adminPassword: "386057632418@Ka77",
  adminPasskey: "386057632418@Ka77",
  location: "Hyderabad, Telangana, India • Available for Global Clients",
  linkedinUrl: "https://www.linkedin.com/in/karthik-c-81538a358/",
  portfolioUrl: "https://karthik-nu-ivory.vercel.app/",
  sagwAiUrl: "https://wednesday-bro-ai-pro.vercel.app/",
  githubUrl: "https://github.com/karthikhruth11-hash",
  founderPhoto: "/karthik_founder.jpg",
  googleBusinessUrl: "", // Optional, hidden until provided
  instagramUrl: "",

  // Payment Details (UPI)
  upiId: "karthikhruth11-1@okhdfcbank",
  upiPayeeName: "Karthik Karthik",
  upiQrImage: "/assets/payment/upi-qr.png",
  
  // Entry Consultation & Configurable Milestone Policy (No mandatory 10% initial deposit)
  advancePolicy: {
    defaultPercent: 0, // Configurable per project; entry starts at ₹1 consultation chat or ₹100 consultancy
    options: [0, 20, 50, 80, 100],
    description: "No mandatory 10% initial deposit. Start with ₹1 for initial project consultation chat (or ₹100 for advanced architecture consultancy); exact project payment milestones are agreed after quotation approval.",
    verificationNote: "All payments are strictly verified on the server via payment gateway or reconciled bank records before unlocking features."
  },

  // Founder Profile Details (Strictly conforming to Section 5 of Master Prompt & Portfolio)
  founderProfile: {
    name: "Karthik C.",
    formalName: "C Karthik",
    title: "Founder & Lead AI Architect, Kavron",
    photo: "/karthik_founder.jpg",
    headline: "B.Tech in Artificial Intelligence (SVPCET / JNTUA); AI Architect, Full-Stack Developer & Cybersecurity Specialist.",
    initiative: "Founder and creator of SAGW AI (Safe AI Ground For Work) — Multi-LLM Cognitive Workspace.",
    portfolioUrl: "https://karthik-nu-ivory.vercel.app/",
    sagwAiUrl: "https://wednesday-bro-ai-pro.vercel.app/",
    linkedinUrl: "https://www.linkedin.com/in/karthik-c-81538a358/",
    githubUrl: "https://github.com/karthikhruth11-hash",
    education: {
      degree: "B.Tech in Artificial Intelligence",
      period: "2024 – 2028",
      institution: "Sri Venkateswara Perumal College of Engineering & Technology (SVPCET / JNTUA)",
      location: "Andhra Pradesh, India"
    },
    certifications: [
      { name: "Tata GenAI Data Analytics", issuer: "Tata / Forage" },
      { name: "ServiceNow System Administration & Virtual Internship", issuer: "ServiceNow (ID: SNU2020516)" },
      { name: "NASSCOM Foundation Data Acquisition & Analytics", issuer: "NASSCOM Foundation" },
      { name: "Cybersecurity & Ethical Hacking Foundations", issuer: "Industry Certified" }
    ],
    focusAreas: [
      "Artificial Intelligence & Multi-LLM Orchestration",
      "Full-Stack Web & Software Engineering (React, Node, Flask)",
      "Cybersecurity (Ethical Hacking, Network Security & App WAF)",
      "Computer Vision & Facial Recognition (OpenCV, Anti-Spoofing)"
    ],
    techStack: [
      "Python",
      "JavaScript (ES6+)",
      "React.js",
      "Node.js",
      "Flask",
      "Java",
      "C",
      "OpenCV",
      "HTML5 / CSS3",
      "Git / GitHub"
    ],
    whatHeBuilds: "Enterprise-grade AI applications, intelligent cognitive assistants (SAGW AI), full-stack web platforms, and automated computer vision systems. Past portfolio includes SAGW AI, SECURE Face Recognition, ShopSphere, and Examination Management Systems.",
    mission: "Build useful, intelligent, accessible technology products for individuals, students, and businesses; learn through practical, real-time engineering; take ideas from concept to production-grade software.",
    vision: "Become a world-class technology entrepreneur creating impactful, secure AI-powered digital products.",
    values: [
      "Understand the problem first before writing a single line of code",
      "Honest, transparent communication with clients — no middlemen",
      "High usability, responsive design, and accessible UX journeys",
      "Rigorous testing, semantic code, and security guardrails",
      "Strict data protection, privacy safeguards, and anti-spoofing verification",
      "Maintainable architecture with full 100% client code ownership"
    ]
  }
};
