import { carpetasEnOrden, rutaDeCarpeta, type Carpeta } from './repositorio';

interface Props {
  carpetas: Carpeta[];
  inicial: string | null;
  etiqueta: string;
}

/** Campo de formulario «carpeta». Vacío significa sin carpeta. */
export function SelectorCarpeta({ carpetas, inicial, etiqueta }: Props) {
  return (
    <label className="campo">
      {etiqueta}
      <select name="carpeta" defaultValue={inicial ?? ''}>
        <option value="">Sin carpeta</option>
        {carpetasEnOrden(carpetas).map(({ carpeta }) => (
          <option key={carpeta.id} value={carpeta.id}>
            {rutaDeCarpeta(carpetas, carpeta.id).join(' / ')}
          </option>
        ))}
      </select>
    </label>
  );
}

export const carpetaElegida = (datos: FormData): string | null => String(datos.get('carpeta')) || null;
