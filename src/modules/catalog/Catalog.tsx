import { useState, type FormEvent } from 'react';
import { cents, type Listing, type Service } from '../../api/client';
import { Field, Skeleton } from '../../common/fields';
import { Alert, Empty, Icon, Pager } from '../../common/ui';
import { useData, usePage } from '../../hooks/requests';
import { RoomCards, RoomGridSkeleton, type RoomActions } from './RoomCards';

export function Catalog({ actions, search }: { actions: RoomActions; search: string }) {
  const filters = new URLSearchParams(search);
  const [advanced, setAdvanced] = useState(() => ['q', 'min_rent_cents', 'services[]'].some((field) => filters.has(field)));
  const [validation, setValidation] = useState('');
  const services = useData<Service[]>('/services');
  const rooms = usePage<Listing>('/listings?per_page=12' + (search ? '&' + filters.toString() : ''));
  const selectedServices = filters.getAll('services[]');
  const rent = (key: string) => filters.has(key) ? Number(filters.get(key)) / 100 : undefined;

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    const minimum = form.get('min');
    const maximum = form.get('max');
    if (minimum && maximum && cents(minimum) > cents(maximum)) {
      setAdvanced(true);
      setValidation('El presupuesto máximo debe ser mayor o igual al mínimo.');
      event.currentTarget.querySelector<HTMLInputElement>('[name="max"]')?.focus();
      return;
    }
    setValidation('');
    for (const field of ['q', 'city', 'district']) {
      const value = String(form.get(field) ?? '').trim();
      if (value) params.set(field, value);
    }
    if (minimum) params.set('min_rent_cents', String(cents(minimum)));
    if (maximum) params.set('max_rent_cents', String(cents(maximum)));
    for (const id of services.data ? form.getAll('service') : selectedServices) params.append('services[]', String(id));
    rooms.go(1);
    location.hash = '#/explorar' + (params.size ? '?' + params.toString() : '');
  }

  function clear() {
    setValidation('');
    rooms.go(1);
    location.hash = '#/explorar';
  }

  return <main>
    <section className="explore-intro"><div className="shell stack">
      <h1 className="public-title">Explorar cuartos</h1>
      <p>Busca por ubicación, presupuesto y servicios incluidos.</p>
      <form className="catalog-form" onSubmit={apply} key={search} aria-label="Buscar cuartos">
        <div className="catalog-fields">
          <Field label="Ciudad"><input name="city" defaultValue={filters.get('city') ?? ''} placeholder="Ej. Lima" maxLength={100} /></Field>
          <Field label="Distrito"><input name="district" defaultValue={filters.get('district') ?? ''} placeholder="Ej. San Miguel" maxLength={100} /></Field>
          <Field label="Presupuesto máximo (S/)"><input name="max" type="number" defaultValue={rent('max_rent_cents')} placeholder="Por mes" min={0} step={0.01}
            aria-invalid={Boolean(validation)} aria-describedby={validation ? 'mensaje-presupuesto' : undefined} onInput={() => setValidation('')} /></Field>
          <button type="button" className="btn" aria-expanded={advanced} aria-controls="filtros-adicionales" onClick={() => setAdvanced(!advanced)}><Icon name="tune" size={18} /> Filtros</button>
          <button className="btn primary"><Icon name="search" size={18} /> Buscar</button>
        </div>
        {validation && <p role="alert" id="mensaje-presupuesto" className="field-error">{validation}</p>}
        <div id="filtros-adicionales" hidden={!advanced} className="advanced">
          <div className="form-grid">
            <Field label="Palabra clave"><input name="q" defaultValue={filters.get('q') ?? ''} placeholder="Ej. amoblado" maxLength={100} /></Field>
            <Field label="Presupuesto mínimo (S/)"><input name="min" type="number" defaultValue={rent('min_rent_cents')} min={0} step={0.01} onInput={() => setValidation('')} /></Field>
          </div>
          <fieldset><legend>Servicios incluidos</legend>
            {services.loading && !services.data && <div role="status" aria-label="Cargando servicios"><Skeleton className="skeleton-line medium" /></div>}
            <Alert error={services.error} retry={services.reload} />
            <div className="check-list">{services.data?.map((service) => <label key={service.id}>
              <input type="checkbox" name="service" value={service.id} defaultChecked={selectedServices.includes(String(service.id))} />{service.name}
            </label>)}</div>
          </fieldset>
        </div>
      </form>
    </div></section>
    <section id="resultados" className="shell section catalog-results" aria-labelledby="results-heading">
      <div className="section-heading">
        <div><h2 id="results-heading">{search ? 'Resultados de búsqueda' : 'Cuartos disponibles'}</h2>
          {rooms.data && <p aria-live="polite">{rooms.data.meta.total} {rooms.data.meta.total === 1 ? 'cuarto disponible' : 'cuartos disponibles'}</p>}
        </div>
        {search && <button className="btn" type="button" onClick={clear}>Limpiar filtros</button>}
      </div>
      {rooms.loading && !rooms.data && <RoomGridSkeleton label="Buscando cuartos" />}
      <Alert error={rooms.error} retry={rooms.reload} />
      {rooms.data && (rooms.data.data.length
        ? <RoomCards listings={rooms.data.data} actions={actions} />
        : <Empty><h3>{search ? 'No encontramos cuartos con estos filtros' : 'Aún no hay cuartos publicados'}</h3>{search && <button className="text-btn" onClick={clear}>Ver todos los cuartos</button>}</Empty>)}
      <Pager meta={rooms.data?.meta} go={(page) => { rooms.go(page); document.querySelector('#resultados')?.scrollIntoView(); }} />
    </section>
  </main>;
}
