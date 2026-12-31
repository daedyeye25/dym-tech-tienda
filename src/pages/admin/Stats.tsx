import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { countBy, fetchLog, topTerms, type LogRow } from '../../lib/stats';

const WA_LABEL: Record<string, string> = {
  pedido: 'Pedidos enviados',
  contacto: 'Botón Contáctanos',
  compartir: 'Compartir producto',
  categoria: 'Compartir categoría',
  banner: 'Banner',
  zinli: 'Recargas Zinli (simulador)',
};

const DEVICE_LABEL: Record<string, string> = { telefono: 'Teléfono', pc: 'Computador', tablet: 'Tablet' };

type Range = 'hoy' | '7' | '30' | 'todo' | 'fechas';

const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const toInput = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromInput = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const when = (iso: string) =>
  new Date(iso).toLocaleString('es-VE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });

/** Rango en fechas locales: [desde, hasta) en ISO. */
function bounds(range: Range, desde: string, hasta: string): [string | null, string | null] {
  const today = dayStart(new Date());
  if (range === 'todo') return [null, null];
  if (range === 'hoy') return [today.toISOString(), null];
  if (range === '7' || range === '30') return [new Date(today.getTime() - (Number(range) - 1) * 864e5).toISOString(), null];
  const end = hasta ? new Date(fromInput(hasta).getTime() + 864e5).toISOString() : null;
  return [desde ? fromInput(desde).toISOString() : null, end];
}

/** Qué buscan los clientes y qué productos agotados piden. */
export default function Stats() {
  const [range, setRange] = useState<Range>('7');
  const [desde, setDesde] = useState(toInput(new Date(Date.now() - 6 * 864e5)));
  const [hasta, setHasta] = useState(toInput(new Date()));
  const [rows, setRows] = useState<LogRow[] | null>(null);
  const [error, setError] = useState('');
  const [verTodas, setVerTodas] = useState(false);

  useEffect(() => {
    let alive = true;
    setRows(null);
    setError('');
    const [a, b] = bounds(range, desde, hasta);
    fetchLog(a, b)
      .then((r) => alive && setRows(r))
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [range, desde, hasta]);

  const searches = useMemo(() => (rows ?? []).filter((r) => r.kind === 'busqueda'), [rows]);
  const top = useMemo(() => topTerms(rows ?? [], 'busqueda'), [rows]);
  const sinResultado = useMemo(() => top.filter((t) => t.results === 0), [top]);
  const consultas = useMemo(() => topTerms(rows ?? [], 'consulta'), [rows]);
  const consultasTotal = useMemo(() => (rows ?? []).filter((r) => r.kind === 'consulta').length, [rows]);

  const visitRows = useMemo(() => (rows ?? []).filter((r) => r.kind === 'visita'), [rows]);
  const visitas = visitRows.length;
  const visitantes = useMemo(() => {
    const conId = visitRows.filter((r) => r.visitor);
    const porPersona = countBy(conId, (r) => r.visitor!);
    return { distintas: porPersona.length, volvieron: porPersona.filter(([, n]) => n > 1).length, medidas: conId.length };
  }, [visitRows]);
  const equipos = useMemo(() => countBy(visitRows.filter((r) => r.device), (r) => r.device!), [visitRows]);
  const conEquipo = equipos.reduce((a, [, n]) => a + n, 0);
  const estados = useMemo(() => countBy(visitRows.filter((r) => r.country === 'Venezuela'), (r) => r.region || 'Estado desconocido'), [visitRows]);
  const paises = useMemo(() => countBy(visitRows.filter((r) => r.country), (r) => r.country!), [visitRows]);
  const pct = (n: number, total: number) => (total ? `${Math.round((n * 100) / total)} %` : '');
  const vistas = useMemo(() => topTerms(rows ?? [], 'vista'), [rows]);
  const vistasTotal = useMemo(() => (rows ?? []).filter((r) => r.kind === 'vista').length, [rows]);
  const wa = useMemo(() => (rows ?? []).filter((r) => r.kind === 'whatsapp'), [rows]);
  const waBy = useMemo(() => countBy(wa, (r) => r.term), [wa]);
  const pedidos = waBy.find(([k]) => k === 'pedido')?.[1] ?? 0;

  const RANGES: [Range, string][] = [['hoy', 'Hoy'], ['7', '7 días'], ['30', '30 días'], ['todo', 'Todo'], ['fechas', 'Elegir fechas']];

  return (
    <section className="stack">
      <h1>Estadísticas</h1>
      <p className="muted">Visitas y visitantes, productos más vistos, clics a WhatsApp, lo que buscan los clientes y los agotados por los que preguntan. Tus propias visitas desde este equipo no cuentan.</p>

      <div className="row" style={{ gap: 8 }} role="group" aria-label="Periodo">
        {RANGES.map(([k, label]) => (
          <button key={k} type="button" className={`pastilla${range === k ? ' activa' : ''}`} aria-pressed={range === k} onClick={() => setRange(k)}>{label}</button>
        ))}
      </div>
      {range === 'fechas' && (
        <div className="row" style={{ gap: 12 }}>
          <label className="small">Desde <input className="input" type="date" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} /></label>
          <label className="small">Hasta <input className="input" type="date" value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} /></label>
        </div>
      )}

      {error && <p className="aviso aviso-error">{error}</p>}
      {!rows && !error && <p className="cargando">Cargando…</p>}
      {rows && (
        <>
          <div className="kpis">
            <div className="kpi"><b>{visitas}</b>visitas</div>
            <div className="kpi"><b>{vistasTotal}</b>productos vistos</div>
            <div className="kpi"><b>{wa.length}</b>clics a WhatsApp</div>
            <div className="kpi"><b>{pedidos}</b>pedidos enviados</div>
          </div>
          <p className="small muted">Una visita es una persona que abre la tienda (se cuenta una vez hasta que cierra el navegador). Los conteos empezaron el 9 de diciembre de 2026.</p>

          <h2 style={{ marginTop: 20 }}>Visitantes</h2>
          {visitantes.medidas === 0 ? <p className="small muted">Todavía no hay datos de visitantes en este periodo. Se empezaron a guardar el 9 de diciembre de 2026 en la noche.</p> : (
            <>
              <div className="kpis">
                <div className="kpi"><b>{visitantes.distintas}</b>personas distintas</div>
                <div className="kpi"><b>{visitantes.volvieron}</b>volvieron más de una vez</div>
              </div>
              <p className="small muted">Cada navegador cuenta como una persona: si alguien entra desde su teléfono y desde su computador, cuenta como dos. Si borra los datos del navegador, cuenta como nueva.</p>

              <div className="tabla-wrap">
                <table className="tabla">
                  <thead><tr><th>Equipo</th><th>Visitas</th><th></th></tr></thead>
                  <tbody>{equipos.map(([k, n]) => <tr key={k}><td>{DEVICE_LABEL[k] ?? k}</td><td>{n}</td><td>{pct(n, conEquipo)}</td></tr>)}</tbody>
                </table>
              </div>

              <h3 style={{ marginTop: 16 }}>Estados de Venezuela</h3>
              {estados.length === 0 ? <p className="small muted">No hay visitas desde Venezuela en este periodo.</p> : (
                <div className="tabla-wrap">
                  <table className="tabla">
                    <thead><tr><th>Estado</th><th>Visitas</th></tr></thead>
                    <tbody>{estados.map(([k, n]) => <tr key={k}><td>{k}</td><td>{n}</td></tr>)}</tbody>
                  </table>
                </div>
              )}
              <p className="small muted">El estado es aproximado: sale de la conexión a internet, y muchas conexiones de CANTV o Movilnet aparecen como Caracas aunque la persona esté en otro estado.</p>

              {paises.length > 1 && (
                <>
                  <h3 style={{ marginTop: 16 }}>Países</h3>
                  <div className="tabla-wrap">
                    <table className="tabla">
                      <thead><tr><th>País</th><th>Visitas</th></tr></thead>
                      <tbody>{paises.map(([k, n]) => <tr key={k}><td>{k}</td><td>{n}</td></tr>)}</tbody>
                    </table>
                  </div>
                </>
              )}
            </>
          )}

          <h2 style={{ marginTop: 20 }}>Clics a WhatsApp</h2>
          {waBy.length === 0 ? <p className="small muted">Nadie ha tocado WhatsApp en este periodo.</p> : (
            <div className="tabla-wrap">
              <table className="tabla">
                <thead><tr><th>Desde dónde</th><th>Clics</th></tr></thead>
                <tbody>{waBy.map(([k, n]) => <tr key={k}><td>{WA_LABEL[k] ?? k}</td><td>{n}</td></tr>)}</tbody>
              </table>
            </div>
          )}

          <h2 style={{ marginTop: 20 }}>Productos más vistos</h2>
          {vistas.length === 0 ? <p className="small muted">Todavía no hay productos vistos en este periodo.</p> : (
            <div className="tabla-wrap">
              <table className="tabla">
                <thead><tr><th>Producto</th><th>Veces</th><th>Última vez</th></tr></thead>
                <tbody>
                  {vistas.slice(0, 30).map((c) => (
                    <tr key={c.code ?? c.term}>
                      <td>{c.code ? <Link to={`/admin/productos/${encodeURIComponent(c.code)}`}>{c.code}</Link> : null} {c.term.toUpperCase()}</td>
                      <td>{c.count}</td>
                      <td>{when(c.last)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <h2 style={{ marginTop: 20 }}>Búsquedas y agotados</h2>
          <div className="kpis">
            <div className="kpi"><b>{searches.length}</b>búsquedas</div>
            <div className="kpi"><b>{top.length}</b>textos distintos</div>
            <div className="kpi"><b>{sinResultado.length}</b>sin resultados</div>
            <div className="kpi"><b>{consultasTotal}</b>consultas de agotados</div>
          </div>

          <h2 style={{ marginTop: 20 }}>Productos agotados que piden</h2>
          {consultas.length === 0 ? <p className="small muted">Nadie ha consultado productos agotados en este periodo.</p> : (
            <div className="tabla-wrap">
              <table className="tabla">
                <thead><tr><th>Producto</th><th>Veces</th><th>Última vez</th></tr></thead>
                <tbody>
                  {consultas.map((c) => (
                    <tr key={c.code ?? c.term}>
                      <td>{c.code ? <Link to={`/admin/productos/${encodeURIComponent(c.code)}`}>{c.code}</Link> : null} {c.term.toUpperCase()}</td>
                      <td>{c.count}</td>
                      <td>{when(c.last)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <h2 style={{ marginTop: 20 }}>Lo más buscado</h2>
          {top.length === 0 ? <p className="small muted">No hay búsquedas en este periodo.</p> : (
            <div className="tabla-wrap">
              <table className="tabla">
                <thead><tr><th>Búsqueda</th><th>Veces</th><th>Resultados</th><th>Última vez</th></tr></thead>
                <tbody>
                  {(verTodas ? top : top.slice(0, 50)).map((t) => (
                    <tr key={t.term}>
                      <td>{t.term}</td>
                      <td>{t.count}</td>
                      <td style={{ color: t.results === 0 ? 'var(--error)' : undefined }}>{t.results === 0 ? 'Ninguno: no lo tenemos' : t.results ?? '—'}</td>
                      <td>{when(t.last)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!verTodas && top.length > 50 && <div><button type="button" className="btn btn-secundario btn-chico" onClick={() => setVerTodas(true)}>Ver las {top.length}</button></div>}

          <h2 style={{ marginTop: 20 }}>Últimas búsquedas</h2>
          {searches.length === 0 ? <p className="small muted">No hay búsquedas en este periodo.</p> : (
            <div className="tabla-wrap">
              <table className="tabla">
                <thead><tr><th>Fecha</th><th>Búsqueda</th><th>Resultados</th></tr></thead>
                <tbody>
                  {searches.slice(0, 100).map((r) => (
                    <tr key={r.id}><td>{when(r.created_at)}</td><td>{r.term}</td><td style={{ color: r.results === 0 ? 'var(--error)' : undefined }}>{r.results ?? '—'}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
