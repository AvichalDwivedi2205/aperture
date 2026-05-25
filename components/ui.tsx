"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { C, R, SH, stageColor, stageLabel } from "@/lib/design-tokens";

const IP: Record<string, ReactNode> = {
  'grid': <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
  'briefcase': <><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></>,
  'users': <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></>,
  'user': <><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></>,
  'settings': <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></>,
  'globe': <><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></>,
  'mic': <><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></>,
  'search': <><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></>,
  'filter': <><line x1="4" y1="6" x2="20" y2="6"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="11" y1="18" x2="13" y2="18"/></>,
  'plus': <><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></>,
  'chevron-right': <polyline points="9 18 15 12 9 6"/>,
  'chevron-left': <polyline points="15 18 9 12 15 6"/>,
  'chevron-down': <polyline points="6 9 12 15 18 9"/>,
  'arrow-left': <><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></>,
  'more-h': <><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></>,
  'mail': <><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></>,
  'phone': <><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></>,
  'map-pin': <><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></>,
  'calendar': <><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></>,
  'download': <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></>,
  'check': <polyline points="20 6 9 17 4 12"/>,
  'x': <><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></>,
  'external': <><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></>,
  'star': <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>,
  'alert-tri': <><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></>,
  'file-text': <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/></>,
  'bar-chart': <><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/></>,
  'clock': <><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></>,
  'repeat': <><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></>,
  'zap': <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>,
  'trending-up': <><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></>,
  'award': <><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></>,
  'eye': <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></>,
  'send': <><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></>,
  'link': <><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></>,
  'play': <polygon points="5 3 19 12 5 21 5 3"/>,
  'copy': <><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></>,
  'upload': <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></>,
  'hash': <><line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="10" y1="3" x2="8" y2="21"/><line x1="16" y1="3" x2="14" y2="21"/></>,
  'message': <><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></>,
  'shield': <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></>,
  'target': <><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></>,
  'list': <><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></>,
  'trash': <><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></>,
};

export function Icon({ name, size = 18, color, style, className }: {
  name: string; size?: number; color?: string; style?: CSSProperties; className?: string;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color || 'currentColor'} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className} style={{ flexShrink: 0, display: 'inline-block', verticalAlign: 'middle', ...style }}>
      {IP[name]}
    </svg>
  );
}

export function Avatar({ name, size = 36, color }: { name: string; size?: number; color?: string }) {
  const initials = name.split(' ').map(n => n[0]).join('').slice(0, 2);
  const hue = name.split('').reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  const bg = color || `oklch(0.92 0.04 ${hue})`;
  const fg = color ? '#fff' : `oklch(0.45 0.08 ${hue})`;
  return (
    <div style={{ width: size, height: size, borderRadius: R.pill, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: size * 0.38, color: fg, flexShrink: 0, letterSpacing: '-0.02em' }}>
      {initials}
    </div>
  );
}

export function StageBadge({ stage, small }: { stage: string; small?: boolean }) {
  const col = stageColor(stage);
  const label = stageLabel(stage);
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: small ? '2px 8px' : '3px 10px', borderRadius: R.pill, fontSize: small ? 11 : 12, fontWeight: 500, background: col + '14', color: col, whiteSpace: 'nowrap' }}>
      <span style={{ width: 6, height: 6, borderRadius: R.pill, background: col, flexShrink: 0 }} />
      {label}
    </span>
  );
}

export function ScoreBadge({ value, size = 'md' }: { value?: number | null; size?: 'sm' | 'md' }) {
  if (value == null) return <span style={{ color: C.textMuted, fontSize: 13 }}>—</span>;
  const col = value >= 80 ? C.green : value >= 60 ? C.amber : C.red;
  const bg = value >= 80 ? C.greenLight : value >= 60 ? C.amberLight : C.redLight;
  const s = size === 'sm' ? { fontSize: 12, padding: '2px 8px' } : { fontSize: 13, padding: '3px 10px' };
  return (
    <span style={{ ...s, borderRadius: R.pill, background: bg, color: col, fontWeight: 600, display: 'inline-block' }}>
      {value}
    </span>
  );
}

export function RecBadge({ rec }: { rec?: string | null }) {
  if (!rec) return null;
  const map: Record<string, { label: string; bg: string; color: string; icon: string }> = {
    'strong-fit': { label: 'Strong Fit', bg: C.greenLight, color: C.greenDark, icon: 'check' },
    'Strong Fit': { label: 'Strong Fit', bg: C.greenLight, color: C.greenDark, icon: 'check' },
    'Moved Forward': { label: 'Strong Fit', bg: C.greenLight, color: C.greenDark, icon: 'check' },
    'maybe': { label: 'Maybe', bg: C.amberLight, color: C.amberDark, icon: 'alert-tri' },
    'Maybe': { label: 'Maybe', bg: C.amberLight, color: C.amberDark, icon: 'alert-tri' },
    'Needs Manual Review': { label: 'Maybe', bg: C.amberLight, color: C.amberDark, icon: 'alert-tri' },
    'low-priority': { label: 'Low Priority', bg: C.redLight, color: C.redDark, icon: 'x' },
    'Low Priority': { label: 'Low Priority', bg: C.redLight, color: C.redDark, icon: 'x' },
    'Rejected': { label: 'Rejected', bg: C.redLight, color: C.redDark, icon: 'x' },
  };
  const m = map[rec] || { label: rec, bg: C.amberLight, color: C.amberDark, icon: 'alert-tri' };
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 10px', borderRadius: R.pill, fontSize: 12, fontWeight: 600, background: m.bg, color: m.color }}>
      <Icon name={m.icon} size={13} color={m.color} />
      {m.label}
    </span>
  );
}

export function Tag({ children, active }: { children: ReactNode; active?: boolean }) {
  return (
    <span style={{ display: 'inline-block', padding: '3px 10px', borderRadius: R.pill, fontSize: 12, fontWeight: 500, background: active ? C.primaryMid : C.borderLight, color: active ? C.primaryDark : C.textSec, border: `1px solid ${active ? C.primaryMid : C.border}` }}>
      {children}
    </span>
  );
}

export function Btn({ children, variant = 'secondary', size = 'md', icon, onClick, style: sx, disabled, type }: {
  children?: ReactNode; variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg'; icon?: string; onClick?: () => void;
  style?: CSSProperties; disabled?: boolean; type?: 'submit' | 'button';
}) {
  const [hovered, setHovered] = useState(false);
  const base: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, border: 'none', cursor: disabled ? 'default' : 'pointer', fontFamily: 'inherit', fontWeight: 500, borderRadius: R.md, transition: 'all 0.15s', opacity: disabled ? 0.5 : 1 };
  const sizes: Record<string, CSSProperties> = { sm: { fontSize: 13, padding: '6px 12px' }, md: { fontSize: 13, padding: '8px 16px' }, lg: { fontSize: 14, padding: '10px 20px' } };
  const variants: Record<string, CSSProperties> = {
    primary: { background: hovered ? C.primaryDark : C.primary, color: '#fff' },
    secondary: { background: hovered ? C.borderLight : C.surface, color: C.text, boxShadow: `inset 0 0 0 1px ${C.border}` },
    ghost: { background: hovered ? C.borderLight : 'transparent', color: C.textSec },
    danger: { background: hovered ? C.redDark : C.red, color: '#fff' },
  };
  return (
    <button type={type} style={{ ...base, ...sizes[size], ...variants[variant], ...sx }} onClick={onClick} disabled={disabled} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      {icon && <Icon name={icon} size={15} />}
      {children}
    </button>
  );
}

export function ScoreBar({ label, value, max = 100, color }: { label: string; value: number; max?: number; color?: string }) {
  const col = color || (value >= 80 ? C.green : value >= 60 ? C.amber : C.red);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <span style={{ fontSize: 13, color: C.textSec, width: 120, flexShrink: 0 }}>{label}</span>
      <div style={{ flex: 1, height: 6, borderRadius: R.pill, background: C.borderLight }}>
        <div style={{ width: `${(value / max) * 100}%`, height: '100%', borderRadius: R.pill, background: col, transition: 'width 0.6s ease' }} />
      </div>
      <span style={{ fontSize: 13, fontWeight: 600, color: col, width: 32, textAlign: 'right' }}>{value}</span>
    </div>
  );
}

export function SectionHeader({ title, action, actionLabel, actionIcon, style: sx }: {
  title: string; action?: () => void; actionLabel?: string; actionIcon?: string; style?: CSSProperties;
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, ...sx }}>
      <h3 style={{ fontSize: 15, fontWeight: 600, color: C.text }}>{title}</h3>
      {action && <Btn variant="ghost" size="sm" icon={actionIcon} onClick={action}>{actionLabel}</Btn>}
    </div>
  );
}

export function Card({ children, onClick, style: sx, hover: showHover }: {
  children: ReactNode; onClick?: () => void; style?: CSSProperties; hover?: boolean;
}) {
  const [hov, setHov] = useState(false);
  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        background: C.surface, borderRadius: R.lg, border: `1px solid ${hov && showHover ? C.primary + '40' : C.border}`,
        padding: 20, cursor: onClick ? 'pointer' : 'default',
        transition: 'all 0.15s', boxShadow: hov && showHover ? SH.md : SH.sm, ...sx,
      }}
    >
      {children}
    </div>
  );
}

export function MetricDisplay({ label, value, color, sub }: { label: string; value: number | string; color?: string; sub?: string }) {
  return (
    <div>
      <div style={{ fontSize: 22, fontWeight: 700, color: color || C.text, letterSpacing: '-0.02em' }}>{value}</div>
      <div style={{ fontSize: 12, fontWeight: 500, color: C.textTer, marginTop: 2 }}>{label}</div>
      {sub && <div style={{ fontSize: 11, color: C.textTer, marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

export function EmptyState({ icon, title, desc }: { icon?: string; title: string; desc?: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 48, color: C.textTer }}>
      <Icon name={icon || 'search'} size={40} color={C.textMuted} />
      <div style={{ fontSize: 15, fontWeight: 600, color: C.textSec, marginTop: 12 }}>{title}</div>
      {desc && <div style={{ fontSize: 13, marginTop: 4 }}>{desc}</div>}
    </div>
  );
}

export function FilterPill({ label, count, active, onClick }: {
  label: string; count?: number; active?: boolean; onClick: () => void;
}) {
  return (
    <button onClick={onClick} style={{
      display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 12px', borderRadius: R.pill, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 500, fontFamily: 'inherit', whiteSpace: 'nowrap', transition: 'all 0.15s',
      background: active ? C.primary + '14' : 'transparent', color: active ? C.primary : C.textSec,
    }}>
      {label}
      {count != null && count > 0 && <span style={{ fontSize: 11, fontWeight: 600, opacity: 0.7 }}>{count}</span>}
    </button>
  );
}
