import { Chess } from 'chessops/chess';
import { makeFen } from 'chessops/fen';
import {
  ChildNode,
  emptyHeaders,
  makePgn,
  Node,
  parsePgn,
  parseVariant,
  startingPosition,
  type Game,
  type PgnNodeData,
} from 'chessops/pgn';
import { parseSan } from 'chessops/san';
import { crearArbol, nodo, nodoHijo, RAIZ, type Arbol, type Nodo } from './arbol';
import { nombreDeCapitulo, type Capitulo } from './estudio';
import { ejecutar, ejecutarNula, JUGADA_NULA } from './reglas';

/** El archivo no se puede leer. El mensaje está escrito para mostrarlo tal cual. */
export class ErrorPgn extends Error {
  override name = 'ErrorPgn';
}

export function leerPgn(texto: string): Capitulo[] {
  comprobarTexto(texto);
  const partidas = parsePgn(texto, emptyHeaders);
  if (partidas.length === 0) throw new ErrorPgn('El archivo no contiene ninguna partida.');
  return partidas.map(leerCapitulo);
}

export const escribirPgn = (capitulos: readonly Capitulo[]): string => capitulos.map(escribirCapitulo).join('\n');

function leerCapitulo(partida: Game<PgnNodeData>, indice: number): Capitulo {
  const etiquetas = [...partida.headers];
  const nombre = nombreDeCapitulo({ etiquetas, arbol: crearArbol() }, indice);
  const donde = `el capítulo ${indice + 1} («${nombre}»)`;

  if (parseVariant(partida.headers.get('Variant')) !== 'chess') {
    throw new ErrorPgn(`En ${donde}: la variante «${partida.headers.get('Variant')}» no se admite, solo ajedrez estándar.`);
  }
  const inicio = startingPosition(partida.headers).unwrap(
    (pos) => pos as Chess,
    () => {
      throw new ErrorPgn(`En ${donde}: la posición inicial (FEN) no es válida.`);
    },
  );

  const base = crearArbol(makeFen(inicio.toSetup()));
  const nodos: Record<string, Nodo> = {
    [RAIZ]: { ...nodo(base, RAIZ), comentarios: partida.comments ?? [] },
  };
  let siguienteId = base.siguienteId;

  const pendientes: { origen: Node<PgnNodeData>; id: string; pos: Chess }[] = [
    { origen: partida.moves, id: RAIZ, pos: inicio },
  ];
  for (let actual = pendientes.pop(); actual; actual = pendientes.pop()) {
    const padre = nodos[actual.id]!;
    const hijos: string[] = [];
    for (const hijo of actual.origen.children) {
      const { san, comments, startingComments, nags } = hijo.data;
      const pos = actual.pos.clone();
      const jugada = san === JUGADA_NULA ? undefined : parseSan(pos, san);
      const r = san === JUGADA_NULA ? ejecutarNula(pos) : jugada && ejecutar(pos, jugada);
      if (!r) {
        const numero = `${Math.floor(padre.ply / 2) + 1}${padre.ply % 2 ? '...' : '.'}`;
        throw new ErrorPgn(`En ${donde}: la jugada ${numero}${san} no es legal.`);
      }
      const id = String(siguienteId++);
      nodos[id] = nodoHijo(id, padre, r, {
        comentarios: comments ?? [],
        comentariosPrevios: startingComments ?? [],
        nags: nags ?? [],
      });
      hijos.push(id);
      pendientes.push({ origen: hijo, id, pos });
    }
    nodos[actual.id] = { ...padre, hijos };
  }
  return { etiquetas, arbol: { nodos, siguienteId } };
}

function escribirCapitulo({ etiquetas, arbol }: Capitulo): string {
  return makePgn({
    headers: new Map(etiquetas),
    comments: [...nodo(arbol, RAIZ).comentarios],
    moves: aNodosPgn(arbol),
  });
}

function aNodosPgn(arbol: Arbol): Node<PgnNodeData> {
  const raiz = new Node<PgnNodeData>();
  const pendientes: { id: string; destino: Node<PgnNodeData> }[] = [{ id: RAIZ, destino: raiz }];
  for (let actual = pendientes.pop(); actual; actual = pendientes.pop()) {
    for (const id of nodo(arbol, actual.id).hijos) {
      const n = nodo(arbol, id);
      const hijo = new ChildNode<PgnNodeData>({
        san: n.san,
        comments: [...n.comentarios],
        startingComments: [...n.comentariosPrevios],
        nags: [...n.nags],
      });
      actual.destino.children.push(hijo);
      pendientes.push({ id, destino: hijo });
    }
  }
  return raiz;
}

const ETIQUETA = /^\s*\[[A-Za-z0-9][\w+#=:-]*\s+".*"\s*\]/;
const SIMBOLO =
  /(?:[NBKRQ]?[a-h]?[1-8]?[-x]?[a-h][1-8](?:=?[nbrqNBRQ])?|[O0o][-–—][O0o](?:[-–—][O0o])?)[+#]*|--|Z0|@@@@|\$\d{1,4}|[?!]{1,2}|\*|1[-–—]0|0[-–—]1|1\/2[-–—]1\/2|e\.p\.|\d+\.*|\.+|[-+=/∞±∓⩲⩱]+/g;

/**
 * chessops salta en silencio lo que no entiende, y así se perderían jugadas («Cf3» se leería como «f3»).
 * Esta revisión rechaza el archivo indicando la línea.
 */
function comprobarTexto(texto: string): void {
  let enComentario = false;
  let variantes = 0;
  let inicioComentario = 0;

  texto.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((original, i) => {
    const linea = i + 1;
    let resto = original;
    if (!enComentario) {
      if (resto.startsWith('%')) return;
      if (ETIQUETA.test(resto)) {
        if (variantes > 0) throw new ErrorPgn(`Línea ${linea}: empieza otra partida con una variante sin cerrar.`);
        while (ETIQUETA.test(resto)) resto = resto.replace(/^\s*\[[^"]*"(?:[^"\\]|\\.|"(?!\s*\]))*"\s*\]/, '');
      }
    }
    while (resto) {
      if (enComentario) {
        const cierre = resto.indexOf('}');
        if (cierre === -1) return;
        enComentario = false;
        resto = resto.slice(cierre + 1);
      }
      const corte = resto.search(/[{;]/);
      const jugadas = corte === -1 ? resto : resto.slice(0, corte);
      for (const palabra of jugadas.split(/([()]|\s+)/)) {
        if (palabra === '(') variantes++;
        else if (palabra === ')') {
          if (--variantes < 0) throw new ErrorPgn(`Línea ${linea}: hay un «)» de más.`);
        } else if (palabra.replace(SIMBOLO, '').trim()) {
          throw new ErrorPgn(`Línea ${linea}: no se reconoce «${palabra.slice(0, 40)}».`);
        }
      }
      if (corte === -1 || resto[corte] === ';') return;
      enComentario = true;
      inicioComentario = linea;
      resto = resto.slice(corte + 1);
    }
  });

  if (enComentario) throw new ErrorPgn(`Línea ${inicioComentario}: hay un comentario sin cerrar.`);
  if (variantes > 0) throw new ErrorPgn('Hay una variante sin cerrar: falta un «)».');
}
