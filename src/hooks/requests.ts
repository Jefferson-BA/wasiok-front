import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type Data, type Page } from '../api/client';

export function useResource<T>(load: (signal: AbortSignal) => Promise<T>, key: string | null) {
  const loader = useRef(load);
  loader.current = load;
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<{ key: string | null; data?: T; error?: unknown; loading: boolean }>({ key: null, loading: false });
  useEffect(() => {
    if (key === null) return;
    const controller = new AbortController();
    setState((current) => current.key === key ? { key, data: current.data, loading: true } : { key, loading: true });
    loader.current(controller.signal).then(
      (data) => { if (!controller.signal.aborted) setState({ key, data, loading: false }); },
      (error) => { if (!controller.signal.aborted) setState({ key, error, loading: false }); },
    );
    return () => controller.abort();
  }, [key, version]);
  const reload = useCallback(() => setVersion((current) => current + 1), []);
  return { ...(state.key === key ? state : { data: undefined, error: undefined, loading: key !== null }), reload };
}

export function useData<T>(path: string | null) {
  return useResource((signal) => api<Data<T>>(path!, { signal }).then((result) => result.data), path);
}

export function usePage<T>(path: string) {
  const [page, setPage] = useState(1);
  const [pagePath, setPagePath] = useState(path);
  const current = pagePath === path ? page : 1;
  const url = path + (path.includes('?') ? '&' : '?') + 'page=' + current;
  const resource = useResource((signal) => api<Page<T>>(url, { signal }), url);
  useEffect(() => {
    if (resource.data && current > resource.data.meta.last_page) setPage(resource.data.meta.last_page);
  }, [resource.data, current]);
  return { ...resource, page: current, go: (next: number) => { setPagePath(path); setPage(next); } };
}

export function useAction() {
  const lock = useRef(false);
  const [state, setState] = useState<{ busy: boolean; error?: unknown; success?: string }>({ busy: false });
  const clear = useCallback(() => { if (!lock.current) setState({ busy: false }); }, []);
  async function run(action: () => Promise<unknown>, success?: string) {
    if (lock.current) return;
    lock.current = true;
    setState({ busy: true });
    try {
      await action();
      setState({ busy: false, success });
    } catch (error) {
      setState({ busy: false, error });
    } finally {
      lock.current = false;
    }
  }
  return { ...state, run, clear };
}
