import React from 'react';
import { MessageCircle } from 'lucide-react';
import { BUSINESS_CONFIG } from '../config/businessConfig';

export default function StickyWhatsApp() {
  const prefilledMessage = encodeURIComponent(
    "Hi Karthik! I'm visiting the KAVRON platform and would like to discuss building a website/app."
  );

  return (
    <a
      href={`${BUSINESS_CONFIG.whatsappUrl}?text=${prefilledMessage}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Karthik on WhatsApp"
      style={{
        position: 'fixed',
        bottom: '24px',
        right: '24px',
        zIndex: 9990,
        backgroundColor: '#22c55e',
        color: '#ffffff',
        width: '56px',
        height: '56px',
        borderRadius: '50%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 8px 24px rgba(34, 197, 94, 0.45), 0 0 16px rgba(34, 197, 94, 0.25)',
        cursor: 'pointer',
        transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
        textDecoration: 'none'
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'scale(1.1) translateY(-2px)';
        e.currentTarget.style.boxShadow = '0 12px 28px rgba(34, 197, 94, 0.6)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'scale(1) translateY(0)';
        e.currentTarget.style.boxShadow = '0 8px 24px rgba(34, 197, 94, 0.45)';
      }}
      title="Chat directly with Karthik on WhatsApp (+91 9177164536)"
    >
      <MessageCircle size={28} />
    </a>
  );
}
