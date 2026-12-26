import { useState } from 'react';
import { UserManagement } from './UserManagement';
import { DocumentQueue } from './DocumentQueue';
import { api, cents, date, fields, soles, type Data, type Plan, type Report, type User } from '../../api/client';
import { adminGroups, canAdmin } from '../dashboard/Dashboard';
import { Alert, Empty, Loading, Pager, Panel, Status } from '../../common/ui';
import { useAction, useData, usePage } from '../../hooks/requests';

function Reports({ moderate }: { moderate?: (listing: number) => void }) {
  const reports = usePage<Report>('/admin/reports');
  const action = useAction();
  return <Panel title="Reportes abiertos">
    <Alert error={action.error} success={action.success} />
    {reports.loading && <Loading>Consultando reportes…</Loading>}
    <Alert error={reports.error} retry={reports.reload} />
    {reports.data && (reports.data.data.length > 0 ? <div className="list">{reports.data.data.map((report) => <div key={report.id} className="review-item stack">
      <div className="split"><div><strong>{report.reason}</strong><p>{date(report.created_at)} · <a className="text-btn" href={'#/cuarto/' + report.listing_id}>Anuncio #{report.listing_id}</a></p></div><Status value={report.status} /></div>
      {report.details && <p className="preserve">{report.details}</p>}
      <form className="stack" onSubmit={(event) => {
        event.preventDefault();
        const body = fields(event.currentTarget);
        void action.run(async () => {
          if (body.status !== 'in_review' && !String(body.resolution).trim()) throw new Error('Ingresa una resolución para cerrar el reporte.');
          await api('/admin/reports/' + report.id, { method: 'PATCH', body });
          reports.reload();
        }, 'Reporte actualizado.');
      }}>
        <div className="form-grid"><label>Estado<select name="status" defaultValue="in_review"><option value="in_review">En revisión</option><option value="resolved">Resuelto</option><option value="dismissed">Desestimado</option></select></label>
          <label>Resolución<textarea name="resolution" rows={2} maxLength={1000} defaultValue={report.resolution ?? ''} /></label></div>
        <div className="row"><button className="btn primary small" disabled={action.busy}>Guardar reporte</button>
          {moderate && <button className="btn small" type="button" onClick={() => moderate(report.listing_id)}>Moderar anuncio</button>}</div>
      </form>
    </div>)}</div> : <Empty>La bandeja de reportes está vacía.</Empty>)}
    <Pager meta={reports.data?.meta} go={reports.go} />
  </Panel>;
}

function Moderation({ listing, canModerate, canSuspend }: { listing?: number; canModerate: boolean; canSuspend: boolean }) {
  const action = useAction();
  return <div className="stack">
    {canModerate && <Panel title="Moderación de anuncios"><form className="stack" onSubmit={(event) => {
      event.preventDefault();
      const body = fields(event.currentTarget);
      const clear = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'clear';
      void action.run(async () => {
        if (!clear && !String(body.reason).trim()) throw new Error('Indica el motivo de la pausa.');
        await api('/admin/listings/' + Number(body.listing) + '/moderate', clear
          ? { method: 'DELETE' } : { method: 'POST', body: { reason: body.reason } });
      }, clear ? 'Pausa levantada. El propietario puede solicitar la publicación.' : 'Anuncio pausado por moderación.');
    }}>
      <div className="form-grid"><label>Número de anuncio<input type="number" name="listing" min={1} required defaultValue={listing} /></label>
        <label>Motivo de pausa<textarea name="reason" maxLength={500} rows={2} /></label></div>
      <div className="row"><button className="btn danger" disabled={action.busy}>Pausar anuncio</button><button className="btn" value="clear" disabled={action.busy}>Levantar pausa</button></div>
    </form></Panel>}
    {canSuspend && <Panel title="Suspensión de cuentas"><form className="stack" onSubmit={(event) => {
      event.preventDefault();
      const body = fields(event.currentTarget);
      if (body.confirm !== 'on') return;
      void action.run(() => api('/admin/users/' + Number(body.account) + '/suspend', { method: 'POST' }), 'La cuenta fue suspendida.');
    }}>
      <label>Número de usuario<input type="number" name="account" min={1} required /></label>
      <label className="check"><input type="checkbox" name="confirm" required /> Confirmo la suspensión de esta cuenta</label>
      <button className="btn danger" disabled={action.busy}>Suspender cuenta</button>
    </form></Panel>}
    <Alert error={action.error} success={action.success} />
  </div>;
}

function ConfigurePlans() {
  const plans = useData<Plan[]>('/plans');
  const [selected, setSelected] = useState('');
  const plan = plans.data?.find((item) => item.code === selected);
  const action = useAction();
  return <Panel title="Configuración de planes">
    {plans.loading && <Loading>Consultando planes activos…</Loading>}
    <Alert error={plans.error} retry={plans.reload} />
    <ul className="list">{plans.data?.map((item) => <li key={item.code} className="list-item">
      <div><strong>{item.name}</strong><p>{soles(item.price_cents)} · {item.duration_days ? item.duration_days + ' días' : 'Sin plazo indicado'}</p></div>
      <button className="btn small" onClick={() => setSelected(item.code)}>Editar</button>
    </li>)}</ul>
    <form className="stack" key={selected + ':' + plan?.name + ':' + plan?.price_cents} onSubmit={(event) => {
      event.preventDefault();
      const data = fields(event.currentTarget);
      const code = String(data.code).trim();
      const body: Record<string, unknown> = {};
      if (String(data.name).trim()) body.name = String(data.name).trim();
      if (data.price !== '') body.price_cents = cents(data.price);
      if (data.active !== '') body.is_active = data.active === 'true';
      void action.run(async () => {
        if (!Object.keys(body).length) throw new Error('Indica los cambios que quieres guardar.');
        await api<Data<Plan>>('/admin/plans/' + encodeURIComponent(code), { method: 'PATCH', body });
        plans.reload();
      }, 'Plan actualizado.');
    }}>
      <label>Código del plan<input name="code" defaultValue={selected} required maxLength={50} /></label>
      <div className="form-grid"><label>Nombre<input name="name" defaultValue={plan?.name} maxLength={100} placeholder="Mantener nombre actual" /></label>
        <label>Precio en soles<input name="price" type="number" step={0.01} min={0} max={100000} defaultValue={plan ? plan.price_cents / 100 : undefined} /></label>
        <label>Disponibilidad<select name="active" defaultValue=""><option value="">Mantener estado actual</option><option value="true">Activar</option><option value="false">Desactivar</option></select></label>
      </div>
      <Alert error={action.error} success={action.success} />
      <button className="btn primary" disabled={action.busy}>Guardar configuración</button>
    </form>
  </Panel>;
}

export function Admin({ user, section }: { user: User; section: string }) {
  const superadmin = user.role_code === 'superadmin';
  const allowed = (permission: string) => canAdmin(user, permission);
  const tab = section;
  const groups = adminGroups(user);
  const permitted = groups.some(({ links }) => links.some(({ href }) => href === '#/admin/' + tab));
  const [selected, setSelected] = useState<number>();
  return <>
    <h1>{permitted && tab === 'usuarios' ? 'Gestión de usuarios' : superadmin ? 'Panel del superadministrador' : 'Panel del administrador'}</h1>
    {!permitted && <Empty icon="shield">{groups.length === 0
      ? <><h2>Permisos pendientes</h2><p>Pide al superadministrador que te asigne permisos desde Gestión de usuarios.</p></>
      : 'Tu cuenta no tiene acceso a esta sección.'}</Empty>}
    {permitted && <>
      {tab === 'documentos' && <DocumentQueue />}
      {tab === 'reportes' && <Reports moderate={allowed('listings.moderate') ? (id) => { setSelected(id); location.hash = '#/admin/moderacion'; } : undefined} />}
      {tab === 'moderacion' && <Moderation key={selected} listing={selected} canModerate={allowed('listings.moderate')} canSuspend={allowed('accounts.suspend')} />}
      {tab === 'usuarios' && <UserManagement actorId={user.id} />}
      {tab === 'planes' && <ConfigurePlans />}
      {tab === 'auditoria' && <Panel title="Auditoría"><p className="notice caution">El historial de auditoría todavía no está disponible mediante la API.</p></Panel>}
    </>}
  </>;
}
