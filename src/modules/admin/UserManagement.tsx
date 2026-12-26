import { useState, type FormEvent } from 'react';
import { api, type ManagedUser, type Page } from '../../api/client';
import { Field, Switch } from '../../common/fields';
import { Alert, Empty, Icon, Loading, Modal, Pager, Panel } from '../../common/ui';
import { useAction, usePage } from '../../hooks/requests';
import { roleNames } from '../dashboard/Dashboard';
import { AdministratorRoleSwitch } from './AdministratorRoleSwitch';
import './user-management.css';

const permissions = [
  ['documents.review', 'Revisar documentos'],
  ['reports.handle', 'Gestionar reportes'],
  ['listings.moderate', 'Moderar anuncios'],
  ['accounts.suspend', 'Suspender cuentas'],
] as const;

function PermissionSwitches({ selected, change, disabled }: {
  selected: string[]; change: (selected: string[]) => void; disabled: boolean;
}) {
  return <fieldset disabled={disabled} className="permission-fields">
    <legend>Permisos</legend>
    <div className="permission-grid">{permissions.map(([code, label]) => <Switch key={code} label={label}
      checked={selected.includes(code)} onChange={(checked) => change(checked ? [...selected, code] : selected.filter((entry) => entry !== code))} />)}</div>
  </fieldset>;
}

function CreateAdministrator({ created }: { created: (email: string) => void }) {
  const [assignAdmin, setAssignAdmin] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const action = useAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!assignAdmin) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const email = String(values.get('email')).trim();
    void action.run(async () => {
      await api('/admin/users', { method: 'POST', body: {
        name: String(values.get('name')).trim(), email, permissions: selected,
      } });
      form.reset();
      setAssignAdmin(false);
      setSelected([]);
      created(email);
    }, 'Administrador creado. Ya puedes enviarle una invitación.');
  }

  return <Panel title="Crear administrador">
    <form className="stack" onSubmit={submit}>
      <fieldset disabled={action.busy} className="stack">
        <div className="form-grid">
          <Field label="Nombre completo"><input name="name" autoComplete="off" required maxLength={255} pattern=".*\S.*" /></Field>
          <Field label="Correo electrónico"><input name="email" type="email" autoComplete="off" required maxLength={254} /></Field>
        </div>
        <Switch label="Asignar rol de administrador" description="Otorga el rol a la cuenta nueva al guardar." checked={assignAdmin} onChange={setAssignAdmin} />
        {assignAdmin && <PermissionSwitches selected={selected} change={setSelected} disabled={action.busy} />}
      </fieldset>
      <Alert error={action.error} success={action.success} />
      <button className="btn primary" disabled={!assignAdmin || action.busy}>{action.busy ? 'Creando…' : 'Crear administrador'}</button>
    </form>
  </Panel>;
}

function AdministratorPermissions({ account, close, saved }: { account: ManagedUser; close: () => void; saved: () => void }) {
  const [selected, setSelected] = useState(account.permissions);
  const action = useAction();
  const invite = useAction();
  const changed = selected.length !== account.permissions.length || selected.some((code) => !account.permissions.includes(code));

  return <Modal title="Permisos de administrador" close={close} busy={action.busy || invite.busy}>
    <form className="stack" onSubmit={(event) => {
      event.preventDefault();
      if (!changed) return;
      void action.run(async () => {
        await api('/admin/users/' + account.id + '/permissions', { method: 'PUT', body: { permissions: selected } });
        saved();
      });
    }}>
      <p>{account.name}</p>
      <PermissionSwitches selected={selected} change={setSelected} disabled={action.busy} />
      <Alert error={action.error} />
      <Alert error={invite.error} success={invite.success} />
      <div className="row">
        <button className="btn small primary" disabled={!changed || action.busy || invite.busy}>{action.busy ? 'Guardando…' : 'Guardar permisos'}</button>
        <button className="btn small" type="button" disabled={action.busy || invite.busy || !!account.suspended_at}
          onClick={() => void invite.run(() => api('/admin/users/' + account.id + '/invite', { method: 'POST' }), 'Invitación enviada.')}>
          {invite.busy ? 'Enviando…' : 'Enviar invitación'}
        </button>
      </div>
    </form>
  </Modal>;
}

function SuspendUser({ account, close, saved }: { account: ManagedUser; close: () => void; saved: () => void }) {
  const action = useAction();
  return <Modal title="Suspender cuenta" close={close} busy={action.busy}>
    <div className="stack">
      <p>Se cerrarán las sesiones de <strong>{account.name}</strong> y se bloqueará su acceso.</p>
      <Alert error={action.error} />
      <div className="row">
        <button className="btn danger" type="button" disabled={action.busy} onClick={() => void action.run(async () => {
          await api('/admin/users/' + account.id + '/suspend', { method: 'POST' });
          saved();
        })}>{action.busy ? 'Suspendiendo…' : 'Confirmar suspensión'}</button>
        <button className="btn" type="button" disabled={action.busy} onClick={close}>Cancelar</button>
      </div>
    </div>
  </Modal>;
}

export function UserManagement({ actorId }: { actorId: number }) {
  const [filters, setFilters] = useState({ search: '', role: '' });
  const query = new URLSearchParams({ scope: 'all' });
  if (filters.search) query.set('search', filters.search);
  if (filters.role) query.set('role', filters.role);
  const accounts = usePage<ManagedUser>('/admin/users?' + query);
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState<ManagedUser>();
  const [target, setTarget] = useState<ManagedUser>();
  const [creating, setCreating] = useState(false);
  const [updatedRow, setUpdatedRow] = useState<{ page: Page<ManagedUser>; account: ManagedUser }>();
  const rows = accounts.data?.data.map((account) =>
    updatedRow && updatedRow.page === accounts.data && updatedRow.account.id === account.id ? updatedRow.account : account,
  );

  function updated(message: string) {
    accounts.reload();
    setMessage(message);
  }

  return <div className="stack">
    <Panel title="Cuentas registradas">
      <form key={query.toString()} className="stack" onSubmit={(event) => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        accounts.go(1);
        setFilters({ search: String(values.get('search') ?? '').trim(), role: String(values.get('role') ?? '') });
      }}>
        <div className="form-grid">
          <Field label="Buscar por nombre o correo"><input name="search" type="search" maxLength={255} defaultValue={filters.search} /></Field>
          <Field label="Filtrar por rol"><select name="role" defaultValue={filters.role}>
            <option value="">Todos los roles</option>
            {Object.entries(roleNames).map(([role, label]) => <option key={role} value={role}>{label}</option>)}
          </select></Field>
        </div>
        <div className="row">
          <button className="btn" type="submit">Buscar</button>
          <button className="btn" type="reset" onClick={() => { accounts.go(1); setFilters({ search: '', role: '' }); }}>Limpiar filtros</button>
        </div>
      </form>
      <button type="button" className="btn" onClick={() => setCreating(!creating)} aria-expanded={creating}>
        {creating ? 'Ocultar formulario' : 'Crear administrador'}
      </button>
      <Alert success={message} />
      {accounts.loading && !accounts.data && <Loading>Consultando cuentas…</Loading>}
      <Alert error={accounts.error} retry={accounts.reload} />
      {rows && (rows.length ? <table className="user-management-table" aria-label="Cuentas registradas">
        <thead><tr>
          <th scope="col">Nombre</th>
          <th scope="col">Accesos de administrador</th>
          <th scope="col">Suspensión de cuenta</th>
        </tr></thead>
        <tbody>{rows.map((account) => <tr key={account.id}>
          <th scope="row">{account.name}</th>
          <td>
            {account.role_code === 'superadmin' ? <span className="user-account-status" role="img" aria-label="Cuenta protegida" title="Cuenta protegida">
              <Icon name="shield" size={18} />
            </span> : <div className="user-row-actions">
              <AdministratorRoleSwitch account={account} changed={(updatedAccount) => {
                if (accounts.data) setUpdatedRow({ page: accounts.data, account: updatedAccount });
                updated('Rol actualizado.');
              }} />
              {account.role_code === 'admin' && <button type="button" className="icon-btn user-action-icon" aria-haspopup="dialog"
                aria-label={'Gestionar permisos de ' + account.name} title="Gestionar permisos" onClick={() => setEditing(account)}>
                <Icon name="tune" size={18} />
              </button>}
            </div>}
          </td>
          <td>{account.suspended_at ? <span className="user-account-status suspended" role="img" aria-label="Cuenta suspendida" title="Cuenta suspendida">
            <Icon name="ban" size={18} />
          </span> : account.id !== actorId && account.role_code !== 'superadmin' &&
            <button type="button" className="icon-btn user-action-icon suspend" aria-haspopup="dialog"
              aria-label={'Suspender cuenta de ' + account.name} title="Suspender cuenta" onClick={() => setTarget(account)}>
              <Icon name="ban" size={18} />
            </button>}</td>
        </tr>)}</tbody>
      </table> : <Empty icon="user">No hay cuentas que coincidan con la búsqueda.</Empty>)}
      <Pager meta={accounts.data?.meta} go={accounts.go} />
    </Panel>
    {creating && <CreateAdministrator created={(email) => {
      accounts.go(1);
      setFilters({ search: email, role: 'admin' });
      accounts.reload();
    }} />}
    {editing && <AdministratorPermissions account={editing} close={() => setEditing(undefined)} saved={() => {
      setEditing(undefined);
      updated('Permisos actualizados.');
    }} />}
    {target && <SuspendUser account={target} close={() => setTarget(undefined)} saved={() => {
      setTarget(undefined);
      updated('Cuenta suspendida.');
    }} />}
  </div>;
}
