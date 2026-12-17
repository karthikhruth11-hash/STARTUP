import React, { useState } from 'react';
import { ShieldAlert, Terminal, Lock, CheckCircle2, ShieldCheck, Key, AlertTriangle } from 'lucide-react';

export default function CyberSecurityDemo({ accentColor, onCustomize }) {
  const [cliInput, setCliInput] = useState('');
  const [cliHistory, setCliHistory] = useState([
    { cmd: 'whoami', output: 'uid=0(root) gid=0(root) groups=0(root) flags=OSCP,OSCE,OSWE [James Sterling]' },
    { cmd: 'status --perimeter', output: 'FORTUNE-50 BANKING MESH AUDIT: ZERO CRITICAL ESCALATIONS DETECTED. ENCRYPTED TLS 1.3 PASS' }
  ]);
  const [testPassword, setTestPassword] = useState('');

  const handleCliSubmit = (e) => {
    e.preventDefault();
    const cmd = cliInput.trim().toLowerCase();
    if (!cmd) return;

    let res = '';
    if (cmd === 'help') {
      res = 'AVAILABLE COMMANDS: help, cve, audit, ping, certs, clear, contact';
    } else if (cmd === 'cve') {
      res = '[CVE-2023-4911] Local Privilege Escalation via ld.so glibc Buffer Overflow (Disclosed \u0026 Patched)\n[CVE-2024-21626] runc Container Breakout via internal file descriptor leakage';
    } else if (cmd === 'audit') {
      res = 'SCHEDULE ADVERSARIAL RED TEAM: SCOPE = WEB + CLOUD PERIMETER + ZERO TRUST ADVISORY';
    } else if (cmd === 'clear') {
      setCliHistory([]);
      setCliInput('');
      return;
    } else {
      res = `command not found: "${cmd}". Type "help" for available commands.`;
    }

    setCliHistory(prev => [...prev, { cmd: cliInput, output: res }]);
    setCliInput('');
  };

  // Password entropy calculator
  const calculateEntropy = (pw) => {
    if (!pw) return 0;
    let pool = 0;
    if (/[a-z]/.test(pw)) pool += 26;
    if (/[A-Z]/.test(pw)) pool += 26;
    if (/[0-9]/.test(pw)) pool += 10;
    if (/[^a-zA-Z0-9]/.test(pw)) pool += 32;
    return Math.round(pw.length * Math.log2(pool || 1));
  };

  const entropy = calculateEntropy(testPassword);

  return (
    <div style={{
      backgroundColor: '#020503',
      color: '#4ade80',
      fontFamily: "'JetBrains Mono', monospace",
      minHeight: '100%',
      padding: '2rem 1.5rem'
    }}>
      {/* Top Banner */}
      <div style={{
        border: '1px solid #15803d',
        backgroundColor: '#051408',
        padding: '0.65rem 1rem',
        display: 'flex',
        justifyContent: 'space-between',
        fontSize: '0.78rem',
        marginBottom: '2rem',
        borderRadius: '6px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <ShieldAlert size={16} color="#22c55e" />
          <span style={{ fontWeight: 700 }}>OFFENSIVE SECURITY RESEARCH & KERNEL HARDENING</span>
        </div>
        <div>AUTHORIZED AUDIT ONLY</div>
      </div>

      {/* Header Info */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        gap: '2.5rem',
        alignItems: 'center',
        marginBottom: '3.5rem'
      }}>
        <div>
          <h1 style={{ fontSize: 'clamp(2.2rem, 5vw, 3.5rem)', fontWeight: 800, color: '#f0fdf4', marginBottom: '0.5rem' }}>
            James Sterling
          </h1>
          <div style={{ color: '#22c55e', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
            [OSCP, OSCE, CISSP] Principal Red Team Operator & Exploit Analyst
          </div>
          <p style={{ color: '#86efac', fontSize: '0.9rem', lineHeight: 1.6, marginBottom: '2rem' }}>
            11 years auditing Tier-1 financial institutions, hypervisors, and cloud infrastructure. Discovered 14 assigned CVE zero-day vulnerabilities in enterprise appliances.
          </p>

          <button
            onClick={onCustomize}
            style={{
              backgroundColor: '#22c55e',
              color: '#052e16',
              padding: '0.85rem 1.8rem',
              borderRadius: '6px',
              fontWeight: 800,
              fontSize: '0.88rem',
              border: 'none',
              cursor: 'pointer'
            }}
          >
            Order Cyber Security Website ($529)
          </button>
        </div>

        {/* Live Interactive CLI Terminal Shell */}
        <div style={{
          backgroundColor: '#041006',
          border: '1px solid #16a34a',
          borderRadius: '8px',
          padding: '1.5rem',
          boxShadow: '0 0 35px rgba(34, 197, 94, 0.15)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#22c55e', fontSize: '0.75rem', marginBottom: '1rem', borderBottom: '1px solid #14532d', paddingBottom: '0.5rem' }}>
            <Terminal size={14} /> STERLING_SHELL v4.2.1 • Type "help" or "cve"
          </div>

          <div style={{ height: '180px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.78rem', marginBottom: '1rem' }}>
            {cliHistory.map((item, i) => (
              <div key={i}>
                <div style={{ color: '#86efac' }}>root@sterling-mesh:~$ {item.cmd}</div>
                <div style={{ color: '#dcfce7', whiteSpace: 'pre-wrap', opacity: 0.9 }}>{item.output}</div>
              </div>
            ))}
          </div>

          <form onSubmit={handleCliSubmit} style={{ display: 'flex', gap: '0.5rem' }}>
            <span style={{ color: '#22c55e' }}>root@sterling-mesh:~$</span>
            <input
              type="text"
              value={cliInput}
              onChange={(e) => setCliInput(e.target.value)}
              placeholder="type help, cve, audit..."
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                color: '#fff',
                fontFamily: 'inherit',
                fontSize: '0.78rem',
                outline: 'none'
              }}
            />
          </form>
        </div>
      </div>

      {/* Password Entropy Widget */}
      <div style={{
        backgroundColor: '#041006',
        border: '1px solid #16a34a',
        borderRadius: '8px',
        padding: '1.75rem',
        marginBottom: '3rem'
      }}>
        <h3 style={{ fontSize: '1.1rem', color: '#f0fdf4', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <Lock size={16} color="#22c55e" /> Live Cryptographic Password Entropy Calculator
        </h3>
        <p style={{ color: '#86efac', fontSize: '0.8rem', marginBottom: '1.25rem' }}>
          Test client-side password entropy (bits) based on character pool diversity:
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.5rem', alignItems: 'center' }}>
          <input
            type="text"
            value={testPassword}
            onChange={(e) => setTestPassword(e.target.value)}
            placeholder="Type sample password string..."
            style={{
              padding: '0.75rem 1rem',
              backgroundColor: '#020503',
              border: '1px solid #15803d',
              borderRadius: '6px',
              color: '#fff',
              fontFamily: 'inherit'
            }}
          />
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '1rem' }}>
            <span style={{ fontSize: '1.6rem', fontWeight: 800, color: entropy > 60 ? '#22c55e' : (entropy > 40 ? '#facc15' : '#ef4444') }}>
              {entropy} Bits
            </span>
            <span style={{ fontSize: '0.8rem', color: '#86efac' }}>
              {entropy > 60 ? '✓ Enterprise Resilient' : (entropy > 40 ? 'Moderate Strength' : 'Vulnerable to GPU Dictionary Attack')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
