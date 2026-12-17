import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, HelpCircle, Layers, Maximize2, Minimize2, PanelLeftClose, PanelLeftOpen, Search, X } from 'lucide-react';
import { DOMAIN_THEMES } from '../../config/workspaceNavigation';

const BADGE_TONES = {
  amber: { bg: 'rgba(245, 158, 11, 0.2)', color: '#fbbf24', border: 'rgba(245, 158, 11, 0.4)' },
  rose: { bg: 'rgba(244, 63, 94, 0.22)', color: '#fda4af', border: 'rgba(244, 63, 94, 0.45)' },
  emerald: { bg: 'rgba(16, 185, 129, 0.2)', color: '#6ee7b7', border: 'rgba(16, 185, 129, 0.4)' },
  neutral: { bg: 'rgba(148, 163, 184, 0.14)', color: '#cbd5e1', border: 'rgba(148, 163, 184, 0.24)' }
};

/**
 * Reusable real-world SaaS Workspace Shell:
 * - Left: Searchable, department-grouped, color-coded navigation sidebar.
 * - Right: Domain-tinted context banner ("What this section does" + quick workflow guide)
 *          framing the active module clearly on a deep contrast canvas.
 */
export default function WorkspaceShell({
  groups = [],
  activeId,
  onSelect,
  quickSummary = null,
  children
}) {
  const [filterText, setFilterText] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [fullscreenMode, setFullscreenMode] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  const normalizedFilter = filterText.trim().toLowerCase();

  const { filteredGroups, activeItem, activeGroup } = useMemo(() => {
    let foundItem = null;
    let foundGroup = null;

    for (const grp of groups) {
      const match = (grp.items || []).find((it) => it.id === activeId);
      if (match) {
        foundItem = match;
        foundGroup = grp;
        break;
      }
    }

    if (!foundItem && groups.length > 0 && groups[0].items?.length > 0) {
      foundGroup = groups[0];
      foundItem = groups[0].items[0];
    }

    const filtered = normalizedFilter
      ? groups
          .map((grp) => ({
            ...grp,
            items: (grp.items || []).filter(
              (it) =>
                it.label.toLowerCase().includes(normalizedFilter) ||
                (it.shortDesc || '').toLowerCase().includes(normalizedFilter) ||
                grp.title.toLowerCase().includes(normalizedFilter)
            )
          }))
          .filter((grp) => grp.items.length > 0)
      : groups;

    return { filteredGroups: filtered, activeItem: foundItem, activeGroup: foundGroup };
  }, [groups, activeId, normalizedFilter]);

  const activeTheme = DOMAIN_THEMES[activeGroup?.domain || 'delivery'] || DOMAIN_THEMES.delivery;

  const handlePick = (id) => {
    onSelect(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className={fullscreenMode ? 'kav-fullscreen-shell' : ''} style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      {quickSummary}

      {/* Mobile / Tablet Module Selector Toggle */}
      <button
        type="button"
        className="kav-ws-mobile-toggle"
        onClick={() => setMobileMenuOpen((v) => !v)}
        aria-expanded={mobileMenuOpen}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: activeTheme.accent }} />
          <span>{activeGroup?.title} — {activeItem?.label}</span>
        </span>
        {mobileMenuOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
      </button>

      <div className={`kav-ws-grid ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
        {/* Left Navigation Sidebar */}
        {!sidebarCollapsed && (
          <aside className={`kav-ws-sidebar ${mobileMenuOpen ? 'open-mobile' : ''}`} aria-label="Workspace Modules">
          <div className="kav-ws-search-wrap">
            <Search size={14} style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b', pointerEvents: 'none' }} />
            <input
              type="text"
              className="kav-ws-search-input"
              placeholder="Filter features (UPI, AI, HR...)"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
            />
            {filterText && (
              <button
                type="button"
                aria-label="Clear filter"
                onClick={() => setFilterText('')}
                style={{ position: 'absolute', right: '0.5rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', padding: '2px' }}
              >
                <X size={13} />
              </button>
            )}
          </div>

          {filteredGroups.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '1.25rem 0.5rem', fontSize: '0.78rem', color: '#64748b' }}>
              No modules match "{filterText}".
            </div>
          ) : (
            filteredGroups.map((grp) => {
              const theme = DOMAIN_THEMES[grp.domain || 'delivery'] || DOMAIN_THEMES.delivery;
              return (
                <div key={grp.id} className="kav-ws-group">
                  <div className="kav-ws-group-header">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', color: theme.text }}>
                      <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: theme.accent }} />
                      {grp.title}
                    </span>
                    <span style={{ color: '#475569', fontSize: '0.66rem' }}>{grp.items.length}</span>
                  </div>

                  <div className="kav-ws-nav-list">
                    {grp.items.map((item) => {
                      const isActive = item.id === activeId;
                      const tone = BADGE_TONES[item.badgeTone || 'neutral'] || BADGE_TONES.neutral;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handlePick(item.id)}
                          className={`kav-ws-nav-btn ${isActive ? 'active' : ''}`}
                          style={
                            isActive
                              ? {
                                  backgroundColor: theme.accentSoft,
                                  borderColor: theme.border,
                                  boxShadow: `inset 3px 0 0 ${theme.accent}`
                                }
                              : undefined
                          }
                        >
                          <span style={{ lineHeight: 1.35 }}>{item.label}</span>
                          {item.badge && (
                            <span
                              className="kav-ws-badge"
                              style={{
                                backgroundColor: tone.bg,
                                color: tone.color,
                                border: `1px solid ${tone.border}`
                              }}
                            >
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
          </aside>
        )}

        {/* Right Active Feature Canvas */}
        <main className="kav-ws-canvas">
          {activeItem && (
            <div
              className="kav-ws-banner"
              style={{
                background: activeTheme.bannerBg,
                borderColor: activeTheme.border
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.35rem' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '0.2rem 0.6rem',
                        borderRadius: '9999px',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        backgroundColor: activeTheme.accentSoft,
                        color: activeTheme.text,
                        border: `1px solid ${activeTheme.border}`
                      }}
                    >
                      <Layers size={11} /> {activeGroup?.title}
                    </span>
                    {activeItem.badge && (
                      <span
                        className="kav-ws-badge"
                        style={{
                          backgroundColor: (BADGE_TONES[activeItem.badgeTone || 'neutral'] || BADGE_TONES.neutral).bg,
                          color: (BADGE_TONES[activeItem.badgeTone || 'neutral'] || BADGE_TONES.neutral).color,
                          border: `1px solid ${(BADGE_TONES[activeItem.badgeTone || 'neutral'] || BADGE_TONES.neutral).border}`
                        }}
                      >
                        {activeItem.badge}
                      </span>
                    )}
                  </div>
                  <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#ffffff' }}>
                    {activeItem.label}
                  </h2>
                  <p style={{ margin: '0.35rem 0 0', fontSize: '0.86rem', color: '#cbd5e1', lineHeight: 1.55, maxWidth: '780px' }}>
                    {activeItem.shortDesc}
                  </p>
                </div>

                <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={() => setSidebarCollapsed((v) => !v)}
                    className="btn btn-secondary btn-sm hide-on-tablet-down"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.76rem' }}
                    title={sidebarCollapsed ? 'Show sidebar navigation' : 'Expand canvas width'}
                  >
                    {sidebarCollapsed ? <PanelLeftOpen size={13} /> : <PanelLeftClose size={13} />}
                    {sidebarCollapsed ? 'Show Sidebar' : 'Wide View'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFullscreenMode((v) => !v)}
                    className="btn btn-primary btn-sm"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.76rem' }}
                    title={fullscreenMode ? 'Exit full-screen mode' : 'Open feature in 100% full screen'}
                  >
                    {fullscreenMode ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                    {fullscreenMode ? 'Exit Full Screen' : 'Full Screen'}
                  </button>
                  {Array.isArray(activeItem.steps) && activeItem.steps.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowGuide((v) => !v)}
                      className="btn btn-secondary btn-sm"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        fontSize: '0.76rem',
                        borderColor: activeTheme.border
                      }}
                    >
                      <HelpCircle size={13} color={activeTheme.text} />
                      {showGuide ? 'Hide Guide' : 'How This Works'}
                    </button>
                  )}
                </div>
              </div>

              {showGuide && Array.isArray(activeItem.steps) && activeItem.steps.length > 0 && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                    gap: '0.6rem',
                    paddingTop: '0.65rem',
                    borderTop: '1px solid rgba(255,255,255,0.08)'
                  }}
                >
                  {activeItem.steps.map((stepText, idx) => (
                    <div
                      key={stepText}
                      style={{
                        padding: '0.55rem 0.75rem',
                        borderRadius: '10px',
                        backgroundColor: 'rgba(6, 11, 22, 0.75)',
                        border: '1px solid rgba(148, 163, 184, 0.16)',
                        fontSize: '0.78rem',
                        color: '#e2e8f0',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.5rem'
                      }}
                    >
                      <span
                        style={{
                          width: '20px',
                          height: '20px',
                          borderRadius: '50%',
                          backgroundColor: activeTheme.accentSoft,
                          color: activeTheme.text,
                          fontWeight: 800,
                          fontSize: '0.72rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}
                      >
                        {idx + 1}
                      </span>
                      <span style={{ lineHeight: 1.4 }}>{stepText}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="kav-ws-surface">{children}</div>
        </main>
      </div>
    </div>
  );
}
