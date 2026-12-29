import {
  agregarJugada, crearCapitulo, escribirPgn, finDeLinea, leerPgn, nodo, RAIZ, renombrarCapitulo,
  type Arbol, type Capitulo, type Jugada,
} from '@ajedrez/nucleo';
import { createStore } from 'zustand';
import type { Estudio, RepositorioBiblioteca } from '../biblioteca/repositorio';

/** Lo que se restaura al deshacer. Los árboles son inmutables y comparten lo que no cambia. */
interface Instante {
  capitulos: readonly Capitulo[];
  indice: number;
  nodoId: string;
}

export interface Editor extends Instante {
  pasado: readonly Instante[];
  futuro: readonly Instante[];
  guardado: 'guardado' | 'guardando' | 'error';
  /** Id de la copia, si el estudio cambió en otra pestaña. */
  copiaId?: string;

  ir(nodoId: string): void;
  atras(): void;
  adelante(): void;
  inicio(): void;
  fin(): void;

  jugar(jugada: Jugada): void;
  /** Cambia el árbol actual. Los cambios seguidos con el mismo `grupo` se deshacen juntos. */
  editar(cambio: (arbol: Arbol) => Arbol, grupo?: string): void;
  deshacer(): void;
  rehacer(): void;

  elegirCapitulo(indice: number): void;
  agregarCapitulo(nombre: string): void;
  renombrarCapitulo(nombre: string): void;
  eliminarCapitulo(): void;
  reintentar(): void;
}

const MAX_HISTORIAL = 200;

export const arbolActual = (e: Instante): Arbol => e.capitulos[e.indice]!.arbol;

export function crearEditor(estudio: Estudio, repo: RepositorioBiblioteca) {
  let ultimoGrupo: string | undefined;

  const tienda = createStore<Editor>()((set, get) => {
    const instante = (): Instante => {
      const { capitulos, indice, nodoId } = get();
      return { capitulos, indice, nodoId };
    };

    const aplicar = (nuevo: Partial<Instante>, grupo?: string) => {
      const { pasado } = get();
      const agrupado = grupo !== undefined && grupo === ultimoGrupo;
      ultimoGrupo = grupo;
      set({ ...nuevo, pasado: agrupado ? pasado : [...pasado, instante()].slice(-MAX_HISTORIAL), futuro: [] });
      void guardar();
    };

    const ir = (nodoId: string) => {
      ultimoGrupo = undefined;
      set({ nodoId });
    };

    return {
      capitulos: leerPgn(estudio.pgn),
      indice: 0,
      nodoId: RAIZ,
      pasado: [],
      futuro: [],
      guardado: 'guardado',

      ir,
      atras: () => ir(nodo(arbolActual(get()), get().nodoId).padre ?? RAIZ),
      adelante: () => ir(nodo(arbolActual(get()), get().nodoId).hijos[0] ?? get().nodoId),
      inicio: () => ir(RAIZ),
      fin: () => ir(finDeLinea(arbolActual(get()), get().nodoId)),

      jugar(jugada) {
        const { capitulos, indice, nodoId } = get();
        const arbol = arbolActual(get());
        const r = agregarJugada(arbol, nodoId, jugada);
        if (!r) return;
        if (r.arbol === arbol) ir(r.id);
        else aplicar({ capitulos: capitulos.with(indice, { ...capitulos[indice]!, arbol: r.arbol }), nodoId: r.id });
      },

      editar(cambio, grupo) {
        const { capitulos, indice, nodoId } = get();
        const antes = arbolActual(get());
        const arbol = cambio(antes);
        if (arbol === antes) return;
        // Si se eliminó la jugada actual, se vuelve a la última que sigue existiendo.
        let visible = nodoId;
        while (!arbol.nodos[visible]) visible = nodo(antes, visible).padre ?? RAIZ;
        aplicar({ capitulos: capitulos.with(indice, { ...capitulos[indice]!, arbol }), nodoId: visible }, grupo);
      },

      deshacer() {
        const { pasado, futuro } = get();
        const previo = pasado.at(-1);
        if (!previo) return;
        ultimoGrupo = undefined;
        set({ ...previo, pasado: pasado.slice(0, -1), futuro: [instante(), ...futuro] });
        void guardar();
      },

      rehacer() {
        const { pasado, futuro } = get();
        const siguiente = futuro[0];
        if (!siguiente) return;
        ultimoGrupo = undefined;
        set({ ...siguiente, pasado: [...pasado, instante()], futuro: futuro.slice(1) });
        void guardar();
      },

      elegirCapitulo(indice) {
        ultimoGrupo = undefined;
        set({ indice, nodoId: RAIZ });
      },
      agregarCapitulo(nombre) {
        const { capitulos } = get();
        aplicar({ capitulos: [...capitulos, crearCapitulo(nombre)], indice: capitulos.length, nodoId: RAIZ });
      },
      renombrarCapitulo(nombre) {
        const { capitulos, indice } = get();
        aplicar({ capitulos: capitulos.with(indice, renombrarCapitulo(capitulos[indice]!, nombre)) });
      },
      eliminarCapitulo() {
        const { capitulos, indice } = get();
        if (capitulos.length < 2) return;
        aplicar({ capitulos: capitulos.toSpliced(indice, 1), indice: Math.max(0, indice - 1), nodoId: RAIZ });
      },
      reintentar: () => void guardar(),
    };
  });

  // Guardado automático: un guardado a la vez y siempre con lo último. Lo que cambia mientras
  // se guarda se escribe en la vuelta siguiente.
  let { id, revision } = estudio;
  let escrito = tienda.getState().capitulos;
  let guardando = false;

  async function guardar(): Promise<void> {
    if (guardando) return;
    guardando = true;
    tienda.setState({ guardado: 'guardando' });
    try {
      for (let c = tienda.getState().capitulos; c !== escrito; c = tienda.getState().capitulos) {
        const r = await repo.guardarContenido(id, revision, { pgn: escribirPgn(c), capitulos: c.length }, estudio.nombre);
        revision = r.revision;
        if (r.tipo === 'copia') id = r.id;
        escrito = c;
      }
      tienda.setState({ guardado: 'guardado', ...(id !== estudio.id && { copiaId: id }) });
    } catch (error) {
      console.error('No se pudo guardar el estudio', error);
      tienda.setState({ guardado: 'error' });
    } finally {
      guardando = false;
    }
  }

  return tienda;
}

export type TiendaEditor = ReturnType<typeof crearEditor>;
