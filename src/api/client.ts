export const base = '/api/v1';

type Body = Record<string, unknown> | FormData;
export type Method = 'POST' | 'PUT' | 'PATCH' | 'DELETE';
type Options = { method?: Method; body?: Body; signal?: AbortSignal };

const messages: Record<number, string> = {
  401: 'Inicia sesión para continuar.',
  403: 'Tu cuenta no tiene permiso para realizar esta acción.',
  404: 'El recurso solicitado ya no está disponible.',
  419: 'Tu sesión venció. Actualiza la página e inténtalo nuevamente.',
  422: 'Revisa los datos del formulario.',
  429: 'Has hecho varios intentos. Espera un momento y vuelve a intentar.',
};

const fieldLabels: Record<string, string> = {
  name: 'Nombre', email: 'Correo electrónico', password: 'Contraseña', role: 'Tipo de cuenta',
  code: 'Código de autenticación', recovery_code: 'Código de recuperación', token: 'Enlace de recuperación',
  city: 'Ciudad', district: 'Distrito', exact_address: 'Dirección exacta', public_area: 'Referencia pública',
  reference: 'Referencia', size_square_metres: 'Tamaño del cuarto', room_id: 'Cuarto', title: 'Título',
  description: 'Descripción', monthly_rent_cents: 'Alquiler mensual', min_rent_cents: 'Presupuesto mínimo',
  max_rent_cents: 'Presupuesto máximo', q: 'Palabra clave', services: 'Servicios', service_ids: 'Servicios',
  file: 'Archivo', kind: 'Tipo de documento', reason: 'Motivo', details: 'Detalles', resolution: 'Resolución',
  whatsapp_number: 'Número de WhatsApp', quantity: 'Cantidad', listing_id: 'Anuncio', price_cents: 'Precio',
};

function isSpanish(message: string) {
  return /[áéíóúüñ¿¡]|^(El |La |Los |Las |Tu |Alcanzaste |Este |Solo |Debes |No |Ya |Hay |Esa )/.test(message);
}

function validationDetails(errors: unknown) {
  if (!errors || typeof errors !== 'object') return [];
  return Object.entries(errors).flatMap(([field, issues]) => {
    const label = fieldLabels[field.split('.')[0]] ?? 'Campo';
    return (Array.isArray(issues) ? issues : []).filter((issue): issue is string => typeof issue === 'string').map((issue) => {
      if (isSpanish(issue)) return issue;
      if (/credentials do not match/i.test(issue)) return 'El correo o la contraseña son incorrectos.';
      if (/already been taken/i.test(issue)) return label + ' · Este valor ya está registrado.';
      if (/confirmation does not match/i.test(issue)) return 'Las contraseñas ingresadas deben coincidir.';
      if (/valid email address/i.test(issue)) return label + ' · Ingresa una dirección de correo válida.';
      if (/is required/i.test(issue)) return label + ' · Completa este campo.';
      if (field === 'max_rent_cents' && /greater than or equal/i.test(issue)) return 'El presupuesto máximo debe ser mayor o igual al mínimo.';
      return label + ' · Revisa el valor ingresado.';
    });
  });
}

export class ApiError extends Error {
  constructor(public status: number, public code?: string, message?: string, public details: string[] = []) {
    super(message || messages[status] || 'No se pudo completar la solicitud. Inténtalo nuevamente.');
  }
}

function xsrf() {
  const cookie = document.cookie.split('; ').find((entry) => entry.startsWith('XSRF-TOKEN='));
  return cookie ? decodeURIComponent(cookie.slice('XSRF-TOKEN='.length)) : '';
}

let csrfRequest: Promise<void> | undefined;
function refreshCsrf() {
  csrfRequest ??= fetch('/sanctum/csrf-cookie', { credentials: 'include', signal: AbortSignal.timeout(15000) })
    .then((response) => {
      if (!response.ok || !xsrf()) throw new ApiError(response.ok ? 419 : response.status);
    })
    .finally(() => { csrfRequest = undefined; });
  return csrfRequest;
}

async function request<T>(url: string, { method, body, signal }: Options = {}, binary = false): Promise<T> {
  try {
    if (method && !xsrf()) await refreshCsrf();
    const timeout = AbortSignal.timeout(30000);
    const fetchOptions: RequestInit = {
      method, credentials: 'include', cache: 'no-store',
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      body: body instanceof FormData ? body : body && JSON.stringify(body),
    };
    const send = () => fetch(url, {
      ...fetchOptions,
      headers: {
        Accept: 'application/json',
        ...(method && { 'X-XSRF-TOKEN': xsrf() }),
        ...(body && !(body instanceof FormData) && { 'Content-Type': 'application/json' }),
      },
    });
    let response = await send();
    if (method && response.status === 419) {
      await refreshCsrf();
      response = await send();
    }
    if (response.ok && binary) return await response.blob() as T;
    const isJson = response.headers.get('content-type')?.includes('application/json');
    const payload = isJson ? await response.json() : undefined;
    if (!response.ok) {
      if (response.status === 401 && !url.startsWith(base + '/auth/')) {
        window.dispatchEvent(new Event('wasiok:session-expired'));
      }
      const details = validationDetails(payload?.errors);
      const message = payload?.message;
      throw new ApiError(response.status, payload?.code,
        typeof message === 'string' && isSpanish(message) ? message : undefined, details);
    }
    if (!isJson && response.status !== 204 && response.status !== 202) {
      throw new ApiError(502, undefined, 'El servidor devolvió una respuesta inesperada.');
    }
    return payload as T;
  } catch (error) {
    if (error instanceof ApiError || signal?.aborted) throw error;
    throw new Error('No se pudo conectar con Wasiok. Inténtalo nuevamente.');
  }
}

export function api<T = void>(path: string, options?: Options) {
  return request<T>(base + path, options);
}

export function saveProfile(body: Body) {
  return request<void>('/settings/profile', { method: 'PATCH', body });
}

export function fetchDocument(scope: DocumentRecord['scope'], id: number, signal?: AbortSignal) {
  return request<Blob>(base + '/documents/' + scope + '/' + id + '/download', { signal }, true);
}

export async function downloadDocument(scope: DocumentRecord['scope'], id: number) {
  const blob = await fetchDocument(scope, id);
  const extension = ({ 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' } as Record<string, string>)[blob.type];
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'documento-' + id + (extension ? '.' + extension : '');
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type Data<T> = { data: T };
export type Page<T> = Data<T[]> & { meta: { current_page: number; last_page: number; total: number } };

export async function allPages<T>(path: string, signal?: AbortSignal) {
  const rows: T[] = [];
  let page = 1;
  let result: Page<T>;
  do {
    result = await api<Page<T>>(path + (path.includes('?') ? '&' : '?') + 'page=' + page, { signal });
    rows.push(...result.data);
    page += 1;
  } while (page <= result.meta.last_page);
  return rows;
}

export type User = {
  id: number; name: string; email: string; email_verified_at: string | null;
  role_code: 'inquilino' | 'propietario' | 'admin' | 'superadmin'; permissions: string[];
  tenant: { subtype: string; university_confirmation_status: string; university_confirmed_at: string | null } | null;
};
export type Service = { id: number; code: string; name: string };
export type Photo = { id: number; position: number; url: string };
export type Listing = {
  id: number; title: string; description: string | null; monthly_rent_cents: number;
  status: 'draft' | 'published' | 'expired' | 'rented' | 'paused'; city: string; district: string;
  public_area: string; size_square_metres: number | null; services: Service[]; photos: Photo[];
  expires_at: string | null; featured: boolean; verified: boolean; room_id?: number; pause_reason?: string | null;
};
export type Room = { id: number; reference: string; size_square_metres: number | null };
export type Property = { id: number; city: string; district: string; public_area: string; exact_address: string; rooms: Room[] };
export type DocumentRecord = {
  owner?: { id: number; name: string };
  id: number; scope: 'identity' | 'property'; type: string; property_id: number | null; revision: number;
  status: string; rejection_reason: string | null; revocation_reason: string | null; created_at: string;
};
export type Terms = {
  code: string; name: string; duration_days: number | null; publication_limit: number | null;
  extra_slots: number; featured_slots: number; includes_verified_badge: boolean;
};
export type Plan = Terms & { price_cents: number };
export type Purchase = {
  reference: string; status: string; amount_cents: number; quantity: number; confirmed_at: string | null;
  contracted_terms: Terms; payments?: { id: number; status: string; amount_cents: number }[];
};
export type Benefit = { id: number; type: string; quantity: number; starts_at: string; expires_at: string | null; listing_id: number | null };
export type Benefits = { publication_capacity: number; benefits: Benefit[] };
export type Notification = { id: string; data: { event?: string; message?: string }; read_at: string | null; created_at: string };
export type Report = { id: number; listing_id: number; reason: string; details: string | null; status: string; resolution: string | null; created_at: string };
export type ManagedUser = Pick<User, 'id' | 'name' | 'email' | 'role_code' | 'email_verified_at' | 'permissions'> & {
  suspended_at: string | null;
  previous_role_code: 'propietario' | 'inquilino' | null;
};

const currency = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', maximumFractionDigits: 2 });
export const soles = (cents: number) => currency.format(cents / 100);
export const cents = (value: FormDataEntryValue | string | null) => Math.round(Number(value) * 100);
export const date = (value: string) => new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeZone: 'America/Lima' }).format(new Date(value));
export const isActive = (listing: Listing) => listing.status === 'published' && !!listing.expires_at && Date.parse(listing.expires_at) > Date.now();
export function fields(form: HTMLFormElement) { return Object.fromEntries(new FormData(form)); }
