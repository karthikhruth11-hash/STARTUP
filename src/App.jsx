import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import WelcomeIntro from './components/WelcomeIntro';
import LiveDemoViewer from './components/LiveDemoViewer';
import CustomizationModal from './components/CustomizationModal';
import StartProjectModal from './components/StartProjectModal';
import LiveChatWidget from './components/LiveChatWidget';

// Pages
import HomePage from './pages/HomePage';
import ExploreMarketplacePage from './pages/ExploreMarketplacePage';
import ServicesPage from './pages/ServicesPage';
import ServiceDetailPage from './pages/ServiceDetailPage';
import PricingPage from './pages/PricingPage';
import AboutPage from './pages/AboutPage';
import PortfolioPage from './pages/PortfolioPage';
import ProcessPage from './pages/ProcessPage';
import AiStudioPage from './pages/AiStudioPage';
import FAQPage from './pages/FAQPage';
import ContactPage from './pages/ContactPage';
import CustomerDashboard from './pages/CustomerDashboard';
import EmployeeDashboard from './pages/EmployeeDashboard';
import AdminDashboard from './pages/AdminDashboard';
import { ClientAuthPage, WorkerAuthPage } from './pages/AuthPages';
import { PrivacyPolicyPage, TermsOfServicePage } from './pages/LegalPages';
import CareersPage from './pages/CareersPage';
import EmployeeRegistrationPage from './pages/EmployeeRegistrationPage';
import CandidatePortalPage from './pages/CandidatePortalPage';

function MainApp() {
  const { 
    showWelcome, 
    currentPage,
    routeParams,
    currentUser,
    authChecked,
    refreshSession,
    navigateTo
  } = useApp();

  const isAdminUser = Boolean(currentUser && String(currentUser.role || '').toUpperCase() === 'ADMIN');
  const isEmployeeUser = Boolean(currentUser && String(currentUser.role || '').toUpperCase() === 'EMPLOYEE');

  // Render current active page with strict server-verified route guards
  const renderPage = () => {
    if (!authChecked && (currentPage === 'admin' || currentPage === 'dashboard' || currentPage === 'employee')) {
      return (
        <div style={{ paddingTop: '8rem', paddingBottom: '8rem', textAlign: 'center', color: '#94a3b8' }}>
          Verifying authenticated session...
        </div>
      );
    }

    switch (currentPage) {
      case 'home':
        return <HomePage />;
      case 'explore':
      case 'category':
      case 'catalog':
        return <ExploreMarketplacePage />;
      case 'demo':
      case 'live-demo':
        return <LiveDemoViewer />;
      case 'services':
        return <ServicesPage />;
      case 'service-detail':
        return <ServiceDetailPage />;
      case 'pricing':
        return <PricingPage />;
      case 'portfolio':
        return <PortfolioPage />;
      case 'about':
        return <AboutPage />;
      case 'process':
        return <ProcessPage />;
      case 'ai-studio':
        return <AiStudioPage />;
      case 'faq':
        return <FAQPage />;
      case 'contact':
        return <ContactPage />;
      case 'careers':
        return <CareersPage />;
      case 'employee-apply':
        return <EmployeeRegistrationPage onNavigate={(path) => navigateTo(String(path || '').replace(/^\//, ''))} onSessionChange={() => refreshSession?.()} />;
      case 'recruitment-portal':
        return <CandidatePortalPage onNavigate={(path) => navigateTo(String(path || '').replace(/^\//, ''))} />;
      case 'dashboard':
        if (!currentUser) return <ClientAuthPage defaultMode="login" />;
        if (isEmployeeUser) return <EmployeeDashboard />;
        return <CustomerDashboard />;
      case 'employee':
        if (!currentUser) return <ClientAuthPage defaultMode="login" />;
        if (!isEmployeeUser && !isAdminUser) return <CustomerDashboard />;
        return <EmployeeDashboard />;
      case 'admin':
        if (!currentUser) return <ClientAuthPage defaultMode="login" />;
        if (!isAdminUser) return isEmployeeUser ? <EmployeeDashboard /> : <CustomerDashboard />;
        return <AdminDashboard />;
      case 'login':
      case 'client-auth':
        return routeParams?.portal === 'worker' ? <WorkerAuthPage defaultMode={routeParams?.mode || 'login'} /> : <ClientAuthPage defaultMode={routeParams?.mode || 'login'} />;
      case 'register':
        return routeParams?.portal === 'worker' ? <WorkerAuthPage defaultMode="register" /> : <ClientAuthPage defaultMode="register" />;
      case 'worker-auth':
      case 'staff':
      case 'worker':
        return <WorkerAuthPage defaultMode={routeParams?.mode || 'login'} />;
      case 'privacy':
        return <PrivacyPolicyPage />;
      case 'terms':
        return <TermsOfServicePage />;
      default:
        return <HomePage />;
    }
  };

  // In dedicated demo viewer, we hide the main header & footer so the viewer has full immersion
  const isDemoMode = currentPage === 'demo' || currentPage === 'live-demo';

  return (
    <div className="app-container">
      {/* 3-Second Welcome Experience */}
      {showWelcome && <WelcomeIntro />}

      {/* Global Navigation Bar */}
      {!isDemoMode && <Navbar />}

      {/* Main Content Area */}
      <main className="main-content">
        {renderPage()}
      </main>

      {/* Global Platform Footer */}
      {!isDemoMode && <Footer />}

      {/* Global Floating Dual Contact Hub (Live In-Website Chat & WhatsApp) */}
      {!isDemoMode && <LiveChatWidget />}

      {/* Global Modals */}
      <CustomizationModal />
      <StartProjectModal />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainApp />
    </AppProvider>
  );
}
