/**
 * Filtros de la pestaña Productos del panel, guardados solo en memoria:
 * se mantienen al cambiar de pestaña y se borran al recargar la página.
 */
let productFilters = '';

export function saveProductFilters(search: string) {
  productFilters = search;
}

/** Enlace a la pestaña Productos con los últimos filtros usados. */
export function productsPath() {
  return productFilters ? `/admin/productos?${productFilters}` : '/admin/productos';
}
