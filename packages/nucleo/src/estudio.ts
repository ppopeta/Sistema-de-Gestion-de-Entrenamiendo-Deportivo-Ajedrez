import { crearArbol, type Arbol } from './arbol';

export type Etiqueta = readonly [nombre: string, valor: string];

export interface Capitulo {
  readonly etiquetas: readonly Etiqueta[];
  readonly arbol: Arbol;
}

export const etiqueta = (c: Capitulo, nombre: string): string | undefined =>
  c.etiquetas.find(([n]) => n === nombre)?.[1];

const conEtiqueta = (etiquetas: readonly Etiqueta[], nombre: string, valor: string): Etiqueta[] =>
  etiquetas.some(([n]) => n === nombre)
    ? etiquetas.map((e) => (e[0] === nombre ? [nombre, valor] : e))
    : [...etiquetas, [nombre, valor]];

export const crearCapitulo = (nombre: string): Capitulo => ({
  etiquetas: [['Event', nombre], ['Result', '*'], ['ChapterName', nombre]],
  arbol: crearArbol(),
});

const conocido = (valor: string | undefined) => (valor && !/^\?*$/.test(valor) ? valor : undefined);

/** Lichess exporta «Estudio: Capítulo» en Event, y en versiones recientes también StudyName y ChapterName. */
export function nombreDeCapitulo(c: Capitulo, indice: number): string {
  const propio = conocido(etiqueta(c, 'ChapterName'));
  if (propio) return propio;
  const evento = conocido(etiqueta(c, 'Event'));
  if (evento && esDeEstudio(c)) return evento.slice(evento.indexOf(': ') + 2);
  const blancas = conocido(etiqueta(c, 'White'));
  const negras = conocido(etiqueta(c, 'Black'));
  if (blancas || negras) return `${blancas ?? '?'} - ${negras ?? '?'}`;
  return evento ?? `Capítulo ${indice + 1}`;
}

/** Nombre del estudio según el PGN, o undefined si no lo dice. */
export function nombreDeEstudio(capitulos: readonly Capitulo[]): string | undefined {
  const primero = capitulos[0];
  if (!primero) return;
  const propio = conocido(etiqueta(primero, 'StudyName'));
  if (propio) return propio;
  const evento = etiqueta(primero, 'Event');
  return evento && esDeEstudio(primero) ? evento.slice(0, evento.indexOf(': ')) : undefined;
}

const esDeEstudio = (c: Capitulo) =>
  /\/study\//.test(etiqueta(c, 'Site') ?? etiqueta(c, 'ChapterURL') ?? '') && !!etiqueta(c, 'Event')?.includes(': ');

export const renombrarCapitulo = (c: Capitulo, nombre: string): Capitulo => ({
  ...c,
  etiquetas: conEtiqueta(c.etiquetas, 'ChapterName', nombre),
});
