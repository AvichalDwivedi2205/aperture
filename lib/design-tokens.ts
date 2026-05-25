export const C = {
  primary: '#3B82F6', primaryLight: '#EFF6FF', primaryMid: '#DBEAFE', primaryDark: '#1D4ED8',
  teal: '#0D9488', tealLight: '#F0FDFA', tealMid: '#CCFBF1',
  bg: '#F8FAFC', surface: '#FFFFFF', border: '#E2E8F0', borderLight: '#F1F5F9',
  text: '#0F172A', textSec: '#475569', textTer: '#94A3B8', textMuted: '#CBD5E1',
  green: '#22C55E', greenLight: '#F0FDF4', greenDark: '#16A34A',
  amber: '#F59E0B', amberLight: '#FFFBEB', amberDark: '#D97706',
  red: '#EF4444', redLight: '#FEF2F2', redDark: '#DC2626',
  purple: '#8B5CF6', purpleLight: '#F5F3FF', purpleDark: '#7C3AED',
};

export const R = { sm: 6, md: 8, lg: 12, xl: 16, pill: 9999 };
export const SH = {
  sm: '0 1px 2px rgba(0,0,0,0.04)',
  md: '0 2px 8px rgba(0,0,0,0.06)',
  lg: '0 8px 24px rgba(0,0,0,0.08)',
};

export const STAGES = [
  { key: 'Applied', label: 'Applied', color: C.textTer },
  { key: 'ATS Screened', label: 'ATS Screened', color: C.primary },
  { key: 'Shortlisted', label: 'Shortlisted', color: C.teal },
  { key: 'Plan Failed', label: 'Plan Failed', color: C.red },
  { key: 'Interview Invited', label: 'Interview Invited', color: C.amber },
  { key: 'Interview Completed', label: 'Completed', color: C.purple },
  { key: 'Evaluation Failed', label: 'Eval Failed', color: C.red },
  { key: 'Reviewed', label: 'Reviewed', color: C.primaryDark },
  { key: 'Moved Forward', label: 'Moved Forward', color: C.green },
  { key: 'Rejected', label: 'Rejected', color: C.red },
  { key: 'Processing Failed', label: 'Processing Failed', color: C.red },
] as const;

export function stageColor(key: string): string {
  return STAGES.find(s => s.key === key)?.color ?? C.textTer;
}

export function stageLabel(key: string): string {
  return STAGES.find(s => s.key === key)?.label ?? key;
}
