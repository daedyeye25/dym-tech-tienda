import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { COURIERS, PAYMENT_METHODS, STORE, type CourierId, type PaymentId } from '../config';
import { cart, useCart } from '../lib/cart';
import { usd } from '../lib/format';
import { logWhatsApp } from '../lib/stats';
import { buildWhatsAppLink, isValidPhone, orderTotal, type ConsultaLine, type Delivery, type OrderLine, type WhatsAppLink } from '../lib/whatsapp';

const ESTADOS = [
  'Amazonas', 'Anzoátegui', 'Apure', 'Aragua', 'Barinas', 'Bolívar', 'Carabobo', 'Cojedes', 'Delta Amacuro', 'Distrito Capital',
  'Falcón', 'Guárico', 'La Guaira', 'Lara', 'Mérida', 'Miranda', 'Monagas', 'Nueva Esparta', 'Portuguesa', 'Sucre', 'Táchira',
  'Trujillo', 'Yaracuy', 'Zulia',
];

const FORM_KEY = 'dym-datos-cliente-v1';

interface FormData {
  name: string;
  phone: string;
  idNumber: string;
  delivery: 'pickup' | 'shipping';
  courier: CourierId | '';
  state: string;
  agency: string;
  payment: PaymentId;
}

const EMPTY: FormData = { name: '', phone: '', idNumber: '', delivery: 'pickup', courier: '', state: '', agency: '', payment: 'transferencia' };

function loadForm(): FormData {
  try {
    const saved = JSON.parse(localStorage.getItem(FORM_KEY) || '{}') as Partial<FormData>;
    const merged = { ...EMPTY, ...saved };
    if (!COURIERS.some((c) => c.id === merged.courier)) merged.courier = '';
    return merged;
  } catch {
    return EMPTY;
  }
}

export default function Checkout() {
  const items = useCart();
  const [f, setF] = useState<FormData>(loadForm);
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const [sent, setSent] = useState<WhatsAppLink | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    cart.revalidate().catch(() => undefined);
  }, []);

  const set = <K extends keyof FormData>(k: K, v: FormData[K]) => {
    setF((s) => ({ ...s, [k]: v }));
    setErrors((e) => (e[k] ? { ...e, [k]: undefined } : e)); // el aviso se quita al corregir
  };
  const priceKind = PAYMENT_METHODS.find((p) => p.id === f.payment)?.price ?? 'offer';

  const buy = useMemo(() => items.filter((i) => !i.consulta), [items]);
  const consultas: ConsultaLine[] = useMemo(() => items.filter((i) => i.consulta).map(({ code, name, qty }) => ({ code, name, qty })), [items]);
  const onlyConsulta = buy.length === 0 && consultas.length > 0;
  const lines: OrderLine[] = useMemo(
    () =>
      buy.map((i) => ({
        code: i.code,
        name: i.name,
        qty: i.qty,
        unit: Number(priceKind === 'offer' ? i.price_offer ?? i.price_max : i.price_max ?? i.price_offer) || 0,
      })),
    [buy, priceKind],
  );
  const total = orderTotal(lines);
  // Total del carrito con cada tipo de precio, para mostrarlo junto a cada forma de pago.
  const totalFor = (kind: 'max' | 'offer') =>
    orderTotal(buy.map((i) => ({ code: i.code, name: i.name, qty: i.qty, unit: Number(kind === 'offer' ? i.price_offer ?? i.price_max : i.price_max ?? i.price_offer) || 0 })));

  function validate(): boolean {
    const e: typeof errors = {};
    if (f.name.trim().length < 3) e.name = 'Escribe tu nombre completo';
    if (!isValidPhone(f.phone)) e.phone = 'Escribe un teléfono válido, ej. 0414-1234567';
    if (f.delivery === 'shipping' && !onlyConsulta) {
      if (!/\d{6,}/.test(f.idNumber)) e.idNumber = 'La cédula es obligatoria para enviar por encomienda';
      if (!f.courier) e.courier = 'Elige MRW o ZOOM';
      if (!f.state) e.state = 'Elige el estado';
      if (f.agency.trim().length < 3) e.agency = 'Escribe el nombre o la dirección de la agencia';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function submit(ev: FormEvent) {
    ev.preventDefault();
    if (!validate()) {
      document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    const { idNumber, name, phone } = f;
    try {
      // Se recuerdan los datos del cliente para su próximo pedido (solo en su teléfono).
      localStorage.setItem(FORM_KEY, JSON.stringify({ name, phone, idNumber, delivery: f.delivery, courier: f.courier, state: f.state, agency: f.agency }));
    } catch {
      /* sin almacenamiento */
    }
    const delivery: Delivery =
      f.delivery === 'pickup' ? { type: 'pickup' } : { type: 'shipping', courier: f.courier as CourierId, state: f.state, agency: f.agency };
    const link = buildWhatsAppLink(STORE.whatsapp, { customer: { name, phone, idNumber }, lines, consultas, payment: f.payment, delivery });
    setSent(link);
    logWhatsApp('pedido');
    if (!link.tooLong) window.open(link.url, '_blank', 'noopener');
  }

  async function copy() {
    if (!sent) return;
    try {
      await navigator.clipboard.writeText(sent.message);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  if (sent) {
    return (
      <div className="contenedor seccion stack" style={{ maxWidth: 640 }}>
        <h1>Casi listo</h1>
        <p className="aviso">
          <b>Tu pedido se completa al enviar el mensaje por WhatsApp.</b> Si WhatsApp no se abrió, toca el botón de abajo y presiona “Enviar” en el chat.
        </p>
        {sent.shortened && <p className="aviso small">Tu pedido es largo, así que acortamos los nombres de los productos en el mensaje. Los códigos y el total están completos.</p>}
        {sent.tooLong ? (
          <>
            <p className="aviso aviso-error small">El pedido es demasiado largo para enviarlo automáticamente. Copia el mensaje, abre WhatsApp y pégalo en el chat.</p>
            <button className="btn btn-primario btn-bloque" onClick={copy}>{copied ? '✓ Mensaje copiado' : 'Copiar mensaje'}</button>
            <a className="btn btn-secundario btn-bloque" href={sent.url} target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a>
          </>
        ) : (
          <a className="btn btn-primario btn-bloque" href={sent.url} target="_blank" rel="noopener noreferrer">Enviar pedido por WhatsApp</a>
        )}
        <details>
          <summary className="small">Ver el mensaje</summary>
          <pre className="small" style={{ whiteSpace: 'pre-wrap', background: 'var(--superficie-2)', padding: 12, borderRadius: 8 }}>{sent.message}</pre>
        </details>
        <p className="small muted">El stock no se reserva hasta que confirmemos tu pedido por WhatsApp.</p>
        <div className="row">
          <button className="btn btn-secundario" onClick={() => { cart.clear(); setSent(null); }}>Ya lo envié, vaciar carrito</button>
          <Link to="/catalogo" className="btn btn-secundario">Seguir comprando</Link>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return <div className="contenedor seccion"><p className="aviso">Tu carrito está vacío. <Link to="/catalogo">Ver catálogo</Link></p></div>;
  }

  const err = (k: keyof FormData) => (errors[k] ? <span className="error-texto" id={`e-${k}`}>{errors[k]}</span> : null);
  const inv = (k: keyof FormData) => ({ 'aria-invalid': Boolean(errors[k]), 'aria-describedby': errors[k] ? `e-${k}` : undefined });

  return (
    <div className="contenedor">
      <form className="layout-carrito" onSubmit={submit} noValidate>
        <div className="stack">
          <h1>{onlyConsulta ? 'Consultar disponibilidad' : 'Finalizar pedido'}</h1>
          {onlyConsulta && <p className="muted" style={{ margin: 0 }}>Déjanos tus datos y te escribimos por WhatsApp cuando sepamos si lo conseguimos o cuándo llega.</p>}

          <fieldset className="stack paso">
            <legend><h2>1. Tus datos</h2></legend>
            <div className="campo">
              <label htmlFor="name">Nombre y apellido</label>
              <input id="name" className="input" autoComplete="name" maxLength={80} value={f.name} onChange={(e) => set('name', e.target.value)} {...inv('name')} />
              {err('name')}
            </div>
            <div className="campo">
              <label htmlFor="phone">Teléfono (WhatsApp)</label>
              <input id="phone" className="input" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="0414-1234567" value={f.phone} onChange={(e) => set('phone', e.target.value)} {...inv('phone')} />
              {err('phone')}
            </div>
            <div className="campo">
              <label htmlFor="idNumber">Cédula {f.delivery === 'shipping' && !onlyConsulta ? '(obligatoria para envíos)' : '(opcional)'}</label>
              <input id="idNumber" className="input" inputMode="numeric" maxLength={15} placeholder="V-12345678" value={f.idNumber} onChange={(e) => set('idNumber', e.target.value)} {...inv('idNumber')} />
              {err('idNumber')}
            </div>
          </fieldset>

          {!onlyConsulta && (<>
          <fieldset className="stack paso">
            <legend><h2>2. Entrega</h2></legend>
            <div className="opciones">
              <label className="opcion">
                <input type="radio" name="delivery" checked={f.delivery === 'pickup'} onChange={() => set('delivery', 'pickup')} />
                <span><b>Retiro en tienda</b><br /><span className="small muted">{STORE.address.startsWith('[') ? 'Yaritagua, Yaracuy' : STORE.address}</span>{!STORE.address.startsWith('[') && <><br /><a className="small" href={STORE.mapsUrl} target="_blank" rel="noopener noreferrer">📍 Ver en el mapa</a></>}</span>
              </label>
              <label className="opcion">
                <input type="radio" name="delivery" checked={f.delivery === 'shipping'} onChange={() => set('delivery', 'shipping')} />
                <span><b>Envío por encomienda (MRW o ZOOM)</b><br /><span className="small muted">A cualquier parte del país. El costo del envío se cotiza por WhatsApp</span></span>
              </label>
            </div>
            {f.delivery === 'shipping' && (
              <>
                <div className="campo">
                  <span className="label" id="courier-label">Empresa de encomienda</span>
                  <div className="row" role="radiogroup" aria-labelledby="courier-label">
                    {COURIERS.map((c) => (
                      <label key={c.id} className="opcion" style={{ flex: 1, alignItems: 'center' }}>
                        <input type="radio" name="courier" checked={f.courier === c.id} onChange={() => set('courier', c.id)} aria-invalid={Boolean(errors.courier)} />
                        <b>{c.label}</b>
                      </label>
                    ))}
                  </div>
                  {err('courier')}
                </div>
                <div className="campo">
                  <label htmlFor="state">Estado</label>
                  <select id="state" className="input" value={f.state} onChange={(e) => set('state', e.target.value)} {...inv('state')}>
                    <option value="">Elige…</option>
                    {ESTADOS.map((s) => <option key={s}>{s}</option>)}
                  </select>
                  {err('state')}
                </div>
                <div className="campo">
                  <label htmlFor="agency">Agencia donde retiras</label>
                  <input id="agency" className="input" maxLength={150} placeholder="Nombre o dirección de la agencia" value={f.agency} onChange={(e) => set('agency', e.target.value)} {...inv('agency')} />
                  {err('agency')}
                  {f.courier && (
                    <span className="small muted">
                      ¿No sabes cuál? <a href={COURIERS.find((c) => c.id === f.courier)!.finder} target="_blank" rel="noopener noreferrer">Busca tu agencia {f.courier}</a>
                    </span>
                  )}
                </div>
              </>
            )}
          </fieldset>

          <fieldset className="stack paso">
            <legend><h2>3. Forma de pago</h2></legend>
            <div className="opciones">
              {PAYMENT_METHODS.map((m) => (
                <label className="opcion" key={m.id}>
                  <input type="radio" name="payment" checked={f.payment === m.id} onChange={() => set('payment', m.id)} />
                  <span style={{ flex: 1 }}><b>{m.label}</b></span>
                  <b className="precio-valor" style={{ color: m.price === 'offer' ? 'var(--naranja-texto)' : undefined }}>{usd(totalFor(m.price))}</b>
                </label>
              ))}
            </div>
          </fieldset>
          </>)}
        </div>

        <aside className="resumen stack" aria-label="Resumen del pedido">
          <h2>Resumen</h2>
          {lines.map((l) => (
            <div key={l.code} className="precio small">
              <span>{l.qty} x {l.name}</span>
              <span className="precio-valor">{usd(l.qty * l.unit)}</span>
            </div>
          ))}
          {consultas.map((l) => (
            <div key={l.code} className="precio small">
              <span>{l.qty} x {l.name}</span>
              <span className="etiqueta-consulta">Consulta</span>
            </div>
          ))}
          {!onlyConsulta && <div className="total" aria-live="polite"><span>Total productos</span><span>{usd(total)}</span></div>}
          {!onlyConsulta && <p className="small muted" style={{ margin: 0 }}>
            Pago: {PAYMENT_METHODS.find((m) => m.id === f.payment)?.label}
            <br />
            Entrega: {f.delivery === 'shipping' ? `envío${f.courier ? ` por ${f.courier}` : ''} (costo por cotizar)` : 'retiro en tienda (Yaritagua)'}
          </p>}
          {consultas.length > 0 && !onlyConsulta && <p className="small" style={{ margin: 0 }}>Los productos en consulta están agotados: no suman al total y te diremos cuándo llegan.</p>}
          <button type="submit" className="btn btn-primario btn-bloque">{onlyConsulta ? 'Enviar consulta por WhatsApp' : 'Enviar pedido por WhatsApp'}</button>
        </aside>
      </form>
    </div>
  );
}
