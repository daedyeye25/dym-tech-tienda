import { useEffect, useState } from 'react';
import { fetchUploadLog, type UploadLog } from '../../lib/admin';

const fmt = new Intl.DateTimeFormat('es-VE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Caracas' });

export default function History() {
  const [rows, setRows] = useState<UploadLog[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    fetchUploadLog().then(setRows).catch((e: Error) => setError(e.message));
  }, []);
  return (
    <section className="stack">
      <h1>Historial de cargas</h1>
      {error && <p className="aviso aviso-error">{error}</p>}
      {rows && rows.length === 0 && <p className="aviso">Todavía no hay cargas.</p>}
      {rows && rows.length > 0 && (
        <div className="tabla-wrap">
          <table className="tabla">
            <thead>
              <tr><th>Fecha</th><th>Archivo</th><th className="num">Filas</th><th className="num">Creados</th><th className="num">Actualizados</th><th className="num">Sin stock</th><th className="num">Problemas</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{fmt.format(new Date(r.created_at))}</td>
                  <td>{r.file_name}</td>
                  <td className="num">{r.total_rows}</td>
                  <td className="num">{r.created}</td>
                  <td className="num">{r.updated}</td>
                  <td className="num">{r.zeroed}</td>
                  <td className="num">{r.problems}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
