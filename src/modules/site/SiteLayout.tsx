import type { User } from '../../api/client';
import { Icon } from '../../common/ui';
import { siteDetails } from './siteDetails';

export const publicLinks = [
  { page: '', href: '#/', label: 'Inicio' },
  { page: 'explorar', href: '#/explorar', label: 'Explorar cuartos' },
  { page: 'favoritos', href: '#/favoritos', label: 'Favoritos' },
];

export function SiteHeader({ page, user, panelUrl, unread, menu, setMenu, signIn, publish, signOut, signingOut }: {
  page: string; user?: User | null; panelUrl: string; unread: number; menu: boolean; setMenu: (open: boolean) => void;
  signIn: () => void; publish: () => void; signOut: () => void; signingOut: boolean;
}) {
  return <header className="site-header"><div className="shell header-inner">
    <a className="wordmark" href="#/" aria-label="Wasiok, inicio" onClick={() => setMenu(false)}>
      <span><Icon name="home" size={22} /></span>wasiok<span className="wordmark-dot">.</span>
    </a>
    <button className="icon-btn mobile-menu" type="button" aria-label={menu ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={menu}
      aria-controls="nav-principal" onClick={() => setMenu(!menu)}><Icon name={menu ? 'close' : 'menu'} /></button>
    <nav className={'main-nav' + (menu ? ' open' : '')} id="nav-principal" aria-label="Navegación principal">
      <div className="nav-center">{publicLinks.filter((link) => link.page !== 'favoritos' || !user || user.role_code === 'inquilino').map((link) =>
        <a href={link.href} key={link.page} aria-current={(page === link.page || (page === 'cuarto' && link.page === 'explorar')) ? 'page' : undefined}
          onClick={() => setMenu(false)}>{link.label}</a>)}</div>
      <div className="nav-account">{user ? <>
        <a className="icon-btn notification-link" href="#/notificaciones" aria-label={unread ? 'Notificaciones, ' + unread + ' sin leer' : 'Notificaciones'}>
          <Icon name="bell" />{unread > 0 && <span aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}
        </a>
        <a className="btn primary small" href={panelUrl}>Mi panel</a>
        <button className="text-btn" type="button" disabled={signingOut} onClick={signOut}>Salir</button>
      </> : <>
        <button className="text-btn" type="button" onClick={signIn}>Iniciar sesión</button>
        <button className="btn primary small" type="button" onClick={publish}><Icon name="plus" size={17} /> Publicar un cuarto</button>
      </>}</div>
    </nav>
  </div></header>;
}

export function SiteFooter({ showFavorites }: { showFavorites: boolean }) {
  const { legalName, taxId, address, supportEmail, phone, hours } = siteDetails;
  return <footer className="site-footer">
    <div className="shell footer-grid">
      <div className="footer-brand">
        <a className="wordmark" href="#/" aria-label="Wasiok, inicio"><span><Icon name="home" size={20} /></span>wasiok<span className="wordmark-dot">.</span></a>
        <p>Encuentra y publica habitaciones en Perú.</p>
      </div>
      <nav aria-label="Explora Wasiok">
        <h2>Explora</h2>
        {publicLinks.filter((link) => showFavorites || link.page !== 'favoritos').map((link) => <a href={link.href} key={link.page}>{link.label}</a>)}
        <a href="#/planes">Planes para propietarios</a>
      </nav>
      <nav aria-label="Ayuda y legal">
        <h2>Ayuda y legal</h2>
        <a href="#/ayuda">Centro de ayuda</a>
        <a href="#/privacidad">Privacidad</a>
        <a href="#/terminos">Términos de uso</a>
      </nav>
      <div className="footer-contact">
        <h2>Contacto</h2>
        <address>
          {supportEmail ? <a href={'mailto:' + supportEmail}>{supportEmail}</a> : <span>Correo de soporte por publicar</span>}
          {phone ? <a href={'tel:' + phone.replace(/[^+\d]/g, '')}>{phone}</a> : <span>Teléfono de atención por publicar</span>}
          <span>{address || 'Dirección de atención por publicar'}</span>
          {hours && <span>{hours}</span>}
        </address>
      </div>
    </div>
    <div className="shell footer-bottom">
      <span>© {new Date().getFullYear()} {legalName || 'Wasiok'}</span>
      <span>{taxId ? 'RUC ' + taxId : 'RUC por publicar'}</span>
      <span>Perú</span>
    </div>
  </footer>;
}
