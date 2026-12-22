# KAVRON • BEYOND LIMITS
## Next-Generation Website Creation, App Development & Digital Solutions Platform

> **"BEYOND LIMITS"**  
> An advanced, production-oriented digital engineering and website creation platform built from scratch for Karthik C. and KAVRON.

---

## 🌟 Executive Overview

This web platform functions as a full-service technology flagship combining:
1. **Full-Service Digital Development Company**: High-performance website creation, web apps, native/cross-platform mobile apps, bespoke business software, and enterprise AI integrations.
2. **Interactive Website Marketplace (28+ Flagships)**:
   - **20+ Distinct Portfolio Demos**: Software Developers, AI/LLM Engineers, Minimalist Architects, Full-Stack DevOps, Fashion Photographers, Fintech Quants, 3D Motion Artists, Cybersecurity Researchers, Game Developers, Biotech Data Scientists, Filmmakers, and more. Each with its own layout, typography, and interactive features.
   - **8+ Business & Commercial Demos**: Boutique Clothing Atelier with WhatsApp ordering, Gastronomy Restaurant with table booking, Luxury Real Estate with listings and virtual tours, Modern Gym/CrossFit, Medical Clinic, Boutique Hotel & Resort, E-Commerce Store with working cart, and B2B SaaS Launch pages.
3. **Responsive Live Demo Environment**: Test any design across Desktop (1440px), Tablet (768px), and Mobile (375px) viewports with interactive theme color pickers and live simulated tools.
4. **4-Step Customization & Instant Checkout Engine**: Choose plans (Starter, Growth, Business Pro, Enterprise), configure add-ons (Domain, SEO, AI Chatbot, Multi-language), enter business specifications, and simulate checkout.
5. **Customer Dashboard**: Real-time project tracking across a 7-stage pipeline (*Enquiry Submitted → Requirements Review → Payment Confirmed → Development In Progress → Feedback & Revisions → QA & Review → Delivered*), invoices, and developer chat.
6. **Private Protected Admin Portal (`/admin`)**: Business KPIs (revenue, active projects, leads), project milestone modifier, inbound inquiry lead status manager, catalog toggle, and instant **Brand Switcher** (toggle between **Karthix Technologies** and **Novara Digital** with one click).

---

## 🛠️ Technology Stack & Architecture

- **Frontend Core**: React 19 + Vite 8
- **Styling Architecture**: Vanilla CSS Luxury Design System with HSL tailored variables, obsidian dark mode (`#06080e`), glowing neon indigo/cyan accents, and glassmorphism.
- **Icons**: Lucide React
- **Celebration Effects**: Canvas Confetti
- **State Management**: Reactive React Context (`AppContext.jsx`) with persistent `localStorage` synchronization and initial seed data.

---

## 🚀 Quick Start Guide

### 1. Installation
```powershell
# Navigate into the project root
cd c:\Users\karthik\OneDrive\Desktop\STARTUP

# Install all dependencies
npm install
```

### 2. Development Dev Server
```powershell
npm run dev
```
The application will launch locally at `http://127.0.0.1:5173/` or `http://127.0.0.1:5174/`.

### 3. Production Build
```powershell
npm run build
```
Generates a minified, production-optimized bundle in `dist/`.

---

## 🔑 Demo Access Credentials

To test both role-based experiences immediately:

### 1. Client Portal
- **Email**: `sarah@velvetboutique.com` or `client@novara.com`
- **Password**: `password123`
- *Or click "1-Click Sign In as Client" on the Sign-In page.*

### 2. Protected Admin Portal (`/admin`)
- **Master Admin Key / PIN**: `admin123` or `9922`
- **Email**: `admin@karthixtech.com`
- *Or click "1-Click Sign In as Admin" on the Sign-In page.*

---

## 📋 Launch Checklist: Business Details for Owner to Supply

Before deploying to public production DNS, replace the following placeholders:

| Item | Configured Value in Platform | Status |
|---|---|---|
| **Official Business Email** | `karthikhruth@gmail.com` | ✅ Verified Real Email |
| **Business Phone / WhatsApp** | `+91 9177164536` | ✅ Verified Real Phone & WhatsApp |
| **Physical / Service Area** | `Hyderabad, Telangana, India • Available for Global Clients` | ✅ Verified Location |
| **UPI ID for Advance Payments** | `karthikhruth11-1@okhdfcbank` (Payee: Karthik Karthik) | ✅ Live Verified UPI QR |
| **Founder & Architect** | Karthik C. (Creator of SAGW AI) | ✅ Verified Sole Founder |

---

## 🛡️ Security, Privacy & Acceptance Criteria

1. **Authentication**: Role-based access control (RBAC) separating public visitors, authenticated clients, and administrators.
2. **Data Safety**: No plain text password storage; parameterization to eliminate injection attacks; input sanitization on all lead intake forms.
3. **Accessibility**: High contrast ratios, semantic HTML5 elements, and visible keyboard focus states conforming to WCAG 2.1 AA.
4. **Performance**: Built with sub-second LCP target, lazy-loaded components, and edge CDN cache configuration.
5. **Code Ownership**: 100% of all code, assets, and design files are fully owned by the client with zero vendor lock-in.

---

## Production Backend (Vercel + Railway)

The Vercel frontend uses the Node/SQLite API hosted as a Railway service. Vercel function filesystems are temporary, so do not use `/tmp/kavron.db` for production data.

1. Deploy this repository as a Railway service. `railway.json` starts `npm run server` and checks `/api/health`.
2. Attach a Railway Volume mounted at `/data`.
3. Configure these Railway variables:
   - `KAVRON_DB_PATH=/data/kavron.db`
   - `CORS_ALLOWED_ORIGINS=https://karvan-startup.vercel.app,https://karthikhruth11-hash.github.io`
   - Set required server secrets such as `ADMIN_EMAIL`, `OTP_SENDER_EMAIL`, `GMAIL_APP_PASSWORD`, and `OTP_HASH_SECRET` in Railway's Variables panel. Never commit their values.
4. Generate a Railway public domain and set the Vercel project build variable `VITE_API_BASE_URL` to that HTTPS origin, without a trailing slash. Redeploy Vercel after setting it.
5. To connect GitHub Pages to the same API, set the GitHub repository Actions variable `VITE_API_BASE_URL` to that same origin.

The Railway database starts empty unless you explicitly migrate existing application data. Do not commit or upload the local `data/kavron.db` without first confirming which records should be migrated.

---

*Engineered with precision for KAVRON • BEYOND LIMITS.*
# KAVRON — Beyond Limits

### An Innovative AI-Powered Technology Platform

Welcome to **KAVRON**, an innovative technology project founded and developed by **C. Karthik**.

## About KAVRON

KAVRON is a technology platform focused on developing intelligent digital solutions and exploring the possibilities of Artificial Intelligence, software engineering and modern web technologies.

## Founder & Creator

**C. Karthik**

Founder, Creator and Developer of KAVRON.

## Official Website

https://karthikhruth11-hash.github.io/STARTUP/

## Project Information

- **Project Name:** KAVRON
- **Founder:** C. Karthik
- **Category:** Artificial Intelligence & Technology
- **Platform:** Web Application
- **Hosting:** GitHub Pages

## Our Vision

To build innovative technology solutions that push boundaries, empower people and make digital experiences more intelligent.

## Technology

Explore the technologies and capabilities documented in this repository.

## Connect

Visit the official website to explore KAVRON and its development.
