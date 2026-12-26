import { useEffect, useRef, type ReactNode } from 'react';
import { ApiError, type Page } from '../api/client';

const icons = {
  home: 'M3 11.5 12 4l9 7.5M5.5 10v10h13V10M9.5 20v-6h5v6',
  search: 'm16 16 4 4M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  pin: 'M20 10c0 5-8 10-8 10s-8-5-8-10a8 8 0 1 1 16 0ZM14.5 10a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0Z',
  heart: 'M20.8 5.7a5 5 0 0 0-7 0L12 7.5l-1.8-1.8a5 5 0 0 0-7 7l1.8 1.8L12 21l7-6.5 1.8-1.8a5 5 0 0 0 0-7Z',
  shield: 'M12 22s7-3.5 7-10V5l-7-3-7 3v7c0 6.5 7 10 7 10Zm-3-10 2 2 4-4',
  star: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  back: 'M20 12H5m6 6-6-6 6-6',
  chevron: 'm9 18 6-6-6-6',
  tune: 'M4 7h16M4 17h16M9 4v6m6 4v6',
  bell: 'M6 9a6 6 0 0 1 12 0c0 7 2 7 2 8H4c0-1 2-1 2-8m4 11h4',
  bed: 'M3 18V6m18 12v-7a2 2 0 0 0-2-2h-8v6m-8 0h18M8 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  close: 'm6 6 12 12M6 18 18 6',
  plus: 'M12 5v14M5 12h14',
  chat: 'M20.5 11.5a8.5 8.5 0 0 1-12.3 7.6L4 20l1-4a8.5 8.5 0 1 1 15.5-4.5Zm-12 0h7',
  menu: 'M4 6h16M4 12h16M4 18h16',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m12-14a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  users: 'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2m9.5-14a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm8.5 14v-2a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8',
  wallet: 'M19 8V6a2 2 0 0 0-2-2H6a3 3 0 0 0 0 6h13a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a3 3 0 0 1-3-3V7m18 6h-4a2 2 0 0 0 0 4h4',
  flag: 'M5 21V4m0 1c5-4 8 4 14 0v11c-6 4-9-4-14 0',
  activity: 'M3 12h4l3-6 4 12 3-6h4',
  ban: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM6 6l12 12',
  logout: 'M10 17l5-5-5-5m5 5H3m9-8h7a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-7',
};
export function Icon({ name, size = 20 }: { name: keyof typeof icons; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]} /></svg>;
}

export function Alert({ error, success, retry }: { error?: unknown; success?: string; retry?: () => void }) {
  if (error) return <div className="notice error" role="alert">
    <span>{error instanceof Error ? error.message : 'Ocurrió un error.'}</span>
    {error instanceof ApiError && error.details.length > 0 && <ul>{[...new Set(error.details)].map((detail) => <li key={detail}>{detail}</li>)}</ul>}
    {retry && <button className="btn small" onClick={retry}>Reintentar</button>}
  </div>;
  return success ? <div className="notice success" role="status">{success}</div> : null;
}

export function Loading({ children = 'Cargando…' }: { children?: ReactNode }) {
  return <div className="loading" role="status">
    <span className="sr-only">{children}</span>
    <span className="skeleton skeleton-line medium" aria-hidden="true" />
    <span className="skeleton skeleton-line" aria-hidden="true" />
    <span className="skeleton skeleton-line short" aria-hidden="true" />
  </div>;
}

export function Empty({ children, icon = 'bed' }: { children: ReactNode; icon?: keyof typeof icons }) {
  return <div className="empty"><span className="empty-icon"><Icon name={icon} size={26} /></span><div>{children}</div></div>;
}

export function Pager({ meta, go }: { meta?: Page<unknown>['meta']; go: (page: number) => void }) {
  if (!meta || meta.last_page < 2) return null;
  return <nav className="pagination" aria-label="Páginas">
    <button className="btn small" disabled={meta.current_page <= 1} onClick={() => go(meta.current_page - 1)}>Anterior</button>
    <span>Página {meta.current_page} de {meta.last_page}</span>
    <button className="btn small" disabled={meta.current_page >= meta.last_page} onClick={() => go(meta.current_page + 1)}>Siguiente</button>
  </nav>;
}

export function Modal({ title, close, children, busy, className }: {
  title: string; close: () => void; children: ReactNode; busy?: boolean; className?: string;
}) {
  const element = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = element.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return <dialog ref={element} className={className} onCancel={(event) => { event.preventDefault(); if (!busy) close(); }} aria-label={title}>
    <div className="modal-head"><h2>{title}</h2><button type="button" className="icon-btn" aria-label="Cerrar" onClick={close} disabled={busy}><Icon name="close" /></button></div>
    {children}
  </dialog>;
}

const statuses: Record<string, string> = {
  draft: 'Borrador', published: 'Publicado', paused: 'Pausado', expired: 'Vencido', rented: 'Alquilado',
  pending: 'Pendiente', approved: 'Aprobado', rejected: 'Rechazado', revoked: 'Revocado',
  confirmed: 'Confirmado', failed: 'Fallido', cancelled: 'Cancelado', refunded: 'Reembolsado',
  in_review: 'En revisión', resolved: 'Resuelto', dismissed: 'Desestimado', unconfirmed: 'Sin confirmar',
  not_requested: 'Sin solicitar', none: 'Sin solicitar',
};

export function Status({ value }: { value: string }) {
  return <span className={'badge state ' + value}>{statuses[value] ?? value}</span>;
}

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <section className="panel stack"><h2>{title}</h2>{children}</section>;
}
