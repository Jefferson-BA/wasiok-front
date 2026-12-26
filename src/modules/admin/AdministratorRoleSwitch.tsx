import { useState, type FormEvent } from 'react';
import { api, type Data, type ManagedUser } from '../../api/client';
import { Field, Switch } from '../../common/fields';
import { Alert, Modal } from '../../common/ui';
import { useAction } from '../../hooks/requests';
import { roleNames } from '../dashboard/Dashboard';

type BaseRole = NonNullable<ManagedUser['previous_role_code']>;

export function AdministratorRoleSwitch({ account, changed }: {
  account: ManagedUser;
  changed: (account: ManagedUser) => void;
}) {
  const action = useAction();
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const isAdmin = account.role_code === 'admin';
  const previousRole = account.previous_role_code;

  function save(is_admin: boolean, fallbackRole?: BaseRole) {
    void action.run(async () => {
      const { data } = await api<Data<ManagedUser>>('/admin/users/' + account.id + '/role', {
        method: 'PATCH',
        body: fallbackRole ? { is_admin, fallback_role: fallbackRole } : { is_admin },
      });
      setConfirmRemoval(false);
      changed(data);
    });
  }

  function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const role = new FormData(event.currentTarget).get('fallback_role');
    save(false, role === 'inquilino' || role === 'propietario' ? role : undefined);
  }

  return <div className="stack">
    <fieldset className="user-role-control" disabled={action.busy || confirmRemoval}>
      <Switch checked={isAdmin} label="Acceso de administrador" accessibleLabel={'Acceso de administrador para ' + account.name}
        onChange={(enabled) => {
          action.clear();
          if (enabled) save(true);
          else setConfirmRemoval(true);
        }} />
    </fieldset>
    {!confirmRemoval && <Alert error={action.error} />}
    {confirmRemoval && <Modal title="Retirar acceso de administrador" close={() => setConfirmRemoval(false)} busy={action.busy}>
      <form className="stack" onSubmit={remove}>
        <p>Se quitarán los permisos administrativos de <strong>{account.name}</strong>.</p>
        {previousRole ? <p>Se restaurará su rol de {roleNames[previousRole].toLowerCase()}.</p> : (
          <Field label="Rol después de retirar el acceso">
            <select name="fallback_role" defaultValue="" required disabled={action.busy}>
              <option value="" disabled>Selecciona un rol</option>
              <option value="inquilino">Inquilino</option>
              <option value="propietario">Propietario</option>
            </select>
          </Field>
        )}
        <Alert error={action.error} />
        <div className="row">
          <button className="btn danger" disabled={action.busy}>Retirar acceso</button>
          <button className="btn" type="button" disabled={action.busy} onClick={() => setConfirmRemoval(false)}>Cancelar</button>
        </div>
      </form>
    </Modal>}
  </div>;
}
