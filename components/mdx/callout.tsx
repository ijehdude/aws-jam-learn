import type { ReactNode } from 'react';
import { AlertTriangle, BadgeCheck, Coins, ShieldAlert } from 'lucide-react';

type CalloutType = 'gotcha' | 'exam' | 'cost' | 'security';

const CONFIG: Record<CalloutType, { label: string; icon: typeof AlertTriangle; color: string; bg: string }> = {
  gotcha: { label: 'Gotcha', icon: AlertTriangle, color: 'var(--hint)', bg: 'var(--hint-soft)' },
  exam: { label: 'Exam tell', icon: BadgeCheck, color: 'var(--accent)', bg: 'var(--accent-soft)' },
  cost: { label: 'Cost', icon: Coins, color: 'var(--correct)', bg: 'var(--correct-soft)' },
  security: { label: 'Security', icon: ShieldAlert, color: 'var(--incorrect)', bg: 'var(--incorrect-soft)' },
};

export function Callout({ type = 'gotcha', children }: { type?: CalloutType; children: ReactNode }) {
  const config = CONFIG[type] ?? CONFIG.gotcha;
  const Icon = config.icon;
  return (
    <aside
      className="my-6 rounded-[8px] border px-4 py-3"
      style={{ borderColor: config.color, background: config.bg }}
    >
      <div className="mb-1.5 flex items-center gap-1.5 text-[0.7rem] font-semibold uppercase tracking-wider" style={{ color: config.color }}>
        <Icon size={13} aria-hidden />
        {config.label}
      </div>
      <div className="text-sm leading-relaxed [&>p]:my-1 [&>p:first-child]:mt-0 [&>p:last-child]:mb-0">
        {children}
      </div>
    </aside>
  );
}
