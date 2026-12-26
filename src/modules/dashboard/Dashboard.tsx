import { useRef, type ComponentProps, type ReactNode } from 'react';
import type { User } from '../../api/client';
import { Icon } from '../../common/ui';

type IconName = ComponentProps<typeof Icon>['name'];
type DashboardLink = { href: string; label: string; icon: IconName };
type DashboardGroup = { label: string; links: DashboardLink[] };

const ownerGroups: DashboardGroup[] = [
  { label: 'Publicaciones', links: [
    { href: '#/propietario/anuncios', label: 'Mis anuncios', icon: 'bed' },
    { href: '#/propietario/inmuebles', label: 'Inmuebles y documentos', icon: 'home' },
  ] },
  { label: 'Servicios', links: [
    { href: '#/propietario/planes', label: 'Planes y compras', icon: 'wallet' },
    { href: '#/propietario/cuenta', label: 'Contacto por WhatsApp', icon: 'chat' },
  ] },
];

export function canAdmin(user: User, permission: string) {
  return user.role_code === 'superadmin' || user.permissions.includes(permission);
}

export function adminGroups(user: User): DashboardGroup[] {
  const operations: DashboardLink[] = [];
  if (canAdmin(user, 'documents.review')) operations.push({ href: '#/admin/documentos', label: 'Verificación', icon: 'shield' });
  if (canAdmin(user, 'reports.handle')) operations.push({ href: '#/admin/reportes', label: 'Reportes', icon: 'flag' });
  if (canAdmin(user, 'listings.moderate') || canAdmin(user, 'accounts.suspend')) {
    operations.push({ href: '#/admin/moderacion', label: 'Moderación', icon: 'tune' });
  }

  const groups: DashboardGroup[] = operations.length ? [{ label: 'Operaciones', links: operations }] : [];
  if (user.role_code === 'superadmin') {
    groups.push({ label: 'Administración', links: [
      { href: '#/admin/usuarios', label: 'Gestión de usuarios', icon: 'users' },
      { href: '#/admin/planes', label: 'Planes', icon: 'wallet' },
      { href: '#/admin/auditoria', label: 'Auditoría', icon: 'activity' },
    ] });
  }
  return groups;
}

export function dashboardSection(user: User, page: string, section: string) {
  if (page === 'propietario') {
    const requested = '#/propietario/' + section;
    return ownerGroups.some(({ links }) => links.some(({ href }) => href === requested)) ? section : 'anuncios';
  }
  if (page === 'admin') {
    if (section === 'administradores') return 'usuarios';
    return section || adminGroups(user)[0]?.links[0].href.split('/').at(-1) || '';
  }
  return section;
}

export const roleNames: Record<User['role_code'], string> = {
  inquilino: 'Inquilino',
  propietario: 'Propietario',
  admin: 'Administrador',
  superadmin: 'Superadministrador',
};

export function Dashboard({ user, current, unread, signingOut, signOut, children }: {
  user: User; current: string; unread: number; signingOut: boolean; signOut: () => void; children: ReactNode;
}) {
  const drawer = useRef<HTMLDialogElement>(null);
  const groups: DashboardGroup[] = user.role_code === 'inquilino'
    ? [{ label: 'Búsqueda', links: [{ href: '#/favoritos', label: 'Favoritos', icon: 'heart' }] }]
    : user.role_code === 'propietario' ? ownerGroups : adminGroups(user);
  const sections = user.role_code === 'admin' && groups.length === 0
    ? [{ label: 'Administración', links: [{ href: '#/admin', label: 'Estado de permisos', icon: 'shield' as const }] }]
    : groups;
  const account: DashboardGroup = { label: 'Mi cuenta', links: [
    { href: '#/perfil', label: 'Mi perfil', icon: 'user' },
    { href: '#/notificaciones', label: 'Notificaciones', icon: 'bell' },
  ] };

  function menu(close?: () => void) {
    return <>
      <a className="wordmark dashboard-brand" href="#/" aria-label="Wasiok, inicio" onClick={close}>
        <span><Icon name="home" size={23} /></span><span className="dashboard-label">wasiok<span className="wordmark-dot">.</span></span>
      </a>
      <div className="dashboard-identity dashboard-label"><strong>{user.name}</strong><span>{roleNames[user.role_code]}</span></div>
      <nav className="dashboard-nav" aria-label="Secciones del panel">
        {[...sections, account].map(({ label, links }) => <div className="dashboard-group" key={label}>
          <p className="dashboard-group-title dashboard-label">{label}</p>
          <ul>{links.map((link) => {
            const count = link.href === '#/notificaciones' ? unread : 0;
            return <li key={link.href}><a className="dashboard-link" href={link.href} onClick={close}
              title={link.label} aria-current={current === link.href ? 'page' : undefined}
              aria-label={count ? link.label + ', ' + count + ' sin leer' : link.label}>
              <Icon name={link.icon} size={19} /><span className="dashboard-label">{link.label}</span>
              {count > 0 && <span className="dashboard-count" aria-hidden="true">{count > 99 ? '99+' : count}</span>}
            </a></li>;
          })}</ul>
        </div>)}
      </nav>
      <div className="dashboard-exit">
        <a className="dashboard-link" href="#/explorar" title="Explorar cuartos" aria-label="Explorar cuartos" onClick={close}>
          <Icon name="search" size={19} /><span className="dashboard-label">Explorar cuartos</span>
        </a>
        <button className="dashboard-link" type="button" title="Cerrar sesión" aria-label="Cerrar sesión" disabled={signingOut}
          onClick={() => { close?.(); signOut(); }}>
          <Icon name="logout" size={19} /><span className="dashboard-label">{signingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}</span>
        </button>
      </div>
    </>;
  }

  return <div className="dashboard-layout">
    <aside className="dashboard-sidebar" aria-label="Panel de cuenta">
      <button className="icon-btn dashboard-menu-button" type="button" aria-label="Abrir menú del panel" aria-haspopup="dialog"
        onClick={() => drawer.current?.showModal()}><Icon name="menu" /></button>
      {menu()}
    </aside>
    <main className="dashboard-content stack">{children}</main>
    <dialog className="dashboard-drawer" ref={drawer} aria-label="Menú del panel" onClick={(event) => {
      if (event.target === event.currentTarget) event.currentTarget.close();
    }}>
      <div className="dashboard-drawer-inner">
        <button className="icon-btn dashboard-drawer-close" type="button" aria-label="Cerrar menú del panel"
          onClick={() => drawer.current?.close()}><Icon name="close" /></button>
        {menu(() => drawer.current?.close())}
      </div>
    </dialog>
  </div>;
}
