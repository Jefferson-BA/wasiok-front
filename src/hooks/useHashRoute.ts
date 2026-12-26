import { useEffect, useState } from 'react';

function readLocation() {
  const hash = location.hash.slice(1);
  const separator = hash.indexOf('?');
  const path = separator < 0 ? hash : hash.slice(0, separator);
  const search = separator < 0 ? '' : hash.slice(separator + 1);
  const [page = '', section = ''] = path.split('/').filter(Boolean);
  return { page, section, search };
}

export function useHashRoute() {
  const [route, setRoute] = useState(readLocation);
  useEffect(() => {
    const update = () => setRoute(readLocation());
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  return route;
}
