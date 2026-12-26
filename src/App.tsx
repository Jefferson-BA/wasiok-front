import { useEffect, useState, type ReactNode } from 'react';
import type { User } from './api/client';
import { Alert, Empty, Loading } from './common/ui';
import { useData } from './hooks/requests';
import { useHashRoute } from './hooks/useHashRoute';
import { Favorites, Notifications, Profile, VerifyEmail } from './modules/account/Profile';
import { useFavorites } from './modules/account/useFavorites';
import { useNotificationRefresh } from './modules/account/useNotificationRefresh';
import { Admin } from './modules/admin/Admin';
import { AuthDialog } from './modules/auth/AuthDialog';
import { useSession } from './modules/auth/useSession';
import { Catalog } from './modules/catalog/Catalog';
import type { RoomActions } from './modules/catalog/RoomCards';
import { RoomDetail } from './modules/catalog/RoomDetail';
import { PublicPlans } from './modules/commerce/Commerce';
import { Dashboard, dashboardSection } from './modules/dashboard/Dashboard';
import { Owner } from './modules/owner/Owner';
import { Home, InformationPage } from './modules/site/Home';
import { SiteFooter, SiteHeader } from './modules/site/SiteLayout';

function panelUrl(user?: User | null) {
  if (user?.role_code === 'propietario') return '#/propietario';
  if (user?.role_code === 'admin' || user?.role_code === 'superadmin') return '#/admin';
  return '#/perfil';
}

export default function App() {
  const { page, section, search } = useHashRoute();
  const [menu, setMenu] = useState(false);
  const [notice, setNotice] = useState('');
  const session = useSession();
  const { user, auth, setAuth, logout } = session;
  const isTenant = user?.role_code === 'inquilino';
  const favorites = useFavorites(isTenant ? user.id : undefined);
  const clearFavoriteFeedback = favorites.clearFeedback;
  const alerts = useData<{ unread: number }>(user ? '/notifications/unread-count' : null);
  useNotificationRefresh(Boolean(user), alerts.reload);

  useEffect(() => {
    setMenu(false);
    setNotice('');
    clearFavoriteFeedback();
    window.scrollTo(0, 0);
  }, [page, section, clearFavoriteFeedback]);

  function startOwner() {
    if (user?.role_code === 'propietario') location.hash = '#/propietario';
    else if (user) location.hash = '#/planes';
    else setAuth({ mode: 'register', role: 'propietario', after: (account) => { location.hash = panelUrl(account); } });
  }

  function choosePlan() {
    if (user?.role_code === 'propietario') location.hash = '#/propietario/planes';
    else if (!user) setAuth({ mode: 'register', role: 'propietario', after: (account) => {
      location.hash = account.role_code === 'propietario' ? '#/propietario/planes' : panelUrl(account);
    } });
    else setNotice('Se necesita una cuenta de propietario para contratar un plan.');
  }

  function needTenant(next: () => void) {
    session.needSession((account) => {
      if (account.role_code === 'inquilino') next();
      else setNotice('Usa una cuenta de inquilino para guardar o contactar por un cuarto.');
    });
  }

  function signOut() {
    session.signOut(() => {
      setMenu(false);
      location.hash = '#/';
    });
  }

  const actions: RoomActions = {
    favorites: favorites.ids, favoriteEnabled: !user || isTenant,
    tenant: needTenant, session: (next) => session.needSession(next),
    toggle: (id) => needTenant(() => favorites.toggle(id)),
  };

  const accountPage = ['perfil', 'favoritos', 'notificaciones', 'propietario', 'admin'].includes(page);
  const allowed = page === 'favoritos' ? isTenant
    : page === 'propietario' ? user?.role_code === 'propietario'
    : page === 'admin' ? user?.role_code === 'admin' || user?.role_code === 'superadmin' : true;
  const dashboardUser = accountPage && allowed ? user : null;
  const currentSection = dashboardUser ? dashboardSection(dashboardUser, page, section) : section;
  const currentLink = '#/' + page + (currentSection ? '/' + currentSection : '');
  let content: ReactNode;

  if (!page) content = <Home publish={startOwner} showFavorites={!user || isTenant} />;
  else if (page === 'explorar') content = <Catalog actions={actions} search={search} />;
  else if (page === 'cuarto' && /^\d+$/.test(section)) content = <RoomDetail key={section} id={Number(section)} actions={actions} />;
  else if (page === 'planes') content = <PublicPlans choose={choosePlan} />;
  else if (page === 'ayuda' || page === 'privacidad' || page === 'terminos') content = <InformationPage page={page} />;
  else if (accountPage) {
    if (user === undefined) content = <main className="shell section"><Loading>Comprobando sesión…</Loading></main>;
    else if (!user) content = <main className="shell section stack information-page">
      <h1 className="public-title">{page === 'favoritos' ? 'Mis favoritos' : 'Inicia sesión para continuar'}</h1>
      <Alert error={session.sessionError} />
      {page === 'favoritos' && <p>Inicia sesión para guardar habitaciones y volver a consultarlas.</p>}
      <button className="btn primary" onClick={() => setAuth({ mode: 'login' })}>Iniciar sesión</button>
      {page === 'favoritos' && <a className="text-btn" href="#/explorar">Explorar cuartos</a>}
    </main>;
    else if (!allowed) content = <main className="shell section stack"><h1>Acceso restringido</h1><p>Tu cuenta no tiene acceso a este panel.</p><a href={panelUrl(user)} className="btn">Ir a mi cuenta</a></main>;
    else if (['admin', 'propietario'].includes(page) && !user.email_verified_at) content = <>
      <h1>{page === 'admin' ? 'Panel de administración' : 'Panel del propietario'}</h1><VerifyEmail refresh={session.refresh} blocking /></>;
    else if (page === 'propietario') content = <Owner key={user.id} section={currentSection} />;
    else if (page === 'admin') content = <Admin key={user.id} user={user} section={currentSection} />;
    else if (page === 'favoritos') content = <Favorites key={user.id} actions={actions} favoriteRevision={favorites.revision} />;
    else if (page === 'notificaciones') content = <Notifications key={user.id} updated={alerts.reload} owner={user.role_code === 'propietario'} />;
    else content = <Profile key={user.id} user={user} refresh={session.refresh} />;
  } else content = <main className="shell section stack"><h1>Página no encontrada</h1><Empty><a href="#/explorar" className="text-btn">Volver al catálogo</a></Empty></main>;

  const reset = location.pathname.startsWith('/reset-password/')
    ? { token: location.pathname.split('/').at(-1) ?? '', email: new URLSearchParams(location.search).get('email') ?? '' }
    : undefined;
  const alertMessage = notice || (session.expired ? 'Tu sesión venció. Inicia sesión para continuar.' : '');
  const feedback = Boolean(alertMessage || favorites.feedback.error || favorites.feedback.success || logout.error) && <div aria-live="polite">
    {alertMessage && <div className="notice caution">{alertMessage}</div>}
    <Alert error={favorites.feedback.error || logout.error} success={favorites.feedback.success} />
  </div>;

  return <div className="app">
    {dashboardUser ? <Dashboard user={dashboardUser} current={currentLink} unread={alerts.data?.unread ?? 0}
      signingOut={logout.busy} signOut={signOut}>
      {feedback}
      {content}
    </Dashboard> : <>
      <SiteHeader page={page} user={user} panelUrl={panelUrl(user)} unread={alerts.data?.unread ?? 0} menu={menu} setMenu={setMenu}
        signingOut={logout.busy} signOut={signOut} signIn={() => { setMenu(false); setAuth({ mode: 'login' }); }}
        publish={() => { setMenu(false); startOwner(); }} />
      {feedback && <div className="shell feedback">{feedback}</div>}
      {content}
      <SiteFooter showFavorites={!user || isTenant} />
    </>}
    {auth && <AuthDialog request={auth} reset={reset} close={() => setAuth(null)} signedIn={session.signedIn} />}
  </div>;
}
