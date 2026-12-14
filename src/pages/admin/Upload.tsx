import { useRef, useState, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import { applyInventory, fetchForPreview, type ApplyResult } from '../../lib/admin';
import { buildPreview, parseInventoryFile, PROBLEM_LABEL, type ParseResult, type Preview } from '../../lib/excel';

type State =
  | { step: 'idle' }
  | { step: 'reading'; file: File }
  | { step: 'preview'; file: File; parsed: ParseResult; preview: Preview }
  | { step: 'applying'; file: File; parsed: ParseResult; preview: Preview }
  | { step: 'done'; result: ApplyResult; fileName: string };

export default function Upload() {
  const [state, setState] = useState<State>({ step: 'idle' });
  const [error, setError] = useState('');
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function handle(file: File) {
    setError('');
    if (!/\.(xlsx?|xls)$/i.test(file.name)) {
      setError('El archivo debe ser .xls o .xlsx');
      return;
    }
    setState({ step: 'reading', file });
    try {
      // Se lee en el navegador. Las columnas no permitidas se descartan aquí; el Costo Unitario
      // solo va a la tabla privada de costos (solo admin).
      const [parsed, existing] = await Promise.all([parseInventoryFile(file), fetchForPreview()]);
      if (!parsed.rows.length) throw new Error('El archivo no tiene productos con código.');
      setState({ step: 'preview', file, parsed, preview: buildPreview(parsed.rows, existing) });
    } catch (e) {
      setError((e as Error).message);
      setState({ step: 'idle' });
    }
  }

  async function confirm() {
    if (state.step !== 'preview') return;
    setState({ ...state, step: 'applying' });
    try {
      const result = await applyInventory(state.parsed.rows, state.file.name, state.parsed.problems.length, state.parsed.costs);
      setState({ step: 'done', result, fileName: state.file.name });
    } catch (e) {
      setError(`No se aplicó la carga: ${(e as Error).message}`);
      setState({ ...state, step: 'preview' });
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDrag(false);
    const f = e.dataTransfer.files?.[0];
    if (f) handle(f);
  }

  return (
    <section className="stack">
      <h1>Cargar Excel de inventario</h1>
      {error && <p className="aviso aviso-error" role="alert">{error}</p>}

      {(state.step === 'idle' || state.step === 'reading') && (
        <div
          className="zona-carga"
          data-arrastrando={drag}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={onDrop}
          onClick={() => input.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}
        >
          <p style={{ margin: 0 }}><b>{state.step === 'reading' ? `Leyendo ${state.file.name}…` : 'Arrastra aquí el Excel del día'}</b></p>
          <p className="small muted" style={{ margin: '6px 0 0' }}>o toca para elegirlo (.xls o .xlsx). Nada se guarda hasta que confirmes.</p>
          <input ref={input} type="file" accept=".xls,.xlsx" hidden onChange={(e) => e.target.files?.[0] && handle(e.target.files[0])} />
        </div>
      )}

      {(state.step === 'preview' || state.step === 'applying') && (
        <PreviewView state={state} onConfirm={confirm} onCancel={() => setState({ step: 'idle' })} />
      )}

      {state.step === 'done' && (
        <div className="stack">
          <p className="aviso aviso-ok" role="status"><b>Carga aplicada:</b> {state.fileName}</p>
          <div className="kpis">
            <div className="kpi"><b>{state.result.created}</b>creados</div>
            <div className="kpi"><b>{state.result.updated}</b>actualizados</div>
            <div className="kpi"><b>{state.result.zeroed}</b>quedaron sin stock</div>
            <div className="kpi"><b>{state.result.total}</b>en el archivo</div>
          </div>
          {!!state.result.renamed && (
            <p className="aviso">
              <b>{state.result.renamed === 1 ? '1 producto cambió' : `${state.result.renamed} productos cambiaron`} de nombre</b> y {state.result.renamed === 1 ? 'quedó pausado' : 'quedaron pausados'} en la tienda hasta que confirmes sus fotos.{' '}
              <Link to="/admin/productos?filtro=nombre-cambiado">Revisarlos</Link>
            </p>
          )}
          <div className="row">
            <Link className="btn btn-primario" to="/admin/productos?filtro=sin-imagen">Ver productos sin imagen</Link>
            <button className="btn btn-secundario" onClick={() => setState({ step: 'idle' })}>Cargar otro archivo</button>
          </div>
        </div>
      )}
    </section>
  );
}

function PreviewView({ state, onConfirm, onCancel }: {
  state: Extract<State, { step: 'preview' | 'applying' }>;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { parsed, preview, file } = state;
  const busy = state.step === 'applying';
  return (
    <div className="stack">
      <p className="aviso">Vista previa de <b>{file.name}</b>: {parsed.rows.length} productos, {parsed.categories.length} categorías{parsed.ignoredTotalsRow ? ', fila de totales ignorada' : ''}. Revisa y confirma.</p>
      <div className="kpis">
        <div className="kpi"><b>{preview.toCreate.length}</b>se crearán</div>
        <div className="kpi"><b>{preview.toUpdate.length}</b>se actualizarán</div>
        <div className="kpi"><b>{preview.toZero.length}</b>quedarán sin stock (no vienen en el Excel)</div>
        <div className="kpi"><b>{parsed.problems.length}</b>filas con problemas</div>
      </div>
      <p className="small muted">
        Sin cambios: {preview.unchanged}. Agotados en el archivo: {preview.soldOutInFile}. Los productos nuevos no aparecen en la tienda hasta que les pongas al menos una imagen.{' '}
        {parsed.costs.length > 0
          ? `Costo Unitario: ${parsed.costs.length} productos (se guarda en privado, solo para la pestaña Utilidad).`
          : 'El archivo no trae Costo Unitario: se conservan los costos guardados.'}
      </p>

      {parsed.problems.length > 0 && (
        <details open={parsed.problems.length <= 20}>
          <summary><b>Filas con problemas ({parsed.problems.length})</b></summary>
          <div className="tabla-wrap">
            <table className="tabla">
              <thead><tr><th>Fila</th><th>Código</th><th>Nombre</th><th>Problema</th><th>Detalle</th></tr></thead>
              <tbody>
                {parsed.problems.map((p, i) => (
                  <tr key={i}><td>{p.row}</td><td>{p.code || '—'}</td><td>{p.name}</td><td>{PROBLEM_LABEL[p.kind]}</td><td>{p.detail}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}

      {preview.renamed.length > 0 && (
        <details open={preview.renamed.length <= 20}>
          <summary><b>Cambian de nombre ({preview.renamed.length})</b></summary>
          <p className="small muted">Los que ya tienen fotos quedarán pausados (fuera de la tienda) hasta que confirmes en cada producto si las fotos siguen sirviendo o subas las nuevas.</p>
          <div className="tabla-wrap">
            <table className="tabla">
              <thead><tr><th>Código</th><th>Nombre anterior</th><th>Nombre nuevo</th><th>Qué pasa</th></tr></thead>
              <tbody>
                {preview.renamed.slice(0, 200).map((r) => (
                  <tr key={r.code}><td>{r.code}</td><td>{r.oldName}</td><td>{r.newName}</td><td>{r.paused ? 'Se pausa hasta confirmar fotos' : 'Sin fotos: solo cambia el nombre'}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}

      <ListDetails title="Se crearán" rows={preview.toCreate.map((r) => [r.code, r.name, r.category])} />
      <ListDetails title="Se actualizarán" rows={preview.toUpdate.map((r) => [r.code, r.name, r.category])} />
      <ListDetails title="Quedarán sin stock" rows={preview.toZero.map((r) => [r.code, r.name, r.category])} />

      <div className="row">
        <button className="btn btn-primario" onClick={onConfirm} disabled={busy}>{busy ? 'Aplicando…' : 'Confirmar y aplicar'}</button>
        <button className="btn btn-secundario" onClick={onCancel} disabled={busy}>Cancelar</button>
      </div>
    </div>
  );
}

function ListDetails({ title, rows }: { title: string; rows: string[][] }) {
  if (!rows.length) return null;
  const shown = rows.slice(0, 200);
  return (
    <details>
      <summary>{title} ({rows.length})</summary>
      <div className="tabla-wrap">
        <table className="tabla">
          <thead><tr><th>Código</th><th>Nombre</th><th>Categoría</th></tr></thead>
          <tbody>{shown.map((r) => <tr key={r[0]}><td>{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td></tr>)}</tbody>
        </table>
      </div>
      {rows.length > shown.length && <p className="small muted">… y {rows.length - shown.length} más.</p>}
    </details>
  );
}
