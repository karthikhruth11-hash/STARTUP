import React from 'react';

export default function HomePageHeroCopy() {
  return React.createElement(
    React.Fragment,
    null,
    React.createElement(
      'h1',
      {
        style: {
          fontSize: 'clamp(2.35rem, 4.6vw, 3.75rem)',
          fontWeight: 800,
          letterSpacing: '-0.03em',
          lineHeight: 1.09,
          marginBottom: '1.35rem',
          color: '#0F172A'
        }
      },
      'Engineering Websites, Apps & ',
      React.createElement('span', { className: 'gradient-brand-light' }, 'AI Systems Built to Scale.')
    ),
    React.createElement(
      'p',
      {
        style: {
          fontSize: 'clamp(1rem, 1.5vw, 1.12rem)',
          color: '#475569',
          lineHeight: 1.7,
          maxWidth: '580px',
          marginBottom: '2rem'
        }
      },
      'KAVRON designs and builds high-performance corporate websites, full-stack web applications, mobile apps, and autonomous 24/7 AI solutions. Engineered by ',
      React.createElement('strong', { style: { color: '#0F172A' } }, 'Lead Architect Karthik C.'),
      ' with 100% source code ownership.'
    )
  );
}
