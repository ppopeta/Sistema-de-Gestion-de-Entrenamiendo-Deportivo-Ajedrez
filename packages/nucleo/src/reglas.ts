import type { Move, NormalMove, Role } from 'chessops';
import { castlingSide, Chess, normalizeMove } from 'chessops/chess';
import { chessgroundDests } from 'chessops/compat';
import { makeFen, parseFen } from 'chessops/fen';
import { makeSanAndPlay } from 'chessops/san';
import { makeSquare, parseSquare } from 'chessops/util';

export const FEN_INICIAL = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const JUGADA_NULA = '--';

export type Casilla = string;
export type Coronacion = Extract<Role, 'queen' | 'rook' | 'bishop' | 'knight'>;
export type Trayecto = readonly [Casilla, Casilla];

export interface Jugada {
  desde: Casilla;
  hasta: Casilla;
  coronacion?: Coronacion;
}

/** Lo que produce una jugada: su notación y la posición resultante. */
export interface Resultado {
  san: string;
  fen: string;
  trayecto: Trayecto | null;
}

export function posicion(fen: string): Chess {
  return Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
}

/** Ejecuta la jugada sobre `pos` (la modifica), o devuelve undefined si es ilegal. */
export function ejecutar(pos: Chess, jugada: Move): Resultado | undefined {
  const move = normalizeMove(pos, jugada);
  if (!pos.isLegal(move)) return;
  const trayecto = trayectoDe(pos, move);
  const san = makeSanAndPlay(pos, move);
  return { san, fen: makeFen(pos.toSetup()), trayecto };
}

/** Pasa el turno sin mover. Es ilegal si el bando que pasa está en jaque. */
export function ejecutarNula(pos: Chess): Resultado | undefined {
  if (pos.isCheck()) return;
  if (pos.turn === 'black') pos.fullmoves++;
  pos.halfmoves++;
  pos.epSquare = undefined;
  pos.turn = pos.turn === 'white' ? 'black' : 'white';
  return { san: JUGADA_NULA, fen: makeFen(pos.toSetup()), trayecto: null };
}

export function jugar(fen: string, { desde, hasta, coronacion }: Jugada): Resultado | undefined {
  const from = parseSquare(desde);
  const to = parseSquare(hasta);
  if (from === undefined || to === undefined) return;
  return ejecutar(posicion(fen), { from, to, promotion: coronacion });
}

export function necesitaCoronacion(fen: string, desde: Casilla, hasta: Casilla): boolean {
  const from = parseSquare(desde);
  return from !== undefined && posicion(fen).board.getRole(from) === 'pawn' && /[18]$/.test(hasta);
}

export interface EstadoTablero {
  turno: 'white' | 'black';
  jaque: boolean;
  destinos: Map<Casilla, Casilla[]>;
}

export function estadoTablero(fen: string): EstadoTablero {
  const pos = posicion(fen);
  return { turno: pos.turn, jaque: pos.isCheck(), destinos: chessgroundDests(pos) };
}

/** Casillas de origen y destino. chessops guarda el enroque como «rey a torre»; aquí va la casilla del rey. */
function trayectoDe(pos: Chess, move: Move): Trayecto | null {
  if (!('from' in move)) return null;
  const { from, to } = move as NormalMove;
  const desde = makeSquare(from);
  const lado = castlingSide(pos, move);
  if (!lado) return [desde, makeSquare(to)];
  return [desde, `${lado === 'h' ? 'g' : 'c'}${desde[1]}`];
}
