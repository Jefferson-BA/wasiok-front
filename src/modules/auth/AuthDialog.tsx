import { useState, type FormEvent } from 'react';
import { api, fields, type Data, type User } from '../../api/client';
import { Field, PasswordField } from '../../common/fields';
import { Alert, Icon, Modal } from '../../common/ui';
import { useAction } from '../../hooks/requests';

type Mode = 'login' | 'register' | 'forgot' | 'reset' | 'challenge';
export type AuthRequest = { mode: Mode; role?: 'inquilino' | 'propietario'; after?: (user: User) => void };

export function AuthDialog({ request, close, signedIn, reset }: {
  request: AuthRequest; close: () => void; signedIn: (user: User) => void; reset?: { token: string; email: string };
}) {
  const [mode, setMode] = useState(request.mode);
  const [recovery, setRecovery] = useState(false);
  const action = useAction();
  const title = { login: 'Iniciar sesión', register: 'Crear una cuenta', forgot: 'Recuperar contraseña', reset: 'Cambiar contraseña', challenge: 'Verificación en dos pasos' }[mode];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = fields(event.currentTarget);
    void action.run(async () => {
      if ((mode === 'register' || mode === 'reset') && body.password !== body.password_confirmation) {
        throw new Error('Las contraseñas ingresadas deben coincidir.');
      }
      if (mode === 'forgot') {
        await api('/auth/forgot-password', { method: 'POST', body });
        return;
      }
      if (mode === 'reset') {
        await api('/auth/reset-password', { method: 'POST', body: { ...body, token: reset?.token } });
        window.history.replaceState(null, '', '/' + location.hash);
        setMode('login');
        return;
      }
      const endpoint = mode === 'challenge' ? 'two-factor-challenge' : mode;
      const result = await api<{ two_factor?: boolean } | undefined>('/auth/' + endpoint, { method: 'POST', body });
      if (result?.two_factor) {
        setMode('challenge');
        return;
      }
      const { data } = await api<Data<User>>('/auth/me');
      signedIn(data);
    }, mode === 'forgot' ? 'Si el correo pertenece a una cuenta, recibirás las instrucciones.' : mode === 'reset' ? 'Contraseña actualizada. Ya puedes iniciar sesión.' : undefined);
  }

  return <Modal title={title} close={close} busy={action.busy}>
    <form className="stack" onSubmit={submit} key={mode}>
      <Alert error={action.error} success={action.success} />
      {mode === 'register' && <>
        <Field label="Nombre completo"><input name="name" required maxLength={255} autoComplete="name" /></Field>
        <Field label="Quiero usar Wasiok como"><select name="role" defaultValue={request.role ?? 'inquilino'}><option value="inquilino">Inquilino</option><option value="propietario">Propietario</option></select></Field>
      </>}
      {mode !== 'challenge' && <Field label="Correo electrónico"><input type="email" name="email" required maxLength={254} autoComplete="username" defaultValue={mode === 'reset' ? reset?.email : undefined} /></Field>}
      {mode !== 'forgot' && mode !== 'challenge' && <PasswordField name="password" label="Contraseña" newPassword={mode !== 'login'} minimum={mode === 'login' ? undefined : 8} />}
      {(mode === 'register' || mode === 'reset') && <PasswordField name="password_confirmation" label="Confirma tu contraseña" newPassword minimum={8} />}
      {mode === 'challenge' && <>
        <label>{recovery ? 'Código de recuperación' : 'Código de autenticación'}<input key={String(recovery)} name={recovery ? 'recovery_code' : 'code'} required inputMode={recovery ? 'text' : 'numeric'} autoComplete="one-time-code" /></label>
        <button className="text-btn" type="button" onClick={() => setRecovery(!recovery)}>{recovery ? 'Usar código de autenticación' : 'Usar código de recuperación'}</button>
      </>}
      <button className="btn primary" disabled={action.busy}>{action.busy ? 'Enviando…' : mode === 'forgot' ? 'Enviar enlace' : mode === 'challenge' ? 'Confirmar código' : title}<Icon name="arrow" size={17} /></button>
      {mode === 'login' && <div className="split">
        <button type="button" className="text-btn" onClick={() => setMode('forgot')} disabled={action.busy}>Olvidé mi contraseña</button>
        <button type="button" className="text-btn" onClick={() => setMode('register')} disabled={action.busy}>Crear cuenta</button>
      </div>}
      {(mode === 'register' || mode === 'forgot') && <button type="button" className="text-btn" onClick={() => setMode('login')} disabled={action.busy}>Volver a iniciar sesión</button>}
    </form>
  </Modal>;
}
