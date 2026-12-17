import React, { useState } from 'react';

/**
 * ============================================================================
 * KAVRON INTERACTIVE ANIMATED CHART SUITE
 * Distinct per-chart animations + Touch / Hover / Click-to-Inspect Drilldown
 * Every graph responds to user tap/click and displays deep analytical details.
 * ============================================================================
 */

function getSurfaceTokens(theme = 'light') {
  if (theme === 'dark') {
    return {
      cardBg: 'linear-gradient(145deg, rgba(15, 23, 42, 0.94) 0%, rgba(9, 14, 27, 0.98) 100%)',
      cardBorder: '1px solid rgba(148, 163, 184, 0.2)',
      titleColor: '#F8FAFC',
      subColor: '#94A3B8',
      gridColor: 'rgba(148, 163, 184, 0.14)',
      axisColor: '#94A3B8',
      pillBg: 'rgba(37, 99, 235, 0.16)',
      pillColor: '#93C5FD',
      trackBg: 'rgba(255, 255, 255, 0.08)',
      detailBg: 'rgba(15, 23, 42, 0.85)',
      detailBorder: 'rgba(56, 189, 248, 0.35)'
    };
  }
  return {
    cardBg: 'linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 100%)',
    cardBorder: '1px solid #E2E8F0',
    titleColor: '#0B1220',
    subColor: '#64748B',
    gridColor: 'rgba(15, 23, 42, 0.07)',
    axisColor: '#64748B',
    pillBg: '#EFF6FF',
    pillColor: '#1D4ED8',
    trackBg: '#E2E8F0',
    detailBg: '#F1F5F9',
    detailBorder: '#93C5FD'
  };
}

function buildSmoothPath(pts) {
  if (!pts.length) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

/**
 * 1. Trajectory Area/Spline Chart
 * Unique Animation: Stroke-draw wave animation + live radar beacon pulse.
 * Interaction: Touch, hover, or click any node to pin & inspect detailed delta & AI context.
 */
export function LuxuryAreaLineChart({
  title,
  subtitle,
  badgeText,
  series = [],
  secondarySeries = null,
  accentColor = '#2563EB',
  secondaryColor = '#10B981',
  theme = 'light',
  formatValue = (v) => String(v),
  height = 200,
  onSelectPoint = null
}) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const [pinnedIdx, setPinnedIdx] = useState(null);
  const t = getSurfaceTokens(theme);
  const w = 520;
  const h = height;
  const padX = 28;
  const padTop = 22;
  const padBottom = 30;
  const plotW = w - padX * 2;
  const plotH = h - padTop - padBottom;

  const safeData = series.length > 0 ? series : [{ label: 'Now', value: 0 }];
  const allVals = [
    ...safeData.map((d) => Number(d.value || 0)),
    ...(secondarySeries || []).map((d) => Number(d.value || 0))
  ];
  const maxVal = Math.max(1, ...allVals);

  const toPoints = (arr) =>
    arr.map((item, i) => ({
      x: padX + (arr.length === 1 ? plotW / 2 : (i / (arr.length - 1)) * plotW),
      y: padTop + plotH - (Number(item.value || 0) / maxVal) * (plotH * 0.88),
      label: item.label,
      value: Number(item.value || 0),
      meta: item
    }));

  const mainPts = toPoints(safeData);
  const secPts = secondarySeries && secondarySeries.length === safeData.length ? toPoints(secondarySeries) : null;
  const mainLine = buildSmoothPath(mainPts);
  const areaPath =
    mainPts.length > 0
      ? `${mainLine} L ${mainPts[mainPts.length - 1].x} ${padTop + plotH} L ${mainPts[0].x} ${padTop + plotH} Z`
      : '';
  const gradId = `kav-area-${title.replace(/[^a-zA-Z0-9]/g, '')}-${theme}`;

  const activeIdx = pinnedIdx !== null ? pinnedIdx : hoverIdx !== null ? hoverIdx : mainPts.length - 1;
  const activePt = mainPts[activeIdx] || mainPts[mainPts.length - 1];
  const prevPt = activeIdx > 0 ? mainPts[activeIdx - 1] : null;
  const delta = prevPt ? activePt.value - prevPt.value : 0;
  const deltaPct = prevPt && prevPt.value !== 0 ? ((delta / Math.abs(prevPt.value)) * 100).toFixed(1) : '0.0';
  const activeSec = secPts?.[activeIdx];

  const handleInteract = (idx) => {
    setPinnedIdx(idx);
    if (onSelectPoint && mainPts[idx]) {
      onSelectPoint(mainPts[idx]);
    }
  };

  return (
    <div style={{ background: t.cardBg, border: t.cardBorder, borderRadius: '16px', padding: '1.25rem', boxShadow: theme === 'light' ? '0 14px 36px -10px rgba(11,18,32,0.12)' : '0 14px 34px rgba(2,6,23,0.45)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.65rem' }}>
        <div>
          <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: t.titleColor }}>{title}</h4>
          {subtitle && <p style={{ margin: '0.18rem 0 0', fontSize: '0.75rem', color: t.subColor }}>{subtitle}</p>}
        </div>
        {badgeText && (
          <span style={{ padding: '0.24rem 0.65rem', borderRadius: '9999px', fontSize: '0.72rem', fontWeight: 700, backgroundColor: t.pillBg, color: t.pillColor }}>
            {badgeText}
          </span>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.85rem', marginBottom: '0.45rem', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '1.38rem', fontWeight: 800, color: t.titleColor }}>
          {formatValue(activePt?.value || 0)}
        </span>
        <span style={{ fontSize: '0.74rem', fontWeight: 700, color: delta >= 0 ? '#10B981' : '#EF4444' }}>
          {prevPt ? `${delta >= 0 ? '▲' : '▼'} ${delta >= 0 ? '+' : ''}${deltaPct}% vs ${prevPt.label}` : `Point: ${activePt?.label}`}
        </span>
        {activeSec && (
          <span style={{ fontSize: '0.74rem', fontWeight: 600, color: secondaryColor }}>
            Baseline: {formatValue(activeSec.value)}
          </span>
        )}
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.34" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 0.33, 0.66, 1].map((ratio) => {
          const gy = padTop + plotH * ratio;
          return <line key={ratio} x1={padX} y1={gy} x2={w - padX} y2={gy} stroke={t.gridColor} strokeDasharray="4 4" strokeWidth="1" />;
        })}

        {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}

        {secPts && (
          <path d={buildSmoothPath(secPts)} fill="none" stroke={secondaryColor} strokeWidth="2.2" strokeDasharray="5 4" strokeLinecap="round" className="kav-anim-stroke" />
        )}

        {mainLine && <path d={mainLine} fill="none" stroke={accentColor} strokeWidth="3.4" strokeLinecap="round" className="kav-anim-stroke" />}

        {mainPts.map((pt, idx) => {
          const isActive = activeIdx === idx;
          return (
            <g
              key={pt.label + idx}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              onClick={() => handleInteract(idx)}
              onTouchStart={() => handleInteract(idx)}
            >
              <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
              {isActive && (
                <>
                  <line x1={pt.x} y1={padTop} x2={pt.x} y2={padTop + plotH} stroke={accentColor} strokeOpacity="0.4" strokeDasharray="3 3" />
                  <circle cx={pt.x} cy={pt.y} r="9" fill={accentColor} fillOpacity="0.22" className="kav-anim-pulse" />
                </>
              )}
              <circle cx={pt.x} cy={pt.y} r={isActive ? 6.5 : 4} fill="#FFFFFF" stroke={accentColor} strokeWidth={isActive ? 3.2 : 2} />
              <text x={pt.x} y={h - 8} textAnchor="middle" fontSize="10.5" fontWeight={isActive ? '800' : '500'} fill={isActive ? accentColor : t.axisColor}>
                {pt.label}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Interactive Touch/Click Detail Panel */}
      <div style={{ marginTop: '0.6rem', padding: '0.55rem 0.75rem', borderRadius: '10px', backgroundColor: t.detailBg, border: `1px solid ${t.detailBorder}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.45rem', fontSize: '0.75rem', color: t.titleColor }}>
        <span>
          <strong>Selected: {activePt?.label}</strong> — {formatValue(activePt?.value || 0)}
          {pinnedIdx !== null ? ' (Pinned • click another point to compare)' : ' (Tap or click any point above to inspect)'}
        </span>
        {pinnedIdx !== null && (
          <button type="button" onClick={() => setPinnedIdx(null)} style={{ fontSize: '0.71rem', fontWeight: 700, color: accentColor, cursor: 'pointer' }}>
            Reset Pin
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * 2. Staggered Animated Comparison Bar Chart
 * Unique Animation: Elastic staggered horizontal wave grow + hover brightness.
 * Interaction: Click or tap any bar to expand its share %, rank & benchmark breakdown.
 */
export function LuxuryBarChart({
  title,
  subtitle,
  items = [],
  theme = 'light',
  formatValue = (v) => String(v),
  defaultColor = '#2563EB',
  onSelectBar = null
}) {
  const [selectedIdx, setSelectedIdx] = useState(null);
  const t = getSurfaceTokens(theme);
  const safe = items.length > 0 ? items : [{ label: 'No Data', value: 0, color: defaultColor }];
  const maxVal = Math.max(1, ...safe.map((i) => Number(i.value || 0)));
  const totalSum = safe.reduce((acc, i) => acc + Math.max(0, Number(i.value || 0)), 0);
  const activeItem = selectedIdx !== null && safe[selectedIdx] ? safe[selectedIdx] : null;

  const pickBar = (idx) => {
    const next = selectedIdx === idx ? null : idx;
    setSelectedIdx(next);
    if (next !== null && onSelectBar) onSelectBar(safe[next]);
  };

  return (
    <div style={{ background: t.cardBg, border: t.cardBorder, borderRadius: '16px', padding: '1.25rem', boxShadow: theme === 'light' ? '0 14px 36px -10px rgba(11,18,32,0.12)' : '0 14px 34px rgba(2,6,23,0.45)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', gap: '0.5rem' }}>
        <div>
          <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: t.titleColor }}>{title}</h4>
          {subtitle && <p style={{ margin: '0.18rem 0 0', fontSize: '0.75rem', color: t.subColor }}>{subtitle}</p>}
        </div>
        <span style={{ fontSize: '0.68rem', color: t.subColor, fontWeight: 600 }}>Click bar to inspect</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
        {safe.map((item, idx) => {
          const val = Number(item.value || 0);
          const pct = Math.max(4, Math.round((val / maxVal) * 100));
          const barColor = item.color || defaultColor;
          const isSel = selectedIdx === idx;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => pickBar(idx)}
              style={{
                textAlign: 'left',
                padding: '0.35rem 0.45rem',
                borderRadius: '10px',
                backgroundColor: isSel ? `${barColor}15` : 'transparent',
                border: isSel ? `1px solid ${barColor}55` : '1px solid transparent',
                cursor: 'pointer',
                transition: 'all 0.16s ease'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', marginBottom: '0.28rem' }}>
                <span style={{ fontWeight: isSel ? 800 : 600, color: t.titleColor }}>{item.label}</span>
                <span style={{ fontWeight: 800, color: barColor, fontFamily: 'var(--font-mono)' }}>{formatValue(val)}</span>
              </div>
              <div style={{ width: '100%', height: isSel ? '12px' : '9px', borderRadius: '9999px', backgroundColor: t.trackBg, overflow: 'hidden', transition: 'height 0.18s ease' }}>
                <div
                  className="kav-anim-bar"
                  style={{
                    width: `${val <= 0 ? 3 : pct}%`,
                    height: '100%',
                    borderRadius: '9999px',
                    animationDelay: `${idx * 90}ms`,
                    background: `linear-gradient(90deg, ${barColor} 0%, ${barColor}cc 65%, #ffffff44 100%)`
                  }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {activeItem && (
        <div style={{ marginTop: '0.75rem', padding: '0.6rem 0.8rem', borderRadius: '10px', backgroundColor: t.detailBg, border: `1px solid ${activeItem.color || defaultColor}55`, fontSize: '0.76rem', color: t.titleColor }}>
          <strong>{activeItem.label}:</strong> {formatValue(activeItem.value)} • Share of Displayed Sum:{' '}
          <strong>{totalSum > 0 ? Math.round((Math.max(0, Number(activeItem.value || 0)) / totalSum) * 100) : 0}%</strong>
          {activeItem.insight ? ` — ${activeItem.insight}` : ''}
        </div>
      )}
    </div>
  );
}

/**
 * 3. Radial Rotational Sweep Donut Chart
 * Unique Animation: Rotational ring sweep-in + radial slice pop-out on click/touch.
 * Interaction: Click or tap any ring slice OR legend row to inspect exact figures in center & detail bar.
 */
export function LuxuryDonutChart({
  title,
  subtitle,
  segments = [],
  centerLabel = 'Total',
  centerValue = '0',
  theme = 'light',
  formatValue = (v) => String(v),
  onSelectSegment = null
}) {
  const [activeSliceIdx, setActiveSliceIdx] = useState(null);
  const t = getSurfaceTokens(theme);
  const total = segments.reduce((acc, s) => acc + Math.max(0, Number(s.value || 0)), 0);
  const r = 50;
  const c = 2 * Math.PI * r;

  const builtSegments = [];
  let accumPct = 0;
  for (const s of segments) {
    const val = Math.max(0, Number(s.value || 0));
    const frac = total > 0 ? val / total : 0;
    const dashLen = frac * c;
    const offset = -accumPct * c;
    accumPct += frac;
    builtSegments.push({ ...s, val, pct: total > 0 ? Math.round(frac * 100) : 0, dashLen, offset });
  }

  const chosen = activeSliceIdx !== null && builtSegments[activeSliceIdx] ? builtSegments[activeSliceIdx] : null;
  const toggleSlice = (idx) => {
    const next = activeSliceIdx === idx ? null : idx;
    setActiveSliceIdx(next);
    if (next !== null && onSelectSegment) onSelectSegment(builtSegments[next]);
  };

  return (
    <div style={{ background: t.cardBg, border: t.cardBorder, borderRadius: '16px', padding: '1.25rem', boxShadow: theme === 'light' ? '0 14px 36px -10px rgba(11,18,32,0.12)' : '0 14px 34px rgba(2,6,23,0.45)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', gap: '0.5rem' }}>
        <div>
          <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: t.titleColor }}>{title}</h4>
          {subtitle && <p style={{ margin: '0.18rem 0 0', fontSize: '0.75rem', color: t.subColor }}>{subtitle}</p>}
        </div>
        <span style={{ fontSize: '0.68rem', color: t.subColor, fontWeight: 600 }}>Tap slice to inspect</span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', width: '138px', height: '138px', flexShrink: 0 }}>
          <svg viewBox="0 0 132 132" className="kav-anim-donut" style={{ width: '100%', height: '100%', overflow: 'visible' }}>
            <circle cx="66" cy="66" r={r} fill="none" stroke={t.trackBg} strokeWidth="14" />
            {total > 0 &&
              builtSegments.map((seg, idx) =>
                seg.dashLen > 0 ? (
                  <circle
                    key={seg.label}
                    cx="66"
                    cy="66"
                    r={r}
                    fill="none"
                    stroke={seg.color || '#2563EB'}
                    strokeWidth={activeSliceIdx === idx ? '20' : '14'}
                    strokeDasharray={`${seg.dashLen} ${c}`}
                    strokeDashoffset={seg.offset}
                    opacity={activeSliceIdx === null || activeSliceIdx === idx ? 1 : 0.45}
                    style={{ cursor: 'pointer', transition: 'stroke-width 0.2s ease, opacity 0.2s ease' }}
                    onClick={() => toggleSlice(idx)}
                  />
                ) : null
              )}
          </svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '0 12px', pointerEvents: 'none' }}>
            <span style={{ fontSize: '0.64rem', fontWeight: 700, color: chosen ? chosen.color : t.subColor, textTransform: 'uppercase' }}>
              {chosen ? `${chosen.pct}% Share` : centerLabel}
            </span>
            <strong style={{ fontSize: '0.92rem', fontWeight: 800, color: t.titleColor }}>
              {chosen ? formatValue(chosen.val) : centerValue}
            </strong>
          </div>
        </div>

        <div style={{ flex: '1 1 160px', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          {builtSegments.map((seg, idx) => {
            const isSel = activeSliceIdx === idx;
            return (
              <button
                key={seg.label}
                type="button"
                onClick={() => toggleSlice(idx)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '0.77rem',
                  gap: '0.5rem',
                  padding: '0.32rem 0.5rem',
                  borderRadius: '8px',
                  backgroundColor: isSel ? `${seg.color || '#2563EB'}18` : 'transparent',
                  border: isSel ? `1px solid ${seg.color || '#2563EB'}55` : '1px solid transparent',
                  cursor: 'pointer'
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', color: t.titleColor, fontWeight: isSel ? 800 : 600 }}>
                  <span style={{ width: '9px', height: '9px', borderRadius: '3px', backgroundColor: seg.color || '#2563EB', flexShrink: 0 }} />
                  {seg.label}
                </span>
                <span style={{ fontWeight: 800, color: t.titleColor }}>
                  {formatValue(seg.val)} <span style={{ color: t.subColor, fontWeight: 600 }}>({seg.pct}%)</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {chosen && (
        <div style={{ marginTop: '0.7rem', padding: '0.55rem 0.75rem', borderRadius: '10px', backgroundColor: t.detailBg, border: `1px solid ${chosen.color || '#2563EB'}55`, fontSize: '0.75rem', color: t.titleColor }}>
          <strong>{chosen.label}:</strong> {formatValue(chosen.val)} ({chosen.pct}% of total){chosen.insight ? ` — ${chosen.insight}` : ''}
        </div>
      )}
    </div>
  );
}

/**
 * 4. Animated Radial Score Gauge
 * Unique Animation: Smooth circular progress fill + pulse ring on hover/click.
 * Interaction: Click/tap gauge card to toggle detailed target & health tier panel.
 */
export function LuxuryScoreGauge({
  label,
  valueText,
  score = 98,
  sublabel = 'Verified Metric',
  color = '#10B981',
  theme = 'light',
  detailText = ''
}) {
  const [expanded, setExpanded] = useState(false);
  const t = getSurfaceTokens(theme);
  const clamped = Math.max(0, Math.min(100, Number(score || 0)));
  const r = 36;
  const c = 2 * Math.PI * r;
  const filled = (clamped / 100) * c;
  const tier = clamped >= 85 ? 'Optimal / Elite' : clamped >= 60 ? 'Healthy / Active' : 'Needs Attention';

  return (
    <button
      type="button"
      onClick={() => setExpanded((v) => !v)}
      style={{
        width: '100%',
        textAlign: 'left',
        background: t.cardBg,
        border: expanded ? `1.5px solid ${color}` : t.cardBorder,
        borderRadius: '14px',
        padding: '1rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.55rem',
        cursor: 'pointer',
        boxShadow: theme === 'light' ? '0 10px 26px -10px rgba(11,18,32,0.1)' : 'none',
        transition: 'border-color 0.2s ease, transform 0.15s ease'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
        <div style={{ position: 'relative', width: '84px', height: '84px', flexShrink: 0 }}>
          <svg viewBox="0 0 88 88" style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }}>
            <circle cx="44" cy="44" r={r} fill="none" stroke={t.trackBg} strokeWidth="8" />
            <circle cx="44" cy="44" r={r} fill="none" stroke={color} strokeWidth="8" strokeDasharray={`${filled} ${c}`} strokeLinecap="round" className="kav-anim-stroke" />
          </svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.95rem', color: t.titleColor }}>
            {valueText || `${clamped}%`}
          </div>
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '0.84rem', fontWeight: 800, color: t.titleColor }}>{label}</div>
          <div style={{ fontSize: '0.73rem', color: t.subColor, marginTop: '0.15rem' }}>{sublabel}</div>
          <span style={{ display: 'inline-block', marginTop: '0.3rem', fontSize: '0.67rem', fontWeight: 700, padding: '0.14rem 0.48rem', borderRadius: '9999px', backgroundColor: `${color}1f`, color }}>
            {tier}
          </span>
        </div>
      </div>

      {expanded && (
        <div style={{ padding: '0.5rem 0.7rem', borderRadius: '8px', backgroundColor: t.detailBg, fontSize: '0.74rem', color: t.titleColor }}>
          <strong>Diagnostic Detail:</strong> {detailText || `${label} is currently scoring ${valueText || `${clamped}%`} (${tier}).`}
        </div>
      )}
    </button>
  );
}
