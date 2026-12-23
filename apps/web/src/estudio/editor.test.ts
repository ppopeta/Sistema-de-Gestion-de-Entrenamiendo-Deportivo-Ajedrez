import 'fake-indexeddb/auto';
import { nodo, ponerTexto, RAIZ, ruta, textoDe } from '@ajedrez/nucleo';
import { describe, expect, it, vi } from 'vitest';
import { RepositorioIndexedDB } from '../biblioteca/repositorioIndexedDB';
import { arbolActual, crearEditor, type TiendaEditor } from './editor';

async function abrir(pgn = '1. e4 e5 2. Nf3 *') {
  const repo = new RepositorioIndexedDB(crypto.randomUUID());
  const id = await repo.crearEstudio({ nombre: 'x', carpetaId: null, pgn, capitulos: 1 });
  const editor = crearEditor((await repo.abrirEstudio(id))!, repo);
  return { repo, id, editor };
}
const quieto = (e: TiendaEditor) => vi.waitFor(() => expect(e.getState().guardado).toBe('guardado'));
const linea = (e: TiendaEditor) => ruta(arbolActual(e.getState()), e.getState().nodoId).slice(1).map((n) => n.san);

describe('editor', () => {
  it('guarda solo cada cambio, sin pulsar nada', async () => {
    const { repo, id, editor } = await abrir();
    const e = editor.getState();
    e.adelante();
    e.jugar({ desde: 'c7', hasta: 'c5' });
    e.jugar({ desde: 'g1', hasta: 'f3' });
    expect(linea(editor)).toEqual(['e4', 'c5', 'Nf3']);
    await quieto(editor);
    expect((await repo.abrirEstudio(id))?.pgn).toBe('1. e4 e5 ( 1... c5 2. Nf3 ) 2. Nf3 *\n');
  });

  it('ignora jugadas ilegales y no duplica las existentes', async () => {
    const { editor } = await abrir();
    editor.getState().jugar({ desde: 'e2', hasta: 'e5' });
    expect(linea(editor)).toEqual([]);
    editor.getState().jugar({ desde: 'e2', hasta: 'e4' });
    expect(linea(editor)).toEqual(['e4']);
    expect(editor.getState().pasado).toEqual([]);
  });

  it('deshace y rehace, y agrupa lo escrito en un comentario', async () => {
    const { editor, repo, id } = await abrir();
    const e = editor.getState();
    for (const t of ['H', 'Ho', 'Hola']) e.editar((a) => ponerTexto(a, RAIZ, t), 'texto');
    expect(editor.getState().pasado).toHaveLength(1);
    e.deshacer();
    const texto = () => textoDe(nodo(arbolActual(editor.getState()), RAIZ).comentarios);
    expect(texto()).toBe('');
    e.rehacer();
    expect(texto()).toBe('Hola');
    await quieto(editor);
    expect((await repo.abrirEstudio(id))?.pgn).toContain('{ Hola }');
  });

  it('si falla el guardado lo avisa y permite reintentar', async () => {
    const { editor, repo, id } = await abrir();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(repo, 'guardarContenido').mockRejectedValueOnce(new Error('sin espacio'));
    editor.getState().jugar({ desde: 'd2', hasta: 'd4' });
    await vi.waitFor(() => expect(editor.getState().guardado).toBe('error'));
    editor.getState().reintentar();
    await quieto(editor);
    expect((await repo.abrirEstudio(id))?.pgn).toContain('d4');
  });

  it('dos pestañas con el mismo estudio no se pisan', async () => {
    const { editor, repo, id } = await abrir();
    const otra = crearEditor((await repo.abrirEstudio(id))!, repo);
    editor.getState().jugar({ desde: 'd2', hasta: 'd4' });
    await quieto(editor);
    otra.getState().jugar({ desde: 'c2', hasta: 'c4' });
    await quieto(otra);
    const { copiaId } = otra.getState();
    expect((await repo.abrirEstudio(id))?.pgn).toContain('d4');
    expect((await repo.abrirEstudio(copiaId!))?.pgn).toContain('c4');
  });
});
