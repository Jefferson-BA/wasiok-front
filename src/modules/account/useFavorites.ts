import { useEffect, useState } from 'react';
import { allPages, api, type Listing } from '../../api/client';
import { useAction, useResource } from '../../hooks/requests';

export function useFavorites(userId?: number) {
  const [changes, setChanges] = useState<Record<number, boolean>>({});
  const [revision, setRevision] = useState(0);
  const action = useAction();
  const associated = useResource((signal) => allPages<Listing>('/favorites', signal), userId ? 'favorites:' + userId : null);
  const ids = new Set(associated.data?.map((listing) => listing.id));
  for (const [id, selected] of Object.entries(changes)) {
    if (selected) ids.add(Number(id));
    else ids.delete(Number(id));
  }

  const clearFeedback = action.clear;
  useEffect(() => {
    setChanges({});
    setRevision(0);
    clearFeedback();
  }, [userId, clearFeedback]);

  function toggle(id: number) {
    const selected = ids.has(id);
    void action.run(async () => {
      await api('/favorites/' + id, { method: selected ? 'DELETE' : 'PUT' });
      setChanges((current) => ({ ...current, [id]: !selected }));
      setRevision((current) => current + 1);
      associated.reload();
    }, selected ? 'Cuarto eliminado de favoritos.' : 'Cuarto guardado en favoritos.');
  }

  return { ids, revision, toggle, feedback: action, clearFeedback };
}
