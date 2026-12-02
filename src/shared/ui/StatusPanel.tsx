import type { ReactNode } from 'react';
export function StatusPanel({ title, message, actions, screen = false, alert = false }: { title: string; message: string; actions?: ReactNode; screen?: boolean; alert?: boolean }) {
  return <section className={`ik-state${screen ? ' ik-state--screen' : ''}`} role={alert ? 'alert' : undefined}><h1>{title}</h1><p>{message}</p>{actions && <div className="ik-actions">{actions}</div>}</section>;
}
