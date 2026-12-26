import { useState } from 'react';
import { api, date, fields, soles, type Data, type Listing } from '../../api/client';
import { MediaImage, Skeleton } from '../../common/fields';
import { Alert, Icon, Modal } from '../../common/ui';
import { useAction, useData } from '../../hooks/requests';
import { Badges, FavoriteButton, type RoomActions } from './RoomCards';

export function RoomDetail({ id, actions }: { id: number; actions: RoomActions }) {
  const room = useData<Listing>('/listings/' + id);
  const [modal, setModal] = useState<'contact' | 'report' | null>(null);
  const [photo, setPhoto] = useState(0);
  const [contactUrl, setContactUrl] = useState('');
  const contact = useAction();
  const report = useAction();
  const listing = room.data;
  function openContact() {
    setContactUrl('');
    setModal('contact');
  }

  function continueContact() {
    const tab = window.open('about:blank', '_blank');
    if (tab) tab.opener = null;
    void contact.run(async () => {
      try {
        const result = await api<Data<{ url: string }>>('/listings/' + id + '/contact', { method: 'POST' });
        const url = new URL(result.data.url);
        if (url.origin !== 'https://wa.me') throw new Error('El enlace de contacto no es válido.');
        setContactUrl(url.href);
        if (tab && !tab.closed) tab.location.href = url.href;
      } catch (error) {
        tab?.close();
        throw error;
      }
    });
  }

  return <main className="shell section detail">
    <a className="text-btn" href="#/explorar"><Icon name="back" size={18} /> Volver al catálogo</a>
    {room.loading && !listing && <div className="detail-grid" role="status" aria-label="Cargando ficha">
      <Skeleton className="detail-media" />
      <div className="panel stack"><Skeleton className="skeleton-line short" />
        <Skeleton className="skeleton-line" /><Skeleton className="skeleton-line medium" /></div>
    </div>}
    <Alert error={room.error} retry={room.reload} />
    {listing && <>
      <div className="detail-grid">
        <div className="stack">
          <div className="detail-media"><MediaImage src={listing.photos[photo]?.url} alt={'Foto de ' + listing.title} /><FavoriteButton listing={listing} actions={actions} /></div>
          {listing.photos.length > 1 && <div className="thumbnails">{listing.photos.map((image, index) => <button key={image.id} type="button" aria-label={'Ver foto ' + (index + 1)} aria-pressed={index === photo} onClick={() => setPhoto(index)}><MediaImage src={image.url} alt="" /></button>)}</div>}
          <div className="stack description"><h2>Sobre el cuarto</h2><p>{listing.description || 'El propietario aún no ha agregado una descripción.'}</p>
            <h2>Servicios</h2>{listing.services.length > 0 ? <ul className="chips">{listing.services.map((service) => <li key={service.id}>{service.name}</li>)}</ul> : <p>Servicios por confirmar con el propietario.</p>}
          </div>
        </div>
        <aside className="panel stack detail-aside">
          <Badges listing={listing} />
          <p className="location"><Icon name="pin" size={17} />{listing.district}, {listing.city}</p>
          <h1>{listing.title}</h1>
          <p>{listing.public_area}</p>
          {Number(listing.size_square_metres) > 0 && <p>{listing.size_square_metres} m²</p>}
          <div className="price">{soles(listing.monthly_rent_cents)} <small>/ mes</small></div>
          {listing.expires_at && <p className="muted">Anuncio vigente hasta el {date(listing.expires_at)}</p>}
          {actions.favoriteEnabled && <button className="btn primary" onClick={() => actions.tenant(openContact)}><Icon name="chat" /> Contactar por WhatsApp</button>}
          <button className="text-btn" onClick={() => actions.session(() => setModal('report'))}>Reportar anuncio</button>
        </aside>
      </div>
      {modal === 'contact' && <Modal title="Antes de abrir WhatsApp" close={() => setModal(null)} busy={contact.busy}>
        <div className="stack"><p className="notice caution">Evita enviar adelantos. Visita el cuarto y verifica la identidad del propietario antes de pagar.</p>
          <Alert error={contact.error} />
          {contactUrl ? <a href={contactUrl} target="_blank" rel="noopener noreferrer" className="btn primary"><Icon name="chat" /> Abrir WhatsApp</a>
            : <button className="btn primary" disabled={contact.busy} onClick={continueContact}><Icon name="chat" />{contact.busy ? 'Obteniendo enlace…' : 'Continuar a WhatsApp'}</button>}
        </div>
      </Modal>}
      {modal === 'report' && <Modal title="Reportar anuncio" close={() => setModal(null)} busy={report.busy}>
        <form className="stack" onSubmit={(event) => {
          event.preventDefault();
          const body = fields(event.currentTarget);
          void report.run(() => api('/listings/' + id + '/reports', { method: 'POST', body }), 'Enviamos tu reporte al equipo de moderación.');
        }}>
          <Alert error={report.error} success={report.success} />
          {!report.success && <>
            <label>Motivo<input name="reason" required maxLength={100} /></label>
            <label>Detalles<textarea name="details" maxLength={2000} /></label>
            <button className="btn primary" disabled={report.busy}>{report.busy ? 'Enviando…' : 'Enviar reporte'}</button>
          </>}
        </form>
      </Modal>}
    </>}
  </main>;
}
