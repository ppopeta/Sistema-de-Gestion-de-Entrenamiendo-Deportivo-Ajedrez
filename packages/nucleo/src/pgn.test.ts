import { describe, expect, it } from 'vitest';
import {
  agregarJugada, alternarNag, crearArbol, eliminar, ErrorPgn, escribirPgn, finDeLinea, formasDe, inicioDeVariante,
  jugar, leerPgn, necesitaCoronacion, nodo, nombreDeCapitulo, nombreDeEstudio, ponerFormas, ponerTexto, promover,
  RAIZ, ruta, sanEnEspanol, textoDe, type Arbol, type Jugada,
} from './index';

const LICHESS = `[Event "Española: Plan Cd2-f1"]
[Site "https://lichess.org/study/abc/def"]
[Result "*"]
[Annotator "Sofía \\"S\\""]

{ Idea general } 1. e4 { [%cal Gd2d4,Re4e5][%csl Yd5] Centro } { otro } e5 $1 $14 2. Nf3 (2. f4 { Gambito } exf4 (2... d5 { [%clk 0:01:02] })) ({ Tranquila } 2. Nc3) 2... Nc6 *

[Event "Española: Final"]
[Site "https://lichess.org/study/abc/ghi"]
[Result "1-0"]
[SetUp "1"]
[FEN "4k3/P7/8/8/8/8/8/4K3 b - - 3 40"]

40... Kd7 41. a8=Q 1-0
`;

const san = (a: Arbol, id: string) => ruta(a, id).slice(1).map((n) => n.san);
const jugarTodas = (arbol: Arbol, id: string, ...jugadas: string[]) => {
  for (const j of jugadas) {
    const r = agregarJugada(arbol, id, { desde: j.slice(0, 2), hasta: j.slice(2, 4) } satisfies Jugada);
    if (!r) throw new Error(`ilegal ${j}`);
    ({ arbol, id } = r);
  }
  return { arbol, id };
};

describe('PGN', () => {
  it('lee capítulos, nombres, comentarios, flechas, símbolos y variantes anidadas', () => {
    const caps = leerPgn(LICHESS);
    expect(nombreDeEstudio(caps)).toBe('Española');
    expect(caps.map(nombreDeCapitulo)).toEqual(['Plan Cd2-f1', 'Final']);
    const { arbol } = caps[0]!;
    expect(textoDe(nodo(arbol, RAIZ).comentarios)).toBe('Idea general');
    const e4 = nodo(arbol, nodo(arbol, RAIZ).hijos[0]!);
    expect(textoDe(e4.comentarios)).toBe('Centro\notro');
    expect(formasDe(e4.comentarios)).toHaveLength(3);
    const e5 = nodo(arbol, e4.hijos[0]!);
    expect(e5.nags).toEqual([1, 14]);
    expect(e5.hijos.map((h) => nodo(arbol, h).san)).toEqual(['Nf3', 'f4', 'Nc3']);
    expect(nodo(caps[1]!.arbol, RAIZ).ply).toBe(79);
  });

  it('importar y exportar sin cambios no pierde nada y es estable', () => {
    const salida = escribirPgn(leerPgn(LICHESS));
    expect(escribirPgn(leerPgn(salida))).toBe(salida);
    const compacto = (s: string) => s.replace(/\s+/g, '');
    expect(compacto(salida)).toBe(compacto(LICHESS));
  });

  it('conserva jugadas nulas', () => {
    const texto = '1. e4 e5 ( 1... -- 2. Nf3 -- 3. Bc4 ) *\n';
    const caps = leerPgn(texto);
    expect(escribirPgn(caps)).toBe(texto);
    expect(() => leerPgn('1. e4 f6 2. Qh5+ -- *')).toThrow('2...--');
  });

  it('soporta líneas muy largas', () => {
    const jugadas = Array.from({ length: 1500 }, (_, i) => `${i * 2 + 1}. Nf3 Nf6 ${i * 2 + 2}. Ng1 Ng8`).join(' ');
    const [cap] = leerPgn(`${jugadas} *`);
    expect(ruta(cap!.arbol, finDeLinea(cap!.arbol, RAIZ))).toHaveLength(6001);
  });

  it.each([
    ['', 'ninguna partida'],
    ['hola mundo', 'Línea 1'],
    ['1. e4 e5\n2. Cf3 *', 'Línea 2: no se reconoce «Cf3»'],
    ['1. e4 e5 2. Cx9 *', '«Cx9»'],
    ['1. e4 e4 *', '1...e4 no es legal'],
    ['1. e4 { sin cerrar', 'comentario sin cerrar'],
    ['1. e4 (1. d4 *', 'variante sin cerrar'],
    ['1. e4 ) *', 'de más'],
    ['[Variant "Atomic"]\n\n1. e4 *', 'Atomic'],
    ['[FEN "x"]\n\n*', 'posición inicial'],
  ])('rechaza %j con un mensaje claro', (texto, mensaje) => {
    expect(() => leerPgn(texto)).toThrow(ErrorPgn);
    expect(() => leerPgn(texto)).toThrow(mensaje);
  });
});

describe('árbol de variantes', () => {
  const base = jugarTodas(crearArbol(), RAIZ, 'e2e4', 'e7e5', 'g1f3');

  it('una jugada distinta crea una variante sin tocar la línea principal', () => {
    const { arbol, id } = jugarTodas(base.arbol, RAIZ, 'e2e4', 'c7c5', 'g1f3');
    expect(san(arbol, finDeLinea(arbol, RAIZ))).toEqual(['e4', 'e5', 'Nf3']);
    expect(san(arbol, id)).toEqual(['e4', 'c5', 'Nf3']);
    expect(nodo(arbol, inicioDeVariante(arbol, id)!).san).toBe('c5');
    expect(inicioDeVariante(arbol, base.id)).toBeUndefined();

    const promovido = promover(arbol, id);
    expect(san(promovido, finDeLinea(promovido, RAIZ))).toEqual(['e4', 'c5', 'Nf3']);
    expect(inicioDeVariante(promovido, base.id)).toBeDefined();

    const sin = eliminar(arbol, inicioDeVariante(arbol, id)!);
    expect(Object.keys(sin.nodos)).toEqual(Object.keys(base.arbol.nodos));
  });

  it('repetir una jugada existente no la duplica', () => {
    expect(jugarTodas(base.arbol, RAIZ, 'e2e4', 'e7e5').arbol).toBe(base.arbol);
  });

  it('editar texto o flechas conserva el resto del comentario', () => {
    const [cap] = leerPgn('1. e4 { Hola [%clk 0:01:02] [%cal Ge2e4] } *');
    const id = finDeLinea(cap!.arbol, RAIZ);
    let arbol = ponerTexto(cap!.arbol, id, 'Nuevo }');
    expect(formasDe(nodo(arbol, id).comentarios)).toHaveLength(1);
    arbol = ponerFormas(arbol, id, []);
    expect(nodo(arbol, id).comentarios).toEqual(['Nuevo ) [%clk 0:01:02]']);
    arbol = alternarNag(alternarNag(alternarNag(arbol, id, 14), id, 1), id, 2);
    expect(nodo(arbol, id).nags).toEqual([2, 14]);
  });
});

describe('reglas', () => {
  it('enroque, captura al paso, coronación e ilegales', () => {
    const enroque = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
    expect(jugar(enroque, { desde: 'e1', hasta: 'g1' })).toMatchObject({ san: 'O-O', trayecto: ['e1', 'g1'] });
    expect(jugar(enroque, { desde: 'e1', hasta: 'a1' })).toMatchObject({ san: 'O-O-O', trayecto: ['e1', 'c1'] });
    expect(jugar('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2', { desde: 'e5', hasta: 'd6' })?.san).toBe('exd6');
    const corona = '7k/P7/8/8/8/8/8/4K3 w - - 0 1';
    expect(necesitaCoronacion(corona, 'a7', 'a8')).toBe(true);
    expect(jugar(corona, { desde: 'a7', hasta: 'a8' })).toBeUndefined();
    expect(jugar(corona, { desde: 'a7', hasta: 'a8', coronacion: 'knight' })?.san).toBe('a8=N');
    expect(jugar(corona, { desde: 'e1', hasta: 'e3' })).toBeUndefined();
  });

  it('muestra la notación en español', () => {
    expect(['Nbd2', 'Qxf7#', 'O-O', 'e8=Q+', 'Rad1'].map(sanEnEspanol)).toEqual(['Cbd2', 'Dxf7#', 'O-O', 'e8=D+', 'Tad1']);
  });
});
