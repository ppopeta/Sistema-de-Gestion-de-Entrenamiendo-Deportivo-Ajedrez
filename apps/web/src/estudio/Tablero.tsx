import {
  estadoTablero, formasDe, necesitaCoronacion,
  type ColorForma, type Coronacion, type Forma, type Jugada, type Trayecto,
} from '@ajedrez/nucleo';
import { Chessground } from 'chessground';
import type { Api } from 'chessground/api';
import type { DrawShape } from 'chessground/draw';
import type { Key } from 'chessground/types';
import { createElement, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';

interface Props {
  fen: string;
  trayecto: Trayecto | null;
  /** Comentarios de la jugada, de donde salen las flechas y casillas. */
  comentarios: readonly string[];
  orientacion: 'white' | 'black';
  alJugar: (jugada: Jugada) => void;
  alDibujar: (formas: Forma[]) => void;
}

const PIEZAS: [Coronacion, string][] = [
  ['queen', 'Dama'],
  ['rook', 'Torre'],
  ['bishop', 'Alfil'],
  ['knight', 'Caballo'],
];

type Vista = Pick<Props, 'fen' | 'trayecto' | 'orientacion'> & { formas: Forma[] };

function colocar(tablero: Api, { fen, trayecto, formas, orientacion }: Vista) {
  const { turno, jaque, destinos } = estadoTablero(fen);
  tablero.set({
    fen,
    orientation: orientacion,
    turnColor: turno,
    check: jaque,
    lastMove: trayecto ? ([...trayecto] as Key[]) : undefined,
    movable: { color: turno, dests: destinos as Map<Key, Key[]> },
  });
  // Al cambiar el fen, chessground quita las flechas: siempre van después.
  tablero.setShapes(
    formas.map((f) => ({ orig: f.desde as Key, dest: f.hasta === f.desde ? undefined : (f.hasta as Key), brush: f.color })),
  );
}

export function Tablero({ fen, trayecto, comentarios, orientacion, alJugar, alDibujar }: Props) {
  const contenedor = useRef<HTMLDivElement>(null);
  const api = useRef<Api>(null);
  // Se conserva mientras no cambie, para no recolocar el tablero a mitad de un arrastre.
  const formas = useMemo(() => formasDe(comentarios), [comentarios]);
  const [coronando, setCoronando] = useState<{ desde: string; hasta: string }>();

  const mover = useEffectEvent((desde: string, hasta: string) => {
    if (necesitaCoronacion(fen, desde, hasta)) setCoronando({ desde, hasta });
    else alJugar({ desde, hasta });
  });

  const dibujar = useEffectEvent((dibujadas: DrawShape[]) => {
    // Un clic normal también avisa, porque chessground borra todo. Aquí las flechas forman parte
    // del estudio y solo se borran repitiéndolas, así que se vuelven a poner.
    if (api.current!.state.drawable.current) {
      alDibujar(dibujadas.map((f) => ({ color: f.brush as ColorForma, desde: f.orig, hasta: f.dest ?? f.orig })));
    } else colocar(api.current!, { fen, trayecto, formas, orientacion });
  });

  useEffect(() => {
    const tablero = Chessground(contenedor.current!, {
      movable: { free: false, showDests: true, events: { after: (desde, hasta) => mover(desde, hasta) } },
      premovable: { enabled: false },
      animation: { duration: 150 },
      drawable: { eraseOnClick: false, onChange: (dibujadas) => dibujar(dibujadas) },
    });
    api.current = tablero;
    return () => tablero.destroy();
  }, []);

  useEffect(() => colocar(api.current!, { fen, trayecto, formas, orientacion }), [fen, trayecto, formas, orientacion]);

  /** Devuelve el peón a su casilla. */
  const cancelarCoronacion = () => {
    setCoronando(undefined);
    colocar(api.current!, { fen, trayecto, formas, orientacion });
  };

  return (
    <div className="tablero">
      <div ref={contenedor} />
      {coronando && (
        <div className="coronacion" role="dialog" aria-label="Elige la pieza" onClick={cancelarCoronacion} onKeyDown={(e) => e.key === 'Escape' && cancelarCoronacion()}>
          {PIEZAS.map(([pieza, nombre]) => (
            <button
              key={pieza}
              aria-label={nombre}
              autoFocus={pieza === 'queen'}
              className="cg-wrap"
              onClick={(e) => {
                e.stopPropagation();
                setCoronando(undefined);
                alJugar({ ...coronando, coronacion: pieza });
              }}
            >
              {createElement('piece', { class: `${pieza} ${coronando.hasta.endsWith('8') ? 'white' : 'black'}` })}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
