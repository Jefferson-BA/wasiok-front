import { useState, type FormEvent } from 'react';
import { ApiError, allPages, api, cents, date, fields, isActive, soles, type Benefits, type Data, type Listing, type Plan, type Property, type Service } from '../../api/client';
import { CheckoutForm, PlansAndPurchases } from '../commerce/Commerce';
import { Properties } from './Properties';
import { Field, MediaImage } from '../../common/fields';
import { Alert, Empty, Icon, Loading, Modal, Panel, Status } from '../../common/ui';
import { useAction, useData, useResource } from '../../hooks/requests';

const benefitLabels: Record<string, string> = {
  extra_slot: 'Cupo adicional', publication_limit: 'Límite de publicaciones',
  featured_listing: 'Anuncio destacado', verified_badge: 'Beneficio de cuenta verificada',
};
const pauseLabels: Record<string, string> = {
  owner: 'Pausado por el propietario', moderated: 'Pausado por moderación',
  moderation_cleared: 'Moderación levantada', quota_expired: 'Cupo vencido',
  documents_revoked: 'Documentos revocados', account_suspended: 'Cuenta suspendida',
};

function ContactSettings() {
  const action = useAction();
  return <Panel title="WhatsApp de contacto"><form className="stack" onSubmit={(event) => {
    event.preventDefault();
    const value = String(fields(event.currentTarget).whatsapp_number).trim().replace(/[\s-]/g, '');
    void action.run(async () => {
      if (!/^\+?[1-9]\d{7,14}$/.test(value)) throw new Error('Ingresa un número válido con el código de país.');
      await api('/owner/contact-settings', { method: 'PATCH', body: { whatsapp_number: value } });
    }, 'Número de WhatsApp guardado.');
  }}>
    <Field label="Número con código de país" hint="Para Perú, agrega +51 antes del número.">
      <input name="whatsapp_number" type="tel" placeholder="+51 999 999 999" required autoComplete="tel" />
    </Field>
    <Alert error={action.error} success={action.success} />
    <button className="btn" disabled={action.busy}>{action.busy ? 'Guardando…' : 'Guardar WhatsApp'}</button>
  </form></Panel>;
}

function Photos({ onChange, listing }: { onChange: () => void; listing: Listing }) {
  const action = useAction();
  const url = '/owner/listings/' + listing.id + '/photos';
  return <div className="stack">
    <h3>Fotos del cuarto</h3>
    {listing.photos.length > 0 && <div className="photo-editor">{listing.photos.map((photo, index) => <div key={photo.id}>
      <div className="photo-thumb"><MediaImage src={photo.url} alt={'Foto ' + (index + 1)} /></div>
      <button type="button" disabled={action.busy} className="text-btn" onClick={() => void action.run(async () => {
        await api(url + '/' + photo.id, { method: 'DELETE' });
        onChange();
      }, 'Foto retirada del anuncio.')}>Quitar foto {index + 1}</button>
    </div>)}</div>}
    <form className="row" onSubmit={(event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const body = new FormData(form);
      void action.run(async () => {
        const file = body.get('file');
        if (file instanceof File && file.size > 6 * 1024 * 1024) throw new Error('La foto supera los 6 MB.');
        await api(url, { method: 'POST', body });
        form.reset();
        onChange();
      }, 'Foto agregada al anuncio.');
    }}><Field label="Foto del cuarto" hint="JPG, PNG o WebP, hasta 6 MB."><input type="file" name="file" accept="image/jpeg,image/png,image/webp" required /></Field>
      <button className="btn small" disabled={action.busy}>{action.busy ? 'Procesando…' : 'Subir foto'}</button></form>
    <Alert error={action.error} success={action.success} />
  </div>;
}

function ListingEditor({ initial, properties, listings, saved, exceeded, reload, close }: {
  initial?: Listing; properties?: Property[]; listings?: Listing[]; saved: (message: string) => void;
  exceeded: () => void; reload: () => void; close: () => void;
}) {
  const services = useData<Service[]>('/services');
  const [local, setLocal] = useState(initial);
  const [selectedServices, setSelectedServices] = useState(initial?.services.map((service) => service.id) ?? []);
  const listing = listings?.find((item) => item.id === local?.id) ?? local;
  const available = properties?.flatMap((property) => property.rooms.filter((room) => !listings?.some((item) => item.room_id === room.id))
    .map((room) => ({ ...room, label: property.district + ' · ' + room.reference }))) ?? [];
  const action = useAction();

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const publish = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'publish';
    void action.run(async () => {
      const body = {
        ...(listing ? {} : { room_id: Number(form.get('room_id')) }),
        title: form.get('title'), description: form.get('description'), monthly_rent_cents: cents(form.get('rent')),
        service_ids: selectedServices,
      };
      const { data } = await api<Data<Listing>>(listing ? '/owner/listings/' + listing.id : '/owner/listings',
        { method: listing ? 'PATCH' : 'POST', body });
      setLocal(data);
      reload();
      if (publish) {
        try {
          const operation = data.status === 'published' || data.status === 'expired' ? 'renew' : 'publish';
          const result = await api<Data<Listing>>('/owner/listings/' + data.id + '/' + operation, { method: 'POST' });
          setLocal(result.data);
          saved('Cuarto publicado.');
          reload();
        } catch (error) {
          if (error instanceof ApiError && error.code === 'PUBLICATION_LIMIT_REACHED') {
            exceeded();
            return;
          }
          throw error;
        }
      }
    }, publish ? undefined : 'Cambios guardados.');
  }

  return <Panel title={listing ? 'Editar anuncio' : 'Crear anuncio'}>
    <form className="stack" onSubmit={save}>
      {!listing && <label>Cuarto<select name="room_id" required defaultValue=""><option value="" disabled>Selecciona un cuarto sin anuncio</option>
        {available.map((room) => <option key={room.id} value={room.id}>{room.label}</option>)}
      </select></label>}
      {!listing && available.length === 0 && <p className="notice caution">Registra un cuarto disponible en <a className="text-btn" href="#/propietario/inmuebles">Mis inmuebles</a>.</p>}
      <div className="form-grid">
        <Field label="Título del anuncio"><input name="title" defaultValue={initial?.title} placeholder="Ej. Cuarto amoblado en San Miguel" required maxLength={160} /></Field>
        <Field label="Alquiler mensual (S/)"><input name="rent" type="number" defaultValue={initial ? initial.monthly_rent_cents / 100 : undefined} min={0.01} max={1000000} step={0.01} required /></Field>
      </div>
      <Field label="Descripción" hint="Describe el espacio, los servicios incluidos y las condiciones de alquiler.">
        <textarea name="description" rows={4} defaultValue={initial?.description ?? ''} maxLength={4000} />
      </Field>
      <fieldset>
        <legend>Servicios</legend>
        {services.loading && <Loading>Consultando servicios…</Loading>}
        <Alert error={services.error} retry={services.reload} />
        <div className="check-list">{services.data?.map((service) => <label key={service.id}><input type="checkbox" checked={selectedServices.includes(service.id)}
          onChange={(event) => setSelectedServices(event.target.checked ? [...selectedServices, service.id] : selectedServices.filter((id) => id !== service.id))} />{service.name}</label>)}</div>
      </fieldset>
      <Alert error={action.error} success={action.success} />
      <div className="row">
        <button className="btn" disabled={action.busy || (!listing && !available.length)}>{action.busy ? 'Guardando…' : listing && listing.status !== 'draft' ? 'Guardar cambios' : 'Guardar borrador'}</button>
        {(!listing || (!isActive(listing) && listing.status !== 'rented' && listing.pause_reason !== 'moderated')) && <button className="btn primary" value="publish" disabled={action.busy || (!listing && !available.length)}>Guardar y publicar</button>}
        <button type="button" className="text-btn" onClick={close} disabled={action.busy}>Cerrar formulario</button>
      </div>
    </form>
    {listing && <Photos listing={listing} onChange={reload} />}
  </Panel>;
}

function BenefitsPanel({ data, active, updated }: { data: Benefits; active: Listing[]; updated: () => void }) {
  const action = useAction();
  return <Panel title="Beneficios vigentes">
    {data.benefits.length === 0 && <p className="muted">Aún no tienes beneficios de pago vigentes.</p>}
    {data.benefits.map((benefit) => <div className="list-item" key={benefit.id}>
      <div><strong>{benefitLabels[benefit.type] ?? benefit.type} · {benefit.quantity}</strong>
        <p>Pago confirmado · {benefit.expires_at ? 'Vigente hasta el ' + date(benefit.expires_at) : 'Sin fecha de vencimiento'}</p></div>
      {benefit.type === 'featured_listing' && (active.length > 0
        ? <form className="row" key={String(benefit.listing_id)} onSubmit={(event) => {
          event.preventDefault();
          const listingId = Number(fields(event.currentTarget).listing_id);
          void action.run(async () => {
            await api('/owner/featured', { method: 'PUT', body: { listing_id: listingId, benefit_id: benefit.id } });
            updated();
          }, 'Anuncio destacado actualizado.');
        }}>
          <label>Anuncio destacado<select name="listing_id" required defaultValue={benefit.listing_id ?? ''}>
            <option value="" disabled>Selecciona un anuncio</option>
            {active.map((listing) => <option key={listing.id} value={listing.id}>{listing.title}</option>)}
          </select></label><button className="btn small" disabled={action.busy}>Guardar selección</button>
        </form> : <p className="muted">Publica un anuncio para usar este beneficio.</p>)}
    </div>)}
    <Alert error={action.error} success={action.success} />
  </Panel>;
}

export function Owner({ section }: { section: string }) {
  const properties = useResource((signal) => allPages<Property>('/owner/properties', signal), 'properties');
  const listings = useResource((signal) => allPages<Listing>('/owner/listings', signal), 'listings');
  const benefits = useData<Benefits>('/owner/benefits');
  const plans = useData<Plan[]>('/plans');
  const [editor, setEditor] = useState<Listing | 'new' | null>(null);
  const [limit, setLimit] = useState(false);
  const [choice, setChoice] = useState<Plan>();
  const [message, setMessage] = useState('');
  const action = useAction();
  const active = (listings.data ?? []).filter(isActive);
  const capacity = benefits.data?.publication_capacity;
  const planOptions = plans.data?.filter((plan) => plan.code === 'extra_slot' || plan.code === 'super_premium');
  const tab = section;

  function reload() { listings.reload(); benefits.reload(); }
  function openEditor(entry: Listing | 'new') {
    setEditor(entry);
    requestAnimationFrame(() => document.querySelector('#editor-anuncio')?.scrollIntoView({ behavior: 'smooth' }));
  }
  function changeListing(listing: Listing, operation: 'publish' | 'renew' | 'pause' | 'rent') {
    setMessage('');
    const success = { publish: 'Cuarto publicado.', renew: 'Disponibilidad renovada.', pause: 'Anuncio pausado.', rent: 'Anuncio marcado como alquilado.' };
    void action.run(async () => {
      try {
        await api('/owner/listings/' + listing.id + '/' + operation, { method: 'POST' });
        reload();
        setMessage(success[operation]);
      } catch (error) {
        if (error instanceof ApiError && error.code === 'PUBLICATION_LIMIT_REACHED') {
          setEditor(listing);
          setLimit(true);
          return;
        }
        throw error;
      }
    });
  }

  return <>
    <div className="section-heading"><div><h1>Panel del propietario</h1><p>Gestiona tus cuartos y publicaciones.</p></div>
      {listings.data && capacity !== undefined && <div className="quota"><strong>{active.length} / {capacity}</strong><span>Cupos usados</span><progress aria-label="Cupos usados" value={Math.min(active.length, capacity)} max={Math.max(capacity, 1)} /></div>}
    </div>
    {tab === 'anuncios' && <>
      <div className="split"><h2>Mis anuncios</h2><button className="btn primary" onClick={() => openEditor('new')}><Icon name="plus" size={17} /> Nuevo anuncio</button></div>
      <Alert error={listings.error} retry={listings.reload} />
      <Alert error={benefits.error} retry={benefits.reload} />
      <Alert error={action.error} success={message} />
      {listings.loading && <Loading>Consultando anuncios…</Loading>}
      {listings.data && (listings.data.length ? <div className="panel list">{listings.data.map((listing) => <div className="list-item" key={listing.id}>
        <div className="stack compact"><div className="row"><strong>{listing.title}</strong><Status value={listing.status} /></div>
          <p>{listing.district}, {listing.city} · {soles(listing.monthly_rent_cents)} / mes</p>
          {listing.expires_at && <p className="muted">Vigencia hasta el {date(listing.expires_at)}</p>}
          {listing.pause_reason && <p className="muted">{pauseLabels[listing.pause_reason] ?? 'Pausa registrada'}</p>}
        </div>
        <div className="row"><button className="btn small" onClick={() => openEditor(listing)}>Editar</button>
          {listing.status === 'published' || listing.status === 'expired' ?
            <button className="btn primary small" disabled={action.busy} onClick={() => changeListing(listing, 'renew')}>Renovar ahora</button>
            : listing.status !== 'rented' && listing.pause_reason !== 'moderated' && <button className="btn primary small" disabled={action.busy} onClick={() => changeListing(listing, 'publish')}>Publicar</button>}
          {isActive(listing) && <>
            <button className="btn small" disabled={action.busy} onClick={() => changeListing(listing, 'pause')}>Pausar</button>
            <button className="btn small" disabled={action.busy} onClick={() => changeListing(listing, 'rent')}>Marcar alquilado</button>
          </>}
        </div>
      </div>)}</div> : <Empty>Aún no tienes anuncios. Crea uno para empezar.</Empty>)}
    </>}
    {editor && <div id="editor-anuncio" hidden={tab !== 'anuncios'}>
      {properties.loading && <Loading>Consultando cuartos…</Loading>}
      <Alert error={properties.error} retry={properties.reload} />
      <ListingEditor key={editor === 'new' ? editor : editor.id} initial={editor === 'new' ? undefined : editor}
        properties={properties.data} listings={listings.data} saved={(result) => { setEditor(null); setMessage(result); }}
        exceeded={() => setLimit(true)} reload={reload} close={() => setEditor(null)} />
    </div>}
    {tab === 'inmuebles' && <>{properties.loading && <Loading>Consultando inmuebles…</Loading>}<Alert error={properties.error} retry={properties.reload} /><Properties properties={properties.data} reload={properties.reload} /></>}
    {tab === 'planes' && <>
      <PlansAndPurchases plans={plans} updated={reload} />
      {benefits.loading && <Loading>Consultando beneficios…</Loading>}
      <Alert error={benefits.error} retry={benefits.reload} />
      {benefits.data && <BenefitsPanel data={benefits.data} active={active} updated={reload} />}
    </>}
    {tab === 'cuenta' && <ContactSettings />}
    {limit && <Modal title={choice ? 'Revisar ampliación de cupo' : 'Alcanzaste el límite de publicaciones'} close={() => { setLimit(false); setChoice(undefined); }}>
      {choice ? <CheckoutForm plan={choice} updated={reload} returnTo={() => setChoice(undefined)} /> : <div className="stack">
        <p>Tu anuncio está guardado. Amplía tu cupo para activar otro cuarto.</p>
        {plans.loading && <Loading>Consultando precios…</Loading>}
        <Alert error={plans.error} retry={plans.reload} />
        {planOptions?.map((plan) => <button className="btn limit-option" key={plan.code} onClick={() => setChoice(plan)}>
          <span><strong>{plan.name}</strong>{plan.duration_days ? ' · ' + plan.duration_days + ' días' : ''}</span><strong>{soles(plan.price_cents)}</strong>
        </button>)}
        {planOptions?.length === 0 && <p className="muted">Actualmente no hay ampliaciones disponibles.</p>}
        <button className="text-btn" onClick={() => { setLimit(false); requestAnimationFrame(() => document.querySelector('#editor-anuncio')?.scrollIntoView({ behavior: 'smooth' })); }}><Icon name="back" size={17} /> Volver al borrador</button>
      </div>}
    </Modal>}
  </>;
}
