export interface ProductImage {
  id: string;
  thumb: string; // ruta en Storage de la miniatura (~400 px)
  large: string; // ruta en Storage de la versión grande (~1000 px)
  bytes: number; // tamaño total de ambas, para estimar el uso de Storage
}

export interface Spec {
  k: string;
  v: string;
}

export interface Product {
  code: string;
  name: string;
  category: string;
  stock: number;
  price_max: number | null;
  price_offer: number | null;
  description: string;
  brand: string;
  specs: Spec[];
  images: ProductImage[];
  featured: boolean;
  visible: boolean;
  name_review: boolean; // pausado: cambió el nombre en el Excel y hay que confirmar las fotos
  previous_name: string | null;
  krece: boolean; // se puede comprar con Krece
  cashea: boolean; // se puede comprar con Cashea
  variant_group: string | null; // productos con el mismo grupo son variantes entre sí
  variant_label: string; // texto del botón de la variante, p. ej. "32GB"
  variant_name: string; // nombre del grupo que se muestra en la tienda, p. ej. "MEMORIA SD MICRODRIVE"
  variant_image: ProductImage | null; // imagen del grupo (tarjeta del catálogo); igual en todas sus variantes
  in_last_upload: boolean;
  updated_at: string;
}

/** Columnas que necesita el catálogo (sin descripción ni specs para pesar menos). */
export const LIST_COLUMNS =
  'code,name,category,stock,price_max,price_offer,brand,images,featured,visible,name_review,krece,cashea,variant_group,variant_label,variant_name,variant_image,in_last_upload,updated_at' as const;

export type ProductListItem = Omit<Product, 'description' | 'specs' | 'previous_name'>;
