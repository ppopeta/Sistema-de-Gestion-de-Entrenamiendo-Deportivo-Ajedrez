import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { carpetasEnOrden, rutaDeCarpeta, type Biblioteca } from './repositorio';
import { RepositorioIndexedDB } from './repositorioIndexedDB';

let repo: RepositorioIndexedDB;
beforeEach(() => {
  repo = new RepositorioIndexedDB(crypto.randomUUID());
});

const leer = () =>
  new Promise<Biblioteca>((listo, fallo) => {
    const parar = repo.observar((b) => {
      queueMicrotask(() => parar());
      listo(b);
    }, fallo);
  });
const estudio = (nombre: string, carpetaId: string | null = null) =>
  repo.crearEstudio({ nombre, carpetaId, pgn: '1. e4 *', capitulos: 1 });

describe('RepositorioIndexedDB', () => {
  it('organiza carpetas dentro de carpetas y mueve estudios', async () => {
    const intermedio = await repo.crearCarpeta('Intermedio', null);
    const aperturas = await repo.crearCarpeta('Aperturas', intermedio);
    await repo.crearCarpeta('Avanzado', null);
    const id = await estudio('Española');
    await repo.moverEstudio(id, aperturas);
    await repo.renombrarCarpeta(aperturas, 'Teoría');

    const { carpetas, estudios } = await leer();
    expect(carpetasEnOrden(carpetas).map((c) => [c.carpeta.nombre, c.nivel])).toEqual([
      ['Avanzado', 0], ['Intermedio', 0], ['Teoría', 1],
    ]);
    expect(rutaDeCarpeta(carpetas, estudios[0]!.carpetaId)).toEqual(['Intermedio', 'Teoría']);
  });

  it('eliminar una carpeta elimina lo que contiene y nada más', async () => {
    const a = await repo.crearCarpeta('A', null);
    const b = await repo.crearCarpeta('B', a);
    const dentro = await estudio('dentro', b);
    const fuera = await estudio('fuera');
    await repo.eliminarCarpeta(a);
    const { carpetas, estudios } = await leer();
    expect(carpetas).toEqual([]);
    expect(estudios.map((e) => e.id)).toEqual([fuera]);
    expect(await repo.abrirEstudio(dentro)).toBeUndefined();
  });

  it('guarda el contenido y aumenta la revisión', async () => {
    const id = await estudio('x');
    expect(await repo.guardarContenido(id, 1, { pgn: '1. d4 *', capitulos: 1 }, 'x')).toEqual({ tipo: 'guardado', revision: 2 });
    expect(await repo.abrirEstudio(id)).toMatchObject({ pgn: '1. d4 *', revision: 2 });
  });

  it('si otra pestaña lo cambió, conserva las dos versiones', async () => {
    const id = await estudio('x');
    await repo.guardarContenido(id, 1, { pgn: '1. d4 *', capitulos: 1 }, 'x');
    const r = await repo.guardarContenido(id, 1, { pgn: '1. c4 *', capitulos: 1 }, 'x');
    if (r.tipo !== 'copia') throw new Error('debía crear una copia');
    expect((await repo.abrirEstudio(id))?.pgn).toBe('1. d4 *');
    const copia = await repo.abrirEstudio(r.id);
    expect(copia?.pgn).toBe('1. c4 *');
    expect(copia?.nombre).toContain('x (copia en conflicto');
  });

  it('si otra pestaña lo eliminó, no se pierde lo que se estaba editando', async () => {
    const id = await estudio('x');
    await repo.eliminarEstudio(id);
    const r = await repo.guardarContenido(id, 1, { pgn: '1. c4 *', capitulos: 1 }, 'x');
    expect(r.tipo).toBe('copia');
  });
});
