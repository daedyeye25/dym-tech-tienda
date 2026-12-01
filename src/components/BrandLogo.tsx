/** Ícono oficial de Krece o Cashea (archivos en public/logos). */
export default function BrandLogo({ brand, size = 16 }: { brand: 'krece' | 'cashea'; size?: number }) {
  return <img className="logo-financia" src={`./logos/${brand}.png`} alt="" width={size} height={size} aria-hidden="true" />;
}
