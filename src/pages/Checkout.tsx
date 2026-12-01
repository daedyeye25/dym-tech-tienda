import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { PAYMENT_METHODS, STORE, type PaymentId } from '../config';
import { cart, useCart } from '../lib/cart';
import { usd } from '../lib/format';
import { buildWhatsAppLink, isValidPhone, orderTotal, type Delivery, type OrderLine, type WhatsAppLink } from '../lib/whatsapp';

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
  state: string;
  city: string;
  address: string;
  reference: string;
  payment: PaymentId;
}

const EMPTY: FormData = { name: '', phone: '', idNumber: '', delivery: 'pickup', state: '', city: '', address: '', reference: '', payment: 'transferencia' };

function loadForm(): FormData {
  try {
    return { ...EMPTY, ...(JSON.parse(localStorage.getItem(FORM_KEY) || '{}') as Partial<FormData>) };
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

  const set = <K extends keyof FormData>(k: K, v: FormData[K]) => setF((s) => ({ ...s, [k]: v }));
  const priceKind = PAYMENT_METHODS.find((p) => p.id === f.payment)?.price ?? 'offer';

  const lines: OrderLine[] = useMemo(
    () =>
      items.map((i) => ({
        code: i.code,
        name: i.name,
        qty: i.qty,
        unit: Number(priceKind === 'offer' ? i.price_offer ?? i.price_max : i.price_max ?? i.price_offer) || 0,
      })),
    [items, priceKind],
  );
  const total = orderTotal(lines);
  // Total del carrito con cada tipo de precio, para mostrarlo junto a cada forma de pago.
  const totalFor = (kind: 'max' | 'offer') =>
    orderTotal(items.map((i) => ({ code: i.code, name: i.name, qty: i.qty, unit: Number(kind === 'offer' ? i.price_offer ?? i.price_max : i.price_max ?? i.price_offer) || 0 })));

  function validate(): boolean {
    const e: typeof errors = {};
    if (f.name.trim().length < 3) e.name = 'Escribe tu nombre completo';
    if (!isValidPhone(f.phone)) e.phone = 'Escribe un teléfono válido, ej. 0414-1234567';
    if (f.delivery === 'shipping') {
      if (!f.state) e.state = 'Elige el estado';
      if (f.city.trim().length < 2) e.city = 'Escribe la ciudad o municipio';
      if (f.address.trim().length < 8) e.address = 'Escribe la dirección completa';
      if (f.reference.trim().length < 3) e.reference = 'Escribe un punto de referencia';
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
    const { idNumber, name, phone, delivery: _d, state: _s, city: _c, address: _a, reference: _r, payment: _p } = f;
    try {
      localStorage.setItem(FORM_KEY, JSON.stringify({ name, phone, idNumber, delivery: f.delivery, state: f.state, city: f.city, address: f.address, reference: f.reference }));
    } catch {
      /* sin almacenamiento */
    }
    const delivery: Delivery =
      f.delivery === 'pickup' ? { type: 'pickup' } : { type: 'shipping', state: f.state, city: f.city, address: f.address, reference: f.reference };
    const link = buildWhatsAppLink(STORE.whatsapp, { customer: { name, phone, idNumber }, lines, payment: f.payment, delivery });
    setSent(link);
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
          <pre className="small" style={{ whiteSpace: 'pre-wrap', background: 'var(--azul-2)', padding: 12, borderRadius: 8 }}>{sent.message}</pre>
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
          <h1>Finalizar pedido</h1>

          <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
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
              <label htmlFor="idNumber">Cédula (opcional)</label>
              <input id="idNumber" className="input" inputMode="numeric" maxLength={15} placeholder="V-12345678" value={f.idNumber} onChange={(e) => set('idNumber', e.target.value)} />
            </div>
          </fieldset>

          <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend><h2>2. Entrega</h2></legend>
            <div className="opciones">
              <label className="opcion">
                <input type="radio" name="delivery" checked={f.delivery === 'pickup'} onChange={() => set('delivery', 'pickup')} />
                <span><b>Retiro en tienda</b><br /><span className="small muted">Yaritagua{STORE.address.startsWith('[') ? '' : ` · ${STORE.address}`}</span></span>
              </label>
              <label className="opcion">
                <input type="radio" name="delivery" checked={f.delivery === 'shipping'} onChange={() => set('delivery', 'shipping')} />
                <span><b>Envío a cualquier parte del país</b><br /><span className="small muted">El costo del envío se cotiza por WhatsApp</span></span>
              </label>
            </div>
            {f.delivery === 'shipping' && (
              <>
                <div className="campo">
                  <label htmlFor="state">Estado</label>
                  <select id="state" className="input" value={f.state} onChange={(e) => set('state', e.target.value)} {...inv('state')}>
                    <option value="">Elige…</option>
                    {ESTADOS.map((s) => <option key={s}>{s}</option>)}
                  </select>
                  {err('state')}
                </div>
                <div className="campo">
                  <label htmlFor="city">Ciudad o municipio</label>
                  <input id="city" className="input" autoComplete="address-level2" maxLength={60} value={f.city} onChange={(e) => set('city', e.target.value)} {...inv('city')} />
                  {err('city')}
                </div>
                <div className="campo">
                  <label htmlFor="address">Dirección completa</label>
                  <textarea id="address" className="input" rows={2} autoComplete="street-address" maxLength={200} value={f.address} onChange={(e) => set('address', e.target.value)} {...inv('address')} />
                  {err('address')}
                </div>
                <div className="campo">
                  <label htmlFor="reference">Punto de referencia</label>
                  <input id="reference" className="input" maxLength={120} value={f.reference} onChange={(e) => set('reference', e.target.value)} {...inv('reference')} />
                  {err('reference')}
                </div>
              </>
            )}
          </fieldset>

          <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend><h2>3. Forma de pago</h2></legend>
            <div className="opciones">
              {PAYMENT_METHODS.map((m) => (
                <label className="opcion" key={m.id}>
                  <input type="radio" name="payment" checked={f.payment === m.id} onChange={() => set('payment', m.id)} />
                  <span style={{ flex: 1 }}><b>{m.label}</b><br /><span className="small muted">{m.price === 'offer' ? 'Precio efectivo / USDT' : 'Precio transferencia bancaria'}</span></span>
                  <b className="precio-valor" style={{ color: m.price === 'offer' ? 'var(--naranja-2)' : undefined }}>{usd(totalFor(m.price))}</b>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <aside className="resumen stack" aria-label="Resumen del pedido">
          <h2>Resumen</h2>
          {lines.map((l) => (
            <div key={l.code} className="precio small">
              <span>{l.qty} x {l.name}</span>
              <span className="precio-valor">{usd(l.qty * l.unit)}</span>
            </div>
          ))}
          <div className="total" aria-live="polite"><span>Total productos</span><span>{usd(total)}</span></div>
          <p className="small muted" style={{ margin: 0 }}>
            Pago: {PAYMENT_METHODS.find((m) => m.id === f.payment)?.label}
            <br />
            Entrega: {f.delivery === 'shipping' ? 'envío (costo por cotizar)' : 'retiro en tienda (Yaritagua)'}
          </p>
          <button type="submit" className="btn btn-primario btn-bloque">Enviar pedido por WhatsApp</button>
        </aside>
      </form>
    </div>
  );
}
