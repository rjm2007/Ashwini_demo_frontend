import type { ReactNode } from "react";

export interface BandStat { label: string; value: ReactNode }

export default function BandHeader({ title, subtitle, stats = [], action, count }: {
  title: string; subtitle?: string; stats?: BandStat[]; action?: ReactNode; count?: number;
}) {
  return <header className="page-heading">
    <div>
      <h1><strong>{title}<span aria-hidden="true" className="title-period">.</span></strong>{count != null && <span className="queue-count tnum">{count}</span>}</h1>
      {subtitle && <p>{subtitle}</p>}
    </div>
    {!!stats.length && <dl>{stats.map(s => <div key={s.label}>
      <dt>{s.label}</dt><dd className="tnum">{s.value}</dd>
    </div>)}</dl>}
    {action}
  </header>;
}

export function SkyButton({ children, onClick, type = "button" }: {
  children: ReactNode; onClick?: () => void; type?: "button" | "submit";
}) {
  return <button className="action" type={type} onClick={onClick}>{children}</button>;
}
