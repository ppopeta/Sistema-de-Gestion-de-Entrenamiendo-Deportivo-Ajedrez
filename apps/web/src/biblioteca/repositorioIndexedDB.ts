import { Dexie, liveQuery, type EntityTable } from 'dexie';
import {
  conSubcarpetas,
  type Biblioteca,
  type Carpeta,
  type Contenido,
  type Estudio,
  type FichaEstudio,
  type RepositorioBiblioteca,
  type ResultadoGuardar,
} from './repositorio';

class Base extends Dexie {
  carpetas!: EntityTable<Carpeta, 'id'>;
  estudios!: EntityTable<FichaEstudio, 'id'>;
  contenidos!: EntityTable<{ id: string; pgn: string }, 'id'>;

  constructor(nombre: string) {
    super(nombre);
    this.version(1).stores({ carpetas: 'id', estudios: 'id, carpetaId', contenidos: 'id' });
  }
}

/** Guarda la biblioteca en el dispositivo. Cada operación es una transacción: se aplica completa o no se aplica. */
export class RepositorioIndexedDB implements RepositorioBiblioteca {
  private readonly db: Base;

  constructor(nombre = 'aula-ajedrez') {
    this.db = new Base(nombre);
  }

  observar(alCambiar: (b: Biblioteca) => void, alFallar: (error: unknown) => void): () => void {
    const suscripcion = liveQuery(() => this.leerBiblioteca()).subscribe({ next: alCambiar, error: alFallar });
    return () => suscripcion.unsubscribe();
  }

  private leerBiblioteca(): Promise<Biblioteca> {
    return this.db.transaction('r', this.db.carpetas, this.db.estudios, async () => ({
      carpetas: await this.db.carpetas.toArray(),
      estudios: await this.db.estudios.toArray(),
    }));
  }

  async crearCarpeta(nombre: string, padreId: string | null): Promise<string> {
    const id = crypto.randomUUID();
    await this.db.carpetas.add({ id, nombre, padreId });
    return id;
  }

  async renombrarCarpeta(id: string, nombre: string): Promise<void> {
    await this.db.carpetas.update(id, { nombre });
  }

  async eliminarCarpeta(id: string): Promise<void> {
    await this.todo(async () => {
      const carpetas = [...conSubcarpetas(await this.db.carpetas.toArray(), id)];
      const estudios = await this.db.estudios.where('carpetaId').anyOf(carpetas).primaryKeys();
      await this.db.contenidos.bulkDelete(estudios);
      await this.db.estudios.bulkDelete(estudios);
      await this.db.carpetas.bulkDelete(carpetas);
    });
  }

  crearEstudio({ nombre, carpetaId, pgn, capitulos }: Parameters<RepositorioBiblioteca['crearEstudio']>[0]) {
    return this.todo(async () => {
      const id = crypto.randomUUID();
      await this.db.estudios.add({ id, nombre, carpetaId, capitulos, revision: 1, actualizadoEn: Date.now() });
      await this.db.contenidos.add({ id, pgn });
      return id;
    });
  }

  abrirEstudio(id: string): Promise<Estudio | undefined> {
    return this.db.transaction('r', this.db.estudios, this.db.contenidos, async () => {
      const ficha = await this.db.estudios.get(id);
      const contenido = await this.db.contenidos.get(id);
      return ficha && contenido && { ...ficha, pgn: contenido.pgn };
    });
  }

  async renombrarEstudio(id: string, nombre: string): Promise<void> {
    await this.db.estudios.update(id, { nombre });
  }

  async moverEstudio(id: string, carpetaId: string | null): Promise<void> {
    await this.db.estudios.update(id, { carpetaId });
  }

  async eliminarEstudio(id: string): Promise<void> {
    await this.todo(async () => {
      await this.db.estudios.delete(id);
      await this.db.contenidos.delete(id);
    });
  }

  guardarContenido(
    id: string,
    revisionBase: number,
    { pgn, capitulos }: Contenido,
    nombre: string,
  ): Promise<ResultadoGuardar> {
    return this.todo(async (): Promise<ResultadoGuardar> => {
      const ficha = await this.db.estudios.get(id);
      if (ficha?.revision === revisionBase) {
        const revision = revisionBase + 1;
        await this.db.estudios.update(id, { capitulos, revision, actualizadoEn: Date.now() });
        await this.db.contenidos.put({ id, pgn });
        return { tipo: 'guardado', revision };
      }
      const fecha = new Date().toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });
      const copia = await this.crearEstudio({
        nombre: ficha ? `${ficha.nombre} (copia en conflicto, ${fecha})` : nombre,
        carpetaId: ficha?.carpetaId ?? null,
        pgn,
        capitulos,
      });
      return { tipo: 'copia', id: copia, revision: 1 };
    });
  }

  private todo<T>(accion: () => Promise<T>): Promise<T> {
    return this.db.transaction('rw', this.db.carpetas, this.db.estudios, this.db.contenidos, accion);
  }
}
