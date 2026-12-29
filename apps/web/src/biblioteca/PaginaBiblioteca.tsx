import { crearCapitulo, ErrorPgn, escribirPgn, leerPgn, nombreDeCapitulo, nombreDeEstudio } from '@ajedrez/nucleo';
import { useRef, useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { descargarPgn, leerTexto } from '../comun/archivos';
import { Conexion } from '../comun/Conexion';
import { CampoNombre, Dialogo, DialogoNombre } from '../comun/Dialogo';
import { carpetasEnOrden, conSubcarpetas, type Carpeta, type FichaEstudio } from './repositorio';
import { carpetaElegida, SelectorCarpeta } from './SelectorCarpeta';
import { useBiblioteca, useRepositorio } from './useBiblioteca';

type Seleccion = { tipo: 'todos' } | { tipo: 'sueltos' } | { tipo: 'carpeta'; id: string };

type Ventana =
  | { tipo: 'nuevaCarpeta'; padre: Carpeta | null }
  | { tipo: 'renombrarCarpeta' | 'eliminarCarpeta'; carpeta: Carpeta }
  | { tipo: 'nuevoEstudio' }
  | { tipo: 'renombrar' | 'mover' | 'eliminar'; estudio: FichaEstudio }
  | { tipo: 'importar'; nombre: string; pgn: string; capitulos: string[] };

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const fecha = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' });

export function PaginaBiblioteca() {
  const repo = useRepositorio();
  const navegar = useNavigate();
  const { biblioteca, fallo } = useBiblioteca();
  const [seleccion, setSeleccion] = useState<Seleccion>({ tipo: 'todos' });
  const [ventana, setVentana] = useState<Ventana>();
  const [error, setError] = useState<string>();
  const archivo = useRef<HTMLInputElement>(null);

  if (fallo) {
    return (
      <main className="pagina">
        <p className="mensaje error">
          No se pudo abrir la biblioteca de este dispositivo. Revisa que el navegador permita guardar datos (por ejemplo,
          que no esté en modo privado) y vuelve a cargar la página.
        </p>
      </main>
    );
  }
  if (!biblioteca) return null;

  const { carpetas, estudios } = biblioteca;
  const carpeta = seleccion.tipo === 'carpeta' ? carpetas.find((c) => c.id === seleccion.id) : undefined;
  const carpetaId = carpeta?.id ?? null;
  const sueltos = estudios.filter((e) => e.carpetaId === null);
  const visibles = (carpeta ? estudios.filter((e) => e.carpetaId === carpeta.id) : seleccion.tipo === 'sueltos' ? sueltos : estudios)
    .toSorted((a, b) => b.actualizadoEn - a.actualizadoEn);
  const cerrar = () => setVentana(undefined);

  /** Ejecuta un cambio y cierra la ventana; si falla, lo dice en vez de quedarse callado. */
  const hacer = async (accion: () => Promise<unknown>) => {
    setError(undefined);
    try {
      await accion();
    } catch (e) {
      console.error(e);
      setError('No se pudo guardar el cambio. Es posible que no quede espacio en el dispositivo.');
    }
    cerrar();
  };

  const crearYAbrir = (nombre: string, destino: string | null, pgn: string, capitulos: number) =>
    hacer(async () => {
      const id = await repo.crearEstudio({ nombre, carpetaId: destino, pgn, capitulos });
      // Pide al navegador que no borre los estudios cuando falte espacio.
      void navigator.storage?.persist?.();
      await navegar(`/estudios/${id}`);
    });

  const elegirArchivo = async (e: ChangeEvent<HTMLInputElement>) => {
    const elegido = e.target.files?.[0];
    e.target.value = '';
    if (!elegido) return;
    setError(undefined);
    try {
      const pgn = await leerTexto(elegido);
      const capitulos = leerPgn(pgn);
      setVentana({
        tipo: 'importar',
        nombre: nombreDeEstudio(capitulos) ?? elegido.name.replace(/\.pgn$/i, ''),
        pgn: escribirPgn(capitulos),
        capitulos: capitulos.map(nombreDeCapitulo),
      });
    } catch (causa) {
      if (!(causa instanceof ErrorPgn)) console.error(causa);
      const detalle = causa instanceof ErrorPgn ? causa.message : 'El archivo no se pudo leer.';
      setError(`«${elegido.name}»: ${detalle} No se importó nada.`);
    }
  };

  const exportar = (e: FichaEstudio) =>
    hacer(async () => {
      const estudio = await repo.abrirEstudio(e.id);
      if (estudio) descargarPgn(estudio.nombre, estudio.pgn);
    });

  const filaCarpeta = (clave: string, nombre: string, cuantos: number, nivel: number, activa: boolean, elegir: () => void) => (
    <button
      key={clave}
      className="carpeta"
      aria-current={activa || undefined}
      style={{ paddingLeft: 10 + nivel * 20 }}
      onClick={elegir}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M3 6h7l2 2h9v11H3z" />
      </svg>
      <span className="nombre">{nombre}</span>
      <span className="cuenta">{cuantos}</span>
    </button>
  );

  return (
    <>
      <header className="barra">
        <span className="marca">Aula Ajedrez</span>
        <span className="espacio" />
        <Conexion />
      </header>
      <main className="pagina">
        <div className="encabezado">
          <h1>{carpeta?.nombre ?? (seleccion.tipo === 'sueltos' ? 'Sin carpeta' : 'Todos los estudios')}</h1>
          <div className="acciones">
            <button className="boton" onClick={() => setVentana({ tipo: 'nuevaCarpeta', padre: carpeta ?? null })}>
              {carpeta ? 'Nueva subcarpeta' : 'Nueva carpeta'}
            </button>
            <button className="boton" onClick={() => archivo.current!.click()}>
              Importar PGN
            </button>
            <button className="boton primario" onClick={() => setVentana({ tipo: 'nuevoEstudio' })}>
              Nuevo estudio
            </button>
            <input ref={archivo} type="file" accept=".pgn" hidden aria-label="Archivo PGN" onChange={elegirArchivo} />
          </div>
        </div>
        {error && (
          <p className="mensaje error" role="alert">
            {error}
          </p>
        )}

        <div className="columnas">
          <nav className="panel carpetas" aria-label="Carpetas">
            {filaCarpeta('todos', 'Todos los estudios', estudios.length, 0, !carpeta && seleccion.tipo !== 'sueltos', () =>
              setSeleccion({ tipo: 'todos' }),
            )}
            {filaCarpeta('sueltos', 'Sin carpeta', sueltos.length, 0, seleccion.tipo === 'sueltos', () =>
              setSeleccion({ tipo: 'sueltos' }),
            )}
            {carpetasEnOrden(carpetas).map(({ carpeta: c, nivel }) =>
              filaCarpeta(c.id, c.nombre, estudios.filter((e) => e.carpetaId === c.id).length, nivel, c === carpeta, () =>
                setSeleccion({ tipo: 'carpeta', id: c.id }),
              ),
            )}
          </nav>

          <section className="lista" aria-label="Estudios">
            {carpeta && (
              <div className="acciones">
                <button className="enlace" onClick={() => setVentana({ tipo: 'renombrarCarpeta', carpeta })}>
                  Renombrar carpeta
                </button>
                <button className="enlace rojo" onClick={() => setVentana({ tipo: 'eliminarCarpeta', carpeta })}>
                  Eliminar carpeta
                </button>
              </div>
            )}
            {visibles.length === 0 && (
              <p className="panel vacio">Aquí no hay estudios todavía. Crea uno nuevo o importa un archivo PGN.</p>
            )}
            {visibles.map((e) => (
              <article key={e.id} className="panel estudio">
                <Link to={`/estudios/${e.id}`}>
                  <strong>{e.nombre}</strong>
                  <span>
                    {plural(e.capitulos, 'capítulo', 'capítulos')} · {fecha.format(e.actualizadoEn)}
                  </span>
                </Link>
                <div className="acciones">
                  <button className="enlace" onClick={() => setVentana({ tipo: 'renombrar', estudio: e })}>
                    Renombrar
                  </button>
                  <button className="enlace" onClick={() => setVentana({ tipo: 'mover', estudio: e })}>
                    Mover
                  </button>
                  <button className="enlace" onClick={() => exportar(e)}>
                    Exportar
                  </button>
                  <button className="enlace rojo" onClick={() => setVentana({ tipo: 'eliminar', estudio: e })}>
                    Eliminar
                  </button>
                </div>
              </article>
            ))}
          </section>
        </div>
      </main>
      {ventana && contenidoVentana(ventana)}
    </>
  );

  function contenidoVentana(v: Ventana) {
    switch (v.tipo) {
      case 'nuevaCarpeta':
        return (
          <DialogoNombre
            titulo={v.padre ? `Nueva carpeta dentro de «${v.padre.nombre}»` : 'Nueva carpeta'}
            accion="Crear"
            alCerrar={cerrar}
            alAceptar={(nombre) =>
              hacer(async () => setSeleccion({ tipo: 'carpeta', id: await repo.crearCarpeta(nombre, v.padre?.id ?? null) }))
            }
          />
        );
      case 'renombrarCarpeta':
        return (
          <DialogoNombre
            titulo="Renombrar carpeta"
            accion="Guardar"
            inicial={v.carpeta.nombre}
            alCerrar={cerrar}
            alAceptar={(nombre) => hacer(() => repo.renombrarCarpeta(v.carpeta.id, nombre))}
          />
        );
      case 'eliminarCarpeta': {
        const ids = conSubcarpetas(carpetas, v.carpeta.id);
        const dentro = estudios.filter((e) => e.carpetaId !== null && ids.has(e.carpetaId)).length;
        return (
          <Dialogo
            titulo={`¿Eliminar «${v.carpeta.nombre}»?`}
            accion="Eliminar"
            peligro
            alCerrar={cerrar}
            alAceptar={() => hacer(() => repo.eliminarCarpeta(v.carpeta.id))}
          >
            <p>
              {ids.size === 1 && dentro === 0
                ? 'La carpeta está vacía.'
                : `También se eliminan ${plural(ids.size - 1, 'subcarpeta', 'subcarpetas')} y ${plural(dentro, 'estudio', 'estudios')}. No se puede deshacer.`}
            </p>
          </Dialogo>
        );
      }
      case 'nuevoEstudio':
        return (
          <Dialogo
            titulo="Nuevo estudio"
            accion="Crear y abrir"
            alCerrar={cerrar}
            alAceptar={(datos) =>
              crearYAbrir(String(datos.get('nombre')).trim(), carpetaElegida(datos), escribirPgn([crearCapitulo('Capítulo 1')]), 1)
            }
          >
            <CampoNombre />
            <SelectorCarpeta carpetas={carpetas} inicial={carpetaId} etiqueta="Guardar en" />
          </Dialogo>
        );
      case 'importar':
        return (
          <Dialogo
            titulo="Importar PGN"
            accion="Importar y abrir"
            alCerrar={cerrar}
            alAceptar={(datos) =>
              crearYAbrir(String(datos.get('nombre')).trim(), carpetaElegida(datos), v.pgn, v.capitulos.length)
            }
          >
            <CampoNombre inicial={v.nombre} />
            <SelectorCarpeta carpetas={carpetas} inicial={carpetaId} etiqueta="Guardar en" />
            <p>{plural(v.capitulos.length, 'capítulo', 'capítulos')}:</p>
            <ol className="capitulos-importados">
              {v.capitulos.map((nombre, i) => (
                <li key={i}>{nombre}</li>
              ))}
            </ol>
          </Dialogo>
        );
      case 'renombrar':
        return (
          <DialogoNombre
            titulo="Renombrar estudio"
            accion="Guardar"
            inicial={v.estudio.nombre}
            alCerrar={cerrar}
            alAceptar={(nombre) => hacer(() => repo.renombrarEstudio(v.estudio.id, nombre))}
          />
        );
      case 'mover':
        return (
          <Dialogo
            titulo={`Mover «${v.estudio.nombre}»`}
            accion="Mover"
            alCerrar={cerrar}
            alAceptar={(datos) => hacer(() => repo.moverEstudio(v.estudio.id, carpetaElegida(datos)))}
          >
            <SelectorCarpeta carpetas={carpetas} inicial={v.estudio.carpetaId} etiqueta="Carpeta" />
          </Dialogo>
        );
      case 'eliminar':
        return (
          <Dialogo
            titulo={`¿Eliminar «${v.estudio.nombre}»?`}
            accion="Eliminar"
            peligro
            alCerrar={cerrar}
            alAceptar={() => hacer(() => repo.eliminarEstudio(v.estudio.id))}
          >
            <p>Se eliminan todos sus capítulos. No se puede deshacer.</p>
          </Dialogo>
        );
    }
  }
}
