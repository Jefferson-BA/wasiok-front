import { useEffect, useState } from 'react';
import { RoomCards, RoomGridSkeleton, type RoomActions } from '../catalog/RoomCards';
import { useNotificationRefresh } from './useNotificationRefresh';
import { api, date, fields, saveProfile, type Listing, type Notification, type User } from '../../api/client';
import { Alert, Empty, Icon, Loading, Pager, Panel, Status } from '../../common/ui';
import { useAction, usePage } from '../../hooks/requests';

export function VerifyEmail({ refresh, blocking = false }: { refresh: () => Promise<unknown>; blocking?: boolean }) {
  const action = useAction();
  const check = useAction();
  return <Panel title="Confirma tu correo principal">
    <p>{blocking ? 'Confirma tu correo para entrar a este panel.' : 'Solicita un enlace de confirmación para tu correo principal.'}</p>
    <div className="row"><button className="btn primary" disabled={action.busy} onClick={() => void action.run(
      () => api('/auth/email/verification-notification', { method: 'POST' }), 'Enlace enviado. Revisa tu correo.')}>{action.busy ? 'Enviando…' : 'Enviar enlace de confirmación'}</button>
      <button className="btn" disabled={check.busy} onClick={() => void check.run(refresh, 'Estado de confirmación actualizado.')}>{check.busy ? 'Consultando…' : 'Ya confirmé mi correo'}</button></div>
    <Alert error={action.error} success={action.success} /><Alert error={check.error} success={check.success} />
  </Panel>;
}

export function Favorites({ actions, favoriteRevision }: { actions: RoomActions; favoriteRevision: number }) {
  const favorites = usePage<Listing>('/favorites');
  const reload = favorites.reload;
  useEffect(() => { if (favoriteRevision) reload(); }, [favoriteRevision, reload]);
  const visible = favorites.data?.data.filter((listing) => actions.favorites.has(listing.id) || favoriteRevision === 0);
  return <><h1>Mis favoritos</h1>
    {favorites.loading && !favorites.data && <RoomGridSkeleton label="Consultando favoritos" />}
    <Alert error={favorites.error} retry={favorites.reload} />
    {visible && (visible.length > 0 ? <RoomCards listings={visible} actions={actions} /> : <Empty icon="heart">
      <h3>No hay cuartos guardados</h3><a className="text-btn" href="#/explorar">Explorar catálogo <Icon name="arrow" size={17} /></a>
    </Empty>)}
    <Pager meta={favorites.data?.meta} go={favorites.go} />
  </>;
}

const documentMessages: Record<string, string> = {
  'document.submitted': 'Documento recibido para revisión',
  'document.approved': 'Tu documento fue aprobado',
  'document.rejected': 'El administrador observó tu documento',
  'document.revoked': 'La aprobación de tu documento fue revocada',
};

export function Notifications({ updated, owner }: { updated: () => void; owner: boolean }) {
  const [onlyUnread, setOnlyUnread] = useState(false);
  const notifications = usePage<Notification>('/notifications?per_page=15' + (onlyUnread ? '&unread=1' : ''));
  useNotificationRefresh(true, notifications.reload);
  const action = useAction();
  function read(notification?: string) {
    void action.run(async () => {
      await api('/notifications/' + (notification ? notification + '/read' : 'read-all'), { method: 'PATCH' });
      notifications.reload();
      updated();
    }, notification ? 'Notificación marcada como leída.' : 'Marcaste todas las notificaciones como leídas.');
  }
  return <>
    <div className="split"><h1>Notificaciones</h1><div className="row">
      <button className="btn" type="button" disabled={notifications.loading} onClick={() => { notifications.reload(); updated(); }}>Actualizar</button>
      <button className="btn" type="button" disabled={action.busy || !notifications.data?.meta.total} onClick={() => read()}>Marcar todas como leídas</button>
    </div></div>
    <label className="check"><input type="checkbox" checked={onlyUnread} onChange={(event) => setOnlyUnread(event.target.checked)} /> Solo pendientes de lectura</label>
    <Alert error={action.error} success={action.success} />
    {notifications.loading && !notifications.data && <Loading>Consultando notificaciones…</Loading>}
    <Alert error={notifications.error} retry={notifications.reload} />
    {notifications.data && (notifications.data.data.length > 0 ? <div className="panel list">
      {notifications.data.data.map((notification) => {
        const documentTitle = documentMessages[notification.data.event ?? ''];
        return <div key={notification.id} className="list-item"><div>
          <strong>{documentTitle ?? notification.data.message ?? 'Aviso de Wasiok'}</strong>
          {documentTitle && notification.data.message && <p>{notification.data.message}</p>}
          <p>{date(notification.created_at)} · {notification.read_at ? 'Leída' : 'Sin leer'}</p>
        </div><div className="row">
          {owner && documentTitle && <a className="btn small" href="#/propietario/inmuebles">Ver documentos</a>}
          {!notification.read_at && <button className="btn small" disabled={action.busy} onClick={() => read(notification.id)}>Marcar como leída</button>}
        </div></div>;
      })}</div> : <Empty icon="bell">No hay notificaciones {onlyUnread ? 'sin leer' : 'por ahora'}.</Empty>)}
    <Pager meta={notifications.data?.meta} go={notifications.go} />
  </>;
}

export function Profile({ user, refresh }: { user: User; refresh: () => Promise<unknown> }) {
  const profile = useAction();
  const university = useAction();
  const check = useAction();
  return <>
    <h1>{user.role_code === 'inquilino' ? 'Perfil del inquilino' : 'Mi perfil'}</h1>
    <Panel title="Datos personales">
      <form className="stack" onSubmit={(event) => {
        event.preventDefault();
        const body = fields(event.currentTarget);
        void profile.run(async () => { await saveProfile(body); await refresh(); }, 'Datos personales actualizados.');
      }}>
        <div className="form-grid"><label>Nombre completo<input name="name" required maxLength={255} defaultValue={user.name} autoComplete="name" /></label>
          <label>Correo electrónico<input name="email" type="email" required maxLength={254} defaultValue={user.email} autoComplete="email" /></label></div>
        {user.email_verified_at && <p className="muted">Correo confirmado el {date(user.email_verified_at)}</p>}
        <Alert error={profile.error} success={profile.success} />
        <button className="btn primary" disabled={profile.busy}>{profile.busy ? 'Guardando…' : 'Guardar datos'}</button>
      </form>
    </Panel>
    {!user.email_verified_at && <VerifyEmail refresh={refresh} />}
    {user.role_code === 'inquilino' && user.tenant && <Panel title="Correo universitario (opcional)">
      <div className="row"><p>{user.tenant.subtype === 'universitario' ? 'Perfil universitario' : 'Perfil general'}</p><Status value={user.tenant.university_confirmation_status} /></div>
      {user.tenant.university_confirmed_at && <p className="muted">Confirmado el {date(user.tenant.university_confirmed_at)}</p>}
      <form className="stack" onSubmit={(event) => {
        event.preventDefault();
        const body = fields(event.currentTarget);
        void university.run(async () => {
          await api('/auth/university-email', { method: 'POST', body });
          await refresh();
        }, 'Enlace enviado a tu correo universitario.');
      }}>
        <label>Correo institucional<input name="email" type="email" placeholder="nombre@universidad.edu.pe" required /></label>
        <Alert error={university.error} success={university.success} />
        <Alert error={check.error} success={check.success} />
        <div className="row"><button className="btn primary" disabled={university.busy}>{university.busy ? 'Enviando…' : 'Enviar enlace'}</button>
          <button type="button" className="btn" disabled={check.busy} onClick={() => void check.run(refresh, 'Estado de confirmación actualizado.')}>Actualizar estado</button></div>
      </form>
    </Panel>}
  </>;
}
