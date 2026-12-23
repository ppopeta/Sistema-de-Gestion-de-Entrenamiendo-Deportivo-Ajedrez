export interface Carpeta {
  id: string;
  nombre: string;
  padreId: string | null;
}

/** Datos de un estudio sin su contenido, para listarlo sin leer el PGN. */
export interface FichaEstudio {
  id: string;
  nombre: string;
  carpetaId: string | null;
  capitulos: number;
  /** Aumenta con cada cambio de contenido; permite detectar ediciones simultáneas. */
  revision: number;
  actualizadoEn: number;
}

export interface Estudio extends FichaEstudio {
  pgn: string;
}

export interface Biblioteca {
  carpetas: Carpeta[];
  estudios: FichaEstudio[];
}

export interface Contenido {
  pgn: string;
  capitulos: number;
}

export type ResultadoGuardar =
  | { tipo: 'guardado'; revision: number }
  /** Otra pestaña cambió o eliminó el estudio: lo de aquí quedó en un estudio aparte. */
  | { tipo: 'copia'; id: string; revision: number };

/**
 * Contrato de guardado de la biblioteca. Las pantallas solo conocen esto; dónde se guarda
 * (IndexedDB hoy, el servidor más adelante) lo decide el adaptador.
 */
export interface RepositorioBiblioteca {
  /** Avisa con la biblioteca actual y cada vez que cambia, también desde otra pestaña. Devuelve cómo dejar de observar. */
  observar(alCambiar: (b: Biblioteca) => void, alFallar: (error: unknown) => void): () => void;

  crearCarpeta(nombre: string, padreId: string | null): Promise<string>;
  renombrarCarpeta(id: string, nombre: string): Promise<void>;
  /** Elimina la carpeta con todas sus subcarpetas y estudios. */
  eliminarCarpeta(id: string): Promise<void>;

  crearEstudio(datos: { nombre: string; carpetaId: string | null } & Contenido): Promise<string>;
  abrirEstudio(id: string): Promise<Estudio | undefined>;
  renombrarEstudio(id: string, nombre: string): Promise<void>;
  moverEstudio(id: string, carpetaId: string | null): Promise<void>;
  eliminarEstudio(id: string): Promise<void>;
  /** Guarda si nadie más cambió el estudio desde `revisionBase`; si no, crea una copia. */
  guardarContenido(id: string, revisionBase: number, contenido: Contenido, nombre: string): Promise<ResultadoGuardar>;
}

/** La carpeta y todas las que contiene, a cualquier profundidad. */
export function conSubcarpetas(carpetas: readonly Carpeta[], id: string): Set<string> {
  const ids = new Set([id]);
  // Un Set recorre también lo que se agrega durante el recorrido.
  for (const actual of ids) {
    for (const c of carpetas) if (c.padreId === actual) ids.add(c.id);
  }
  return ids;
}

/** Nombres desde la carpeta raíz hasta `id`. */
export function rutaDeCarpeta(carpetas: readonly Carpeta[], id: string | null): string[] {
  const nombres: string[] = [];
  for (let c = carpetas.find((x) => x.id === id); c; c = carpetas.find((x) => x.id === c!.padreId)) {
    nombres.unshift(c.nombre);
  }
  return nombres;
}

/** Carpetas en el orden en que se muestran, con su profundidad. */
export function carpetasEnOrden(carpetas: readonly Carpeta[]): { carpeta: Carpeta; nivel: number }[] {
  const hijas = (padreId: string | null, nivel: number): { carpeta: Carpeta; nivel: number }[] =>
    carpetas
      .filter((c) => c.padreId === padreId)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }))
      .flatMap((carpeta) => [{ carpeta, nivel }, ...hijas(carpeta.id, nivel + 1)]);
  return hijas(null, 0);
}
