import { useEffect, useState } from 'react';
import { fetchDocument, type DocumentRecord } from '../../api/client';
import { Alert, Loading, Modal } from '../../common/ui';
import { useResource } from '../../hooks/requests';

function PreviewFile({ blob }: { blob: Blob }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);

  if (!url) return <Loading>Preparando vista previa…</Loading>;
  if (blob.type === 'application/pdf') {
    return <iframe className="document-preview-file" src={url} title="Documento PDF" />;
  }
  return <img className="document-preview-image" src={url} alt="Documento de verificación" />;
}

export function DocumentPreview({ document, close }: { document: DocumentRecord; close: () => void }) {
  const file = useResource((signal) => fetchDocument(document.scope, document.id, signal), document.scope + ':' + document.id);
  const blob = file.data;
  const supported = blob && ['application/pdf', 'image/jpeg', 'image/png'].includes(blob.type);

  return <Modal title={document.type === 'dni' ? 'Vista previa del DNI' : 'Vista previa del recibo'} close={close} className="document-preview-dialog">
    {file.loading && !blob && <Loading>Cargando documento…</Loading>}
    <Alert error={file.error} retry={file.reload} />
    {blob && (supported ? <PreviewFile blob={blob} />
      : <p className="notice caution">Este formato no admite vista previa. Usa la opción de descarga para abrir el archivo.</p>)}
  </Modal>;
}
