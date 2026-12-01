import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="contenedor seccion">
      <h1>Página no encontrada</h1>
      <p><Link to="/">Ir al inicio</Link> · <Link to="/catalogo">Ver catálogo</Link></p>
    </div>
  );
}
