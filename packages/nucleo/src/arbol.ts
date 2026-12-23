import { conFormas, conTexto, type Forma } from './anotaciones';
import { FEN_INICIAL, jugar, posicion, type Jugada, type Resultado, type Trayecto } from './reglas';

export const RAIZ = '0';

export interface Nodo {
  readonly id: string;
  readonly padre: string | null;
  /** El primer hijo continúa la línea; los demás son variantes. */
  readonly hijos: readonly string[];
  /** Medias jugadas desde el inicio de la partida, contando el número de jugada del FEN. */
  readonly ply: number;
  readonly san: string;
  readonly fen: string;
  readonly trayecto: Trayecto | null;
  /** Comentarios tal como están en el PGN, con sus órdenes [%...]. */
  readonly comentarios: readonly string[];
  readonly comentariosPrevios: readonly string[];
  readonly nags: readonly number[];
}

/** Árbol inmutable: cada operación devuelve otro árbol, lo que permite deshacer guardando el anterior. */
export interface Arbol {
  readonly nodos: Readonly<Record<string, Nodo>>;
  readonly siguienteId: number;
}

export function crearArbol(fen: string = FEN_INICIAL): Arbol {
  const { fullmoves, turn } = posicion(fen);
  const raiz: Nodo = {
    id: RAIZ,
    padre: null,
    hijos: [],
    ply: (fullmoves - 1) * 2 + (turn === 'black' ? 1 : 0),
    san: '',
    fen,
    trayecto: null,
    comentarios: [],
    comentariosPrevios: [],
    nags: [],
  };
  return { nodos: { [RAIZ]: raiz }, siguienteId: 1 };
}

export function nodo(arbol: Arbol, id: string): Nodo {
  const n = arbol.nodos[id];
  if (!n) throw new Error(`No existe la jugada ${id}`);
  return n;
}

const cambiar = (arbol: Arbol, id: string, cambios: Partial<Nodo>): Arbol => ({
  ...arbol,
  nodos: { ...arbol.nodos, [id]: { ...nodo(arbol, id), ...cambios } },
});

/** Construye el nodo que sigue a `padre`, sin enlazarlo. */
export const nodoHijo = (id: string, padre: Nodo, r: Resultado, extra: Partial<Nodo> = {}): Nodo => ({
  id,
  padre: padre.id,
  hijos: [],
  ply: padre.ply + 1,
  ...r,
  comentarios: [],
  comentariosPrevios: [],
  nags: [],
  ...extra,
});

/**
 * Juega desde un nodo. Si la jugada ya existe, solo avanza a ella; si no, la agrega al final
 * de los hijos, de modo que la línea principal nunca cambia. Devuelve undefined si es ilegal.
 */
export function agregarJugada(arbol: Arbol, id: string, jugada: Jugada): { arbol: Arbol; id: string } | undefined {
  const padre = nodo(arbol, id);
  const r = jugar(padre.fen, jugada);
  if (!r) return;
  const existente = padre.hijos.find((h) => nodo(arbol, h).san === r.san);
  if (existente) return { arbol, id: existente };

  const nuevo = String(arbol.siguienteId);
  return {
    id: nuevo,
    arbol: {
      siguienteId: arbol.siguienteId + 1,
      nodos: {
        ...arbol.nodos,
        [id]: { ...padre, hijos: [...padre.hijos, nuevo] },
        [nuevo]: nodoHijo(nuevo, padre, r),
      },
    },
  };
}

/** Nodos desde la raíz hasta `id`, ambos incluidos. */
export function ruta(arbol: Arbol, id: string): Nodo[] {
  const camino: Nodo[] = [];
  for (let n: Nodo | null = nodo(arbol, id); n; n = n.padre === null ? null : nodo(arbol, n.padre)) camino.push(n);
  return camino.reverse();
}

/** Último nodo de la línea que pasa por `id`. */
export function finDeLinea(arbol: Arbol, id: string): string {
  let n = nodo(arbol, id);
  while (n.hijos[0]) n = nodo(arbol, n.hijos[0]);
  return n.id;
}

/** Primera jugada de la variante más interna que contiene a `id`, o undefined si está en la línea principal. */
export function inicioDeVariante(arbol: Arbol, id: string): string | undefined {
  let n = nodo(arbol, id);
  while (n.padre !== null) {
    const padre = nodo(arbol, n.padre);
    if (padre.hijos[0] !== n.id) return n.id;
    n = padre;
  }
  return undefined;
}

/** Convierte en línea principal la línea que llega hasta `id`. */
export function promover(arbol: Arbol, id: string): Arbol {
  let nuevo = arbol;
  for (const n of ruta(arbol, id)) {
    if (n.padre === null) continue;
    const { hijos } = nodo(nuevo, n.padre);
    if (hijos[0] !== n.id) nuevo = cambiar(nuevo, n.padre, { hijos: [n.id, ...hijos.filter((h) => h !== n.id)] });
  }
  return nuevo;
}

/** Quita `id` y todo lo que sigue. */
export function eliminar(arbol: Arbol, id: string): Arbol {
  const { padre } = nodo(arbol, id);
  if (padre === null) return arbol;
  const nodos = { ...arbol.nodos };
  const pendientes = [id];
  for (let actual = pendientes.pop(); actual !== undefined; actual = pendientes.pop()) {
    pendientes.push(...nodo(arbol, actual).hijos);
    delete nodos[actual];
  }
  nodos[padre] = { ...nodo(arbol, padre), hijos: nodo(arbol, padre).hijos.filter((h) => h !== id) };
  return { ...arbol, nodos };
}

export const ponerTexto = (arbol: Arbol, id: string, texto: string): Arbol =>
  cambiar(arbol, id, { comentarios: conTexto(nodo(arbol, id).comentarios, texto) });

export const ponerFormas = (arbol: Arbol, id: string, formas: readonly Forma[]): Arbol =>
  cambiar(arbol, id, { comentarios: conFormas(nodo(arbol, id).comentarios, formas) });

/** Pone o quita un símbolo. Los de calidad de la jugada (1 a 6) se reemplazan entre sí. */
export function alternarNag(arbol: Arbol, id: string, nag: number): Arbol {
  const { nags } = nodo(arbol, id);
  if (nags.includes(nag)) return cambiar(arbol, id, { nags: nags.filter((n) => n !== nag) });
  return cambiar(arbol, id, { nags: [nag, ...(nag <= 6 ? nags.filter((n) => n > 6) : nags)] });
}
