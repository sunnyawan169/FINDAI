import type { ReactNode } from 'react';

interface Props {
  label: string;
  value: string | number;
  icon?: ReactNode;
  color?: string;
}

export default function StatCard({ label, value, icon, color = 'text-teal-300' }: Props) {
  return (
    <div className="bg-ops-800 rounded-xl border border-ops-600 p-5 flex items-center gap-4">
      {icon && <div className={`${color}`}>{icon}</div>}
      <div>
        <p className="text-2xl font-bold text-slate-100">{value}</p>
        <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500">{label}</p>
      </div>
    </div>
  );
}
