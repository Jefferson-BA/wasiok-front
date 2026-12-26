import { useState } from 'react';
import { api, date, soles, type Data, type Plan, type Purchase, type Terms } from '../../api/client';
import { Alert, Empty, Icon, Loading, Modal, Pager, Panel, Status } from '../../common/ui';
import { useAction, useData, usePage } from '../../hooks/requests';

function TermsList({ terms }: { terms: Terms }) {
  return <ul className="terms">
    {terms.publication_limit ? <li>Hasta {terms.publication_limit} anuncios activos</li> : null}
    {terms.extra_slots > 0 && <li>{terms.extra_slots} cupo adicional por unidad</li>}
    {terms.featured_slots > 0 && <li>{terms.featured_slots} anuncio destacado</li>}
    {terms.includes_verified_badge && <li>Sello de cuenta verificada sujeto a aprobación de documentos</li>}
  </ul>;
}

function Duration({ terms }: { terms: Terms }) {
  return <>{terms.duration_days ? terms.duration_days + ' días desde la confirmación' : terms.code === 'free' ? 'Sin fecha de vencimiento del plan' : 'Sin plazo de vencimiento indicado'}</>;
}

export function PlanCards({ plans, choose }: { plans: Plan[]; choose: (plan: Plan) => void }) {
  return <div className="plans-grid">{plans.map((plan) => <article className={'panel stack plan-card ' + (plan.code === 'super_premium' ? 'plan-premium' : '')} key={plan.code}>
    <h3>{plan.name}</h3><p className="price">{soles(plan.price_cents)}</p>
    <p className="muted"><Duration terms={plan} /></p>
    <TermsList terms={plan} />
    {plan.price_cents > 0 && <button className="btn" onClick={() => choose(plan)}>Elegir {plan.name}<Icon name="arrow" size={16} /></button>}
  </article>)}</div>;
}

export function PublicPlans({ choose }: { choose: (plan: Plan) => void }) {
  const plans = useData<Plan[]>('/plans');
  return <main className="shell section stack">
    <a className="text-btn" href="#/"><Icon name="back" size={18} /> Volver al catálogo</a>
    <h1>Planes para propietarios</h1>
    {plans.loading && <Loading>Consultando planes…</Loading>}
    <Alert error={plans.error} retry={plans.reload} />
    {plans.data && (plans.data.length ? <PlanCards plans={plans.data} choose={choose} /> : <Empty>No hay planes disponibles.</Empty>)}
  </main>;
}

function PurchaseSummary({ purchase }: { purchase: Purchase }) {
  const payment = purchase.payments?.at(-1);
  return <div className="stack purchase-summary">
    <h3>{purchase.contracted_terms.name}</h3>
    <dl className="facts">
      <div><dt>Total en soles</dt><dd>{soles(purchase.amount_cents)}</dd></div>
      <div><dt>Vigencia contratada</dt><dd><Duration terms={purchase.contracted_terms} /></dd></div>
      <div><dt>Estado de la compra</dt><dd><Status value={purchase.status} /></dd></div>
      <div><dt>Estado del pago</dt><dd>{payment ? <Status value={payment.status} /> : purchase.confirmed_at ? <Status value="confirmed" /> : 'Por confirmar'}</dd></div>
      {purchase.confirmed_at && <div><dt>Confirmación</dt><dd>{date(purchase.confirmed_at)}</dd></div>}
    </dl>
    <p className="muted">Beneficios contratados</p><TermsList terms={purchase.contracted_terms} />
  </div>;
}

const testPayments = import.meta.env.VITE_WASIOK_TEST_PAYMENTS === 'true';

export function CheckoutForm({ plan, reference, returnTo, updated }: { plan?: Plan; reference?: string; returnTo: () => void; updated: () => void }) {
  const [purchase, setPurchase] = useState<Purchase>();
  const [quantity, setQuantity] = useState(1);
  const action = useAction();
  const previous = useData<Purchase>(reference ? '/owner/purchases/' + reference : null);
  const current = purchase ?? previous.data;

  function start() {
    if (!plan) return;
    void action.run(async () => {
      const intent = 'wasiok:checkout:' + plan.code + ':' + quantity;
      const key = sessionStorage.getItem(intent) ?? crypto.randomUUID();
      sessionStorage.setItem(intent, key);
      const { data } = await api<Data<Purchase>>('/owner/checkout', { method: 'POST', body: {
        plan_code: plan.code, quantity, idempotency_key: key,
      } });
      sessionStorage.removeItem(intent);
      setPurchase(data);
      updated();
    }, 'Compra registrada. Revisa las condiciones y el estado del pago.');
  }

  function confirm() {
    if (!current || current.status !== 'pending') return;
    void action.run(async () => {
      const { data } = await api<Data<Purchase>>('/owner/purchases/' + current.reference + '/confirm-test', { method: 'POST' });
      setPurchase(data);
      updated();
    }, 'Pago de prueba confirmado.');
  }

  return <div className="stack">
    {previous.loading && <Loading>Consultando compra…</Loading>}
    <Alert error={previous.error} retry={previous.reload} />
    <Alert error={action.error} success={action.success} />
    {current ? <>
      <PurchaseSummary purchase={current} />
      {current.status === 'pending' && (testPayments
        ? <button className="btn primary" disabled={action.busy} onClick={confirm}>{action.busy ? 'Confirmando…' : 'Confirmar pago de prueba'}</button>
        : <p className="notice caution">El pago está pendiente. Los cobros en línea aún no están disponibles.</p>)}
    </> : plan && <>
      <h3>{plan.name}</h3>
      <p>Precio por unidad <strong>{soles(plan.price_cents)}</strong></p>
      <p><Duration terms={plan} /></p>
      {plan.extra_slots > 0 && <label>Cantidad<input type="number" min={1} max={10} value={quantity || ''} onChange={(event) => setQuantity(Number(event.target.value))} disabled={action.busy} /></label>}
      <button className="btn primary" disabled={action.busy || !Number.isInteger(quantity) || quantity < 1 || quantity > 10} onClick={start}>{action.busy ? 'Registrando…' : 'Revisar compra'}</button>
    </>}
    <button className="text-btn" disabled={action.busy} onClick={returnTo}><Icon name="back" size={17} />{plan ? 'Volver a las opciones' : 'Volver al historial'}</button>
  </div>;
}

export function PlansAndPurchases({ plans, updated }: { plans: ReturnType<typeof useData<Plan[]>>; updated: () => void }) {
  const purchases = usePage<Purchase>('/owner/purchases');
  const [choice, setChoice] = useState<{ plan: Plan } | { reference: string } | null>(null);
  return <div className="stack">
    <section className="stack"><h2>Planes disponibles</h2>
      {plans.loading && <Loading>Consultando planes…</Loading>}
      <Alert error={plans.error} retry={plans.reload} />
      {plans.data && (plans.data.length > 0 ? <PlanCards plans={plans.data} choose={(plan) => setChoice({ plan })} /> : <Empty>No hay planes disponibles.</Empty>)}
    </section>
    <Panel title="Historial de compras">
      {purchases.loading && <Loading>Consultando compras…</Loading>}
      <Alert error={purchases.error} retry={purchases.reload} />
      {purchases.data && (purchases.data.data.length > 0 ? <div className="list">
        {purchases.data.data.map((purchase) => <div className="list-item" key={purchase.reference}>
          <div><strong>{purchase.contracted_terms.name}</strong><p>{soles(purchase.amount_cents)} · <Duration terms={purchase.contracted_terms} /></p></div>
          <div className="row"><Status value={purchase.status} /><button className="btn small" onClick={() => setChoice({ reference: purchase.reference })}>Ver compra</button></div>
        </div>)}
      </div> : <Empty>Aún no tienes compras.</Empty>)}
      <Pager meta={purchases.data?.meta} go={purchases.go} />
    </Panel>
    {choice && <Modal title="Detalle de compra" close={() => setChoice(null)}>
      <CheckoutForm {...choice} returnTo={() => setChoice(null)} updated={() => { purchases.reload(); updated(); }} />
    </Modal>}
  </div>;
}
