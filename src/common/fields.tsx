import { useState, type ReactNode } from 'react';
import { Icon } from './ui';

export function Skeleton({ className = '' }: { className?: string }) {
  return <span className={'skeleton ' + className} aria-hidden="true" />;
}

export function MediaImage({ src, alt, eager = false, missing = 'Sin fotos' }: {
  src?: string; alt: string; eager?: boolean; missing?: string;
}) {
  if (!src) return <ImageFallback message={missing} />;
  return <ImageLoader key={src} src={src} alt={alt} eager={eager} />;
}

function ImageFallback({ message }: { message: string }) {
  return <div className="room-placeholder"><Icon name="bed" size={27} /><span>{message}</span></div>;
}

function ImageLoader({ src, alt, eager }: { src: string; alt: string; eager: boolean }) {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  if (state === 'failed') return <ImageFallback message="Imagen no disponible" />;
  return <div className="media-image" data-image-state={state}>
    {state === 'loading' && <Skeleton className="media-skeleton" />}
    <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined}
      decoding="async" onLoad={() => setState('ready')} onError={() => setState('failed')} />
  </div>;
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return <label className="field">
    <span className="field-label">{label}</span>
    {children}
    {hint && <span className="field-hint">{hint}</span>}
    {error && <span className="field-error">{error}</span>}
  </label>;
}

export function PasswordField({ name, label, newPassword, minimum }: {
  name: string; label: string; newPassword: boolean; minimum?: number;
}) {
  const [visible, setVisible] = useState(false);
  const id = 'auth-' + name;
  return <div className="field password-control">
    <label htmlFor={id}>{label}</label>
    <div className="password-field">
      <input id={id} name={name} type={visible ? 'text' : 'password'} minLength={minimum}
        autoComplete={newPassword ? 'new-password' : 'current-password'} required />
      <button className="text-btn" type="button" aria-controls={id} aria-label={(visible ? 'Ocultar ' : 'Mostrar ') + label.toLowerCase()}
        onClick={() => setVisible(!visible)}>{visible ? 'Ocultar' : 'Mostrar'}</button>
    </div>
  </div>;
}

export function Switch({ name, value, checked, onChange, label, accessibleLabel = label, description }: {
  name?: string; value?: string; checked: boolean; onChange: (checked: boolean) => void;
  label: string; accessibleLabel?: string; description?: string;
}) {
  return <label className="switch-row">
    <span><span className="switch-label">{label}</span>{description && <small>{description}</small>}</span>
    <input className="switch-input" type="checkbox" role="switch" name={name} value={value}
      aria-label={accessibleLabel} checked={checked} onChange={(event) => onChange(event.target.checked)} />
    <span className="switch-track" aria-hidden="true" />
  </label>;
}
