import { useState, type FormEvent } from 'react';
import { api, date, downloadDocument, fields, type Data, type DocumentRecord, type Property } from '../../api/client';
import { Alert, Empty, Icon, Loading, Pager, Panel, Status } from '../../common/ui';
import { useAction, usePage } from '../../hooks/requests';

const docNames: Record<string, string> = { dni: 'DNI', electricity: 'Recibo de luz', water: 'Recibo de agua' };

export function DocumentInfo({ document }: { document: DocumentRecord }) {
  return <div className="stack compact">
    <div className="row"><strong>{docNames[document.type] ?? document.type} · rev. {document.revision}</strong><Status value={document.status} /></div>
    <p className="muted">{date(document.created_at)}{document.property_id ? ' · Inmueble #' + document.property_id : ''}</p>
    {(document.rejection_reason || document.revocation_reason) && <p className="notice error">{document.rejection_reason || document.revocation_reason}</p>}
  </div>;
}

export function DocumentDownload({ document }: { document: DocumentRecord }) {
  const action = useAction();
  return <div className="stack compact"><button className="btn small" disabled={action.busy} onClick={() => void action.run(() => downloadDocument(document.scope, document.id))}>
    {action.busy ? 'Descargando…' : 'Descargar documento'}</button><Alert error={action.error} /></div>;
}

export function OwnerDocuments({ property }: { property?: number }) {
  const path = property ? '/owner/properties/' + property + '/documents' : '/owner/identity-documents';
  const documents = usePage<DocumentRecord>(path);
  const action = useAction();
  function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = new FormData(form);
    void action.run(async () => {
      const file = body.get('file');
      if (file instanceof File && file.size > 8 * 1024 * 1024) throw new Error('El documento supera los 8 MB.');
      await api(path, { method: 'POST', body });
      form.reset();
      documents.go(1);
      documents.reload();
    }, 'Documento enviado a revisión. Consulta aquí su estado y revisa la campana cuando el administrador responda.');
  }

  return <div className="stack">
    <form className="stack" onSubmit={upload}>
      <p className="muted">Carga privada para revisión por personal autorizado. PDF, JPG o PNG, hasta 8 MB.</p>
      <div className="form-grid">
        {property && <label>Tipo de recibo<select name="kind"><option value="electricity">Luz</option><option value="water">Agua</option></select></label>}
        <label>{property ? 'Archivo del recibo' : 'Archivo del DNI'}<input name="file" type="file" accept="application/pdf,image/jpeg,image/png" required /></label>
      </div>
      <Alert error={action.error} success={action.success} />
      {action.success && <a className="text-btn" href="#/notificaciones"><Icon name="bell" size={17} /> Ver notificaciones</a>}
      <button className="btn" disabled={action.busy}>{action.busy ? 'Subiendo…' : 'Enviar documento'}</button>
    </form>
    {documents.loading && <Loading>Consultando documentos…</Loading>}
    <Alert error={documents.error} retry={documents.reload} />
    {documents.data && (documents.data.data.length ? <div className="list">{documents.data.data.map((document) => <div className="list-item" key={document.id}><DocumentInfo document={document} /><DocumentDownload document={document} /></div>)}</div> : <p className="muted">Aún no hay documentos enviados.</p>)}
    <Pager meta={documents.data?.meta} go={documents.go} />
  </div>;
}

function PropertyForm({ property, saved, cancel }: { property?: Property; saved: (property: Property) => void; cancel: () => void }) {
  const action = useAction();
  return <form className="stack" onSubmit={(event) => {
    event.preventDefault();
    const body = fields(event.currentTarget);
    void action.run(async () => {
      const { data } = await api<Data<Property>>('/owner/properties' + (property ? '/' + property.id : ''), { method: property ? 'PATCH' : 'POST', body });
      saved(data);
    });
  }}>
    <div className="form-grid">
      <label>Ciudad<input name="city" required maxLength={100} defaultValue={property?.city} /></label>
      <label>Distrito<input name="district" required maxLength={100} defaultValue={property?.district} /></label>
      <label>Referencia pública<input name="public_area" required maxLength={160} defaultValue={property?.public_area} placeholder="Ej. Cerca del parque" /></label>
      <label>Dirección exacta (privada)<input name="exact_address" autoComplete="street-address" required maxLength={500} defaultValue={property?.exact_address} /></label>
    </div>
    <Alert error={action.error} />
    <div className="row"><button className="btn primary" disabled={action.busy}>{action.busy ? 'Guardando…' : 'Guardar inmueble'}</button><button type="button" className="text-btn" disabled={action.busy} onClick={cancel}>Cancelar</button></div>
  </form>;
}

function RoomForm({ property, reload }: { property: number; reload: () => void }) {
  const action = useAction();
  return <form className="stack" onSubmit={(event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const body = fields(form);
    void action.run(async () => {
      await api('/owner/properties/' + property + '/rooms', { method: 'POST', body });
      form.reset();
      reload();
    }, 'Cuarto registrado.');
  }}>
    <div className="form-grid"><label>Referencia del cuarto<input name="reference" placeholder="Ej. Cuarto 301" required maxLength={80} /></label>
      <label>Tamaño en m² (opcional)<input name="size_square_metres" type="number" min={1} max={1000} /></label></div>
    <Alert error={action.error} success={action.success} />
    <button className="btn" disabled={action.busy}><Icon name="plus" size={16} />{action.busy ? 'Guardando…' : 'Agregar cuarto'}</button>
  </form>;
}

export function Properties({ properties, reload }: { properties: Property[] | undefined; reload: () => void }) {
  const [edit, setEdit] = useState<Property | 'new' | null>(null);
  const [selected, setSelected] = useState<number>();
  const [message, setMessage] = useState('');
  const property = properties?.find((entry) => entry.id === selected) ?? properties?.[0];
  return <div className="stack">
    <Panel title="Mis inmuebles">
      <Alert success={message} />
      {edit && <PropertyForm key={edit === 'new' ? edit : edit.id} property={edit === 'new' ? undefined : edit} cancel={() => setEdit(null)}
        saved={(entry) => { setSelected(entry.id); setEdit(null); setMessage('Inmueble guardado.'); reload(); }} />}
      {!edit && <button className="btn primary" onClick={() => { setMessage(''); setEdit('new'); }}><Icon name="plus" size={17} /> Agregar inmueble</button>}
      {properties?.length === 0 && <Empty icon="home">Tus inmuebles aparecerán aquí.</Empty>}
      {property && <>
        <label>Inmueble<select value={property.id} onChange={(event) => { setSelected(Number(event.target.value)); setEdit(null); }}>
          {properties?.map((item) => <option key={item.id} value={item.id}>{item.district} · {item.exact_address}</option>)}
        </select></label>
        <div className="split"><p>{property.public_area}, {property.district}, {property.city}</p>
          <button className="text-btn" onClick={() => { setMessage(''); setEdit(property); }}>Editar inmueble</button></div>
      </>}
    </Panel>
    {property && <Panel title="Cuartos del inmueble">
      {property.rooms.length > 0 ? <ul className="chips">{property.rooms.map((room) => <li key={room.id}>{room.reference}{room.size_square_metres ? ' · ' + room.size_square_metres + ' m²' : ''}</li>)}</ul> : <p className="muted">Registra un cuarto para crear su anuncio.</p>}
      <RoomForm key={property.id} property={property.id} reload={reload} />
    </Panel>}
    <Panel title="Verificación de identidad"><OwnerDocuments /></Panel>
    {property && <Panel title="Verificación del inmueble"><OwnerDocuments key={property.id} property={property.id} /></Panel>}
  </div>;
}
