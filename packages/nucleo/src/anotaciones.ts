import { makeComment, parseComment, type Comment } from 'chessops/pgn';
import { makeSquare, parseSquare } from 'chessops/util';
import type { Casilla } from './reglas';

export type ColorForma = 'green' | 'red' | 'blue' | 'yellow';

/** Flecha, o casilla resaltada cuando `desde` y `hasta` coinciden. */
export interface Forma {
  color: ColorForma;
  desde: Casilla;
  hasta: Casilla;
}

export const textoDe = (comentarios: readonly string[]): string =>
  comentarios
    .map((c) => parseComment(c).text)
    .filter(Boolean)
    .join('\n');

export const formasDe = (comentarios: readonly string[]): Forma[] =>
  comentarios.flatMap((c) =>
    parseComment(c).shapes.map((s) => ({ color: s.color, desde: makeSquare(s.from), hasta: makeSquare(s.to) })),
  );

/** Cambia el texto y conserva lo demás: flechas, relojes y evaluaciones. */
export const conTexto = (comentarios: readonly string[], texto: string): string[] =>
  // El PGN no admite «}» dentro de un comentario.
  escribir({ ...unir(comentarios), text: texto.replaceAll('}', ')').trim() });

export const conFormas = (comentarios: readonly string[], formas: readonly Forma[]): string[] =>
  escribir({
    ...unir(comentarios),
    shapes: formas.map((f) => ({ color: f.color, from: parseSquare(f.desde)!, to: parseSquare(f.hasta)! })),
  });

function unir(comentarios: readonly string[]): Comment {
  const partes = comentarios.map(parseComment);
  return {
    text: textoDe(comentarios),
    shapes: partes.flatMap((p) => p.shapes),
    clock: partes.findLast((p) => p.clock !== undefined)?.clock,
    emt: partes.findLast((p) => p.emt !== undefined)?.emt,
    evaluation: partes.findLast((p) => p.evaluation !== undefined)?.evaluation,
  };
}

function escribir(comentario: Comment): string[] {
  const texto = makeComment({ ...comentario, text: comentario.text || undefined });
  return texto ? [texto] : [];
}

const SIMBOLOS: Record<number, string> = {
  1: '!', 2: '?', 3: '!!', 4: '??', 5: '!?', 6: '?!', 7: '□', 10: '=', 13: '∞', 14: '⩲', 15: '⩱',
  16: '±', 17: '∓', 18: '+−', 19: '−+', 22: '⨀', 23: '⨀', 32: '⟳', 36: '↑', 40: '→', 44: '=∞', 132: '⇆', 146: 'N',
};

export const simboloNag = (nag: number): string => SIMBOLOS[nag] ?? `$${nag}`;

const PIEZAS: Record<string, string> = { K: 'R', Q: 'D', R: 'T', B: 'A', N: 'C' };

/** Notación en español para mostrar. El PGN siempre se guarda en notación estándar. */
export const sanEnEspanol = (san: string): string =>
  san === '--' ? '—' : san.replace(/[KQRBN]/g, (pieza) => PIEZAS[pieza]!);
