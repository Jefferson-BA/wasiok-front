import { useState } from 'react';
import { allPages, api, date, fields, type DocumentRecord } from '../../api/client';
import { Alert, Empty, Icon, Loading, Pager, Panel } from '../../common/ui';
import { useAction, useResource } from '../../hooks/requests';
import { DocumentDownload, DocumentInfo } from '../owner/Properties';
import { DocumentPreview } from './DocumentPreview';
import './document-queue.css';

type Scope = DocumentRecord['scope'];
type Submission = { key: string; name: string; ownerKnown: boolean; documents: DocumentRecord[] };

const categories: { scope: Scope; title: string }[] = [
  { scope: 'identity', title: 'DNI' },
  { scope: 'property', title: 'Recibos de inmueble' },
];

function groupSubmissions(documents: DocumentRecord[]) {
  const groups = new Map<string, Submission>();
  const ordered = [...documents].sort((first, second) => Date.parse(second.created_at) - Date.parse(first.created_at));

  for (const document of ordered) {
    const owner = document.owner;
    const key = owner ? 'owner-' + owner.id : document.scope + '-' + document.id;
    const group = groups.get(key);
    if (group) {
      group.documents.push(document);
      continue;
    }
    const category = document.scope === 'identity' ? 'DNI' : 'Recibo de inmueble';
    groups.set(key, {
      key, name: owner?.name ?? category + ' #' + document.id, ownerKnown: Boolean(owner), documents: [document],
    });
  }
  return [...groups.values()];
}

function ReviewDocument({ document, reviewed }: { document: DocumentRecord; reviewed: (message: string) => void }) {
  const [preview, setPreview] = useState(false);
  const [decision, setDecision] = useState<'approved' | 'rejected'>();
  const action = useAction();
  return <div className="review-item stack">
      <div className="split"><DocumentInfo document={document} />
        <div className="row">
          <button type="button" className="btn small" onClick={() => setPreview(true)}>Vista previa</button>
          <DocumentDownload document={document} />
        </div>
      </div>
      <form className="stack" onSubmit={(event) => {
        event.preventDefault();
        const body = fields(event.currentTarget);
        const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        const status = submitter?.value === 'approved' ? 'approved' : 'rejected';
        void action.run(async () => {
          if (status === 'rejected' && !String(body.reason).trim()) throw new Error('Indica el motivo del rechazo.');
          setDecision(status);
          await api('/admin/documents/' + document.scope + '/' + document.id, { method: 'PATCH', body: { ...body, status } });
          reviewed(status === 'approved' ? 'Documento aprobado.' : 'Documento rechazado.');
        });
      }}>
        <label>Motivo (obligatorio para rechazar)<textarea name="reason" rows={2} maxLength={500} /></label>
        <div className="row"><button className="btn primary small" value="approved" disabled={action.busy}>
          {action.busy && decision === 'approved' ? 'Aprobando…' : 'Aprobar documento'}
        </button><button className="btn danger small" value="rejected" disabled={action.busy}>
          {action.busy && decision === 'rejected' ? 'Rechazando…' : 'Rechazar documento'}
        </button></div>
      </form>
    <Alert error={action.error} />
    {preview && <DocumentPreview document={document} close={() => setPreview(false)} />}
  </div>;
}

export function DocumentQueue() {
  const queue = useResource(async (signal) => {
    const documents = await Promise.all(categories.map(({ scope }) => allPages<DocumentRecord>('/admin/documents/' + scope, signal)));
    return documents.flat();
  }, 'admin-verification');
  const [selection, setSelection] = useState<{ key: string; scope: Scope }>();
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState('');
  const [showUnidentified, setShowUnidentified] = useState(false);
  const [reviewedDocuments, setReviewedDocuments] = useState<Set<string>>(() => new Set());
  const perPage = 15;
  const submissions = groupSubmissions((queue.data ?? []).filter((document) =>
    !reviewedDocuments.has(document.scope + '-' + document.id)));
  const unidentified = submissions.filter(({ ownerKnown }) => !ownerKnown);
  const inbox = showUnidentified ? unidentified : submissions.filter(({ ownerKnown }) => ownerKnown);
  const lastPage = Math.max(1, Math.ceil(inbox.length / perPage));
  const currentPage = Math.min(page, lastPage);
  const current = submissions.find(({ key }) => key === selection?.key);
  const visible = inbox.slice((currentPage - 1) * perPage, currentPage * perPage);
  const documents = current?.documents.filter(({ scope }) => scope === selection?.scope) ?? [];

  return <Panel title="Cola de verificación">
    <button type="button" className="btn small" disabled={queue.loading} onClick={queue.reload}>
      {queue.loading ? 'Actualizando…' : 'Actualizar cola'}
    </button>
    <Alert success={message} />
    {queue.loading && !queue.data && <Loading>Consultando envíos…</Loading>}
    <Alert error={queue.error} retry={queue.reload} />
    {queue.data && !current && (submissions.length > 0 ?
      <section className="stack" aria-label={showUnidentified ? 'Envíos sin identificar' : 'Usuarios con revisión pendiente'}>
        <h3>{showUnidentified ? 'Envíos sin identificar' : 'Usuarios con revisión pendiente'}</h3>
        {(unidentified.length > 0 || showUnidentified) && <div className="stack compact">
          {unidentified.length > 0 && <p className="muted">La API no identifica al usuario de algunos envíos.</p>}
          <button type="button" className="text-btn" onClick={() => { setShowUnidentified(!showUnidentified); setPage(1); }}>
            {showUnidentified ? 'Volver a los usuarios' : 'Revisar envíos sin identificar'}
          </button>
        </div>}
        <ul className="verification-list">
          {visible.map((entry) => <li key={entry.key}><button type="button" className="verification-entry"
            onClick={() => {
              setSelection({ key: entry.key, scope: entry.documents.some(({ scope }) => scope === 'identity') ? 'identity' : 'property' });
              setMessage('');
              requestAnimationFrame(() => document.getElementById('detalle-verificacion')?.focus());
            }}>
            <span className="stack compact"><strong>{entry.name}</strong>
              <span className="muted">{date(entry.documents[0].created_at)} · {entry.documents.length} {entry.documents.length === 1 ? 'pendiente' : 'pendientes'}</span>
            </span>
            <Icon name="chevron" size={17} />
          </button></li>)}
        </ul>
        {visible.length === 0 && <Empty icon="shield">{showUnidentified ? 'No quedan envíos sin identificar.' : 'No hay usuarios identificados con revisiones pendientes.'}</Empty>}
        <Pager meta={{ current_page: currentPage, last_page: lastPage, total: inbox.length }} go={setPage} />
      </section> : <Empty icon="shield">La cola de verificación está vacía.</Empty>)}
      {current && selection && <section className="stack" aria-label={'Documentos de ' + current.name} id="detalle-verificacion" tabIndex={-1}>
        <button className="text-btn" type="button" onClick={() => { setSelection(undefined); setMessage(''); }}>
          <Icon name="back" size={17} /> {showUnidentified ? 'Volver a los envíos' : 'Volver a los usuarios'}
        </button>
        <h3>{current.name}</h3>
        <div className="verification-tabs" role="group" aria-label="Tipo de documento">
          {categories.map(({ title, scope }) => <button key={scope} type="button" aria-pressed={selection.scope === scope}
            onClick={() => setSelection({ key: selection.key, scope })}>{title}</button>)}
        </div>
        {documents.length ? <div className="list">{documents.map((document) => <ReviewDocument
          key={document.scope + '-' + document.id} document={document} reviewed={(message) => {
            setReviewedDocuments((current) => new Set(current).add(document.scope + '-' + document.id));
            setMessage(message);
          }} />)}</div>
          : <Empty icon="shield">{current.ownerKnown ? 'No hay documentos pendientes en esta sección.' : 'Este envío contiene únicamente el documento de la otra sección.'}</Empty>}
      </section>}
  </Panel>;
}
