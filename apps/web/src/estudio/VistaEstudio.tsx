import {
  alternarNag, conTexto, eliminar, escribirPgn, inicioDeVariante, nodo, nombreDeCapitulo, ponerFormas,
  ponerTexto, promover, RAIZ, sanEnEspanol, simboloNag, textoDe,
} from '@ajedrez/nucleo';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useStore } from 'zustand';
import { rutaDeCarpeta } from '../biblioteca/repositorio';
import { useBiblioteca, useRepositorio } from '../biblioteca/useBiblioteca';
import { descargarPgn } from '../comun/archivos';
import { Conexion } from '../comun/Conexion';
import { Dialogo, DialogoNombre } from '../comun/Dialogo';
import { arbolActual, type TiendaEditor } from './editor';
import { ListaJugadas } from './ListaJugadas';
import { Tablero } from './Tablero';

const CALIDAD = [1, 2, 3, 4, 5, 6];
type Ventana = 'renombrar' | 'nuevoCapitulo' | 'renombrarCapitulo' | 'eliminarCapitulo';

export function VistaEstudio({ id, editor }: { id: string; editor: TiendaEditor }) {
  const e = useStore(editor);
  const repo = useRepositorio();
  const navegar = useNavigate();
  const esCopia = (useLocation().state as { copia?: boolean } | null)?.copia;
  const { biblioteca } = useBiblioteca();
  const [orientacion, setOrientacion] = useState<'white' | 'black'>('white');
  const [ventana, setVentana] = useState<Ventana>();

  const ficha = biblioteca?.estudios.find((x) => x.id === id);
  const nombre = ficha?.nombre ?? '';
  const arbol = arbolActual(e);
  const actual = nodo(arbol, e.nodoId);
  const variante = inicioDeVariante(arbol, actual.id);
  const capitulo = e.capitulos[e.indice]!;
  const cerrar = () => setVentana(undefined);

  // El estudio cambió en otra pestaña: se sigue trabajando en la copia.
  useEffect(() => {
    if (e.copiaId && e.guardado === 'guardado') void navegar(`/estudios/${e.copiaId}`, { replace: true, state: { copia: true } });
  }, [e.copiaId, e.guardado, navegar]);

  useEffect(() => {
    const teclas = (ev: KeyboardEvent) => {
      const destino = ev.target as Element;
      if (destino.closest('input, textarea, select, dialog, [role="dialog"]')) return;
      const s = editor.getState();
      const tecla = ev.key.toLowerCase();
      const accion =
        ev.ctrlKey || ev.metaKey
          ? { z: ev.shiftKey ? s.rehacer : s.deshacer, y: s.rehacer }[tecla]
          : { arrowleft: s.atras, arrowright: s.adelante, arrowup: s.inicio, arrowdown: s.fin }[tecla];
      if (!accion) return;
      ev.preventDefault();
      accion();
    };
    const salir = (ev: BeforeUnloadEvent) => {
      if (editor.getState().guardado !== 'guardado') ev.preventDefault();
    };
    addEventListener('keydown', teclas);
    addEventListener('beforeunload', salir);
    return () => {
      removeEventListener('keydown', teclas);
      removeEventListener('beforeunload', salir);
    };
  }, [editor]);

  return (
    <>
      <header className="barra">
        <Link to="/" className="volver" aria-label="Volver a la biblioteca">
          <Icono d="M15 5l-7 7 7 7" />
        </Link>
        <div className="titulo">
          <span>{['Biblioteca', ...rutaDeCarpeta(biblioteca?.carpetas ?? [], ficha?.carpetaId ?? null)].join(' › ')}</span>
          <h1>{nombre}</h1>
        </div>
        <Conexion />
        {e.guardado === 'error' ? (
          <span className="pastilla error" role="alert">
            No se pudo guardar <button className="enlace" onClick={e.reintentar}>Reintentar</button>
          </span>
        ) : (
          <span className="guardado">{e.guardado === 'guardado' ? '✓ Guardado en este dispositivo' : 'Guardando…'}</span>
        )}
        <button className="boton" onClick={() => setVentana('renombrar')}>
          Renombrar
        </button>
        <button className="boton" onClick={() => descargarPgn(nombre, escribirPgn(e.capitulos))}>
          Exportar PGN
        </button>
      </header>

      <main className="pagina columnas estudio-abierto">
        <section className="zona-tablero" aria-label="Tablero">
          {esCopia && (
            <p className="mensaje aviso">
              Este estudio cambió en otra pestaña. Lo que hiciste aquí quedó en esta copia y el otro se conserva igual.
            </p>
          )}
          <Tablero
            fen={actual.fen}
            trayecto={actual.trayecto}
            comentarios={actual.comentarios}
            orientacion={orientacion}
            alJugar={e.jugar}
            alDibujar={(f) => e.editar((a) => ponerFormas(a, e.nodoId, f))}
          />
          <div className="acciones">
            <button className="boton icono" aria-label="Inicio" onClick={e.inicio}><Icono d="M6 5v14M18 5l-8 7 8 7" /></button>
            <button className="boton icono" aria-label="Atrás" onClick={e.atras}><Icono d="M15 5l-7 7 7 7" /></button>
            <button className="boton icono" aria-label="Adelante" onClick={e.adelante}><Icono d="M9 5l7 7-7 7" /></button>
            <button className="boton icono" aria-label="Fin" onClick={e.fin}><Icono d="M18 5v14M6 5l8 7-8 7" /></button>
            <button className="boton" onClick={() => setOrientacion(orientacion === 'white' ? 'black' : 'white')}>
              Girar tablero
            </button>
            <button className="boton" disabled={e.pasado.length === 0} onClick={e.deshacer}>Deshacer</button>
            <button className="boton" disabled={e.futuro.length === 0} onClick={e.rehacer}>Rehacer</button>
          </div>
          <p className="ayuda">
            Con mouse, clic derecho y arrastre dibuja flechas; Shift o Ctrl (rojo), Alt (azul) o ambas (amarillo) cambian el
            color. Las flechas del teclado recorren las jugadas.
          </p>
        </section>

        <section className="zona-jugadas" aria-label="Jugadas">
          <div className="panel sin-relleno">
            <div className="capitulos" role="tablist" aria-label="Capítulos">
              {e.capitulos.map((c, i) => (
                <button key={i} role="tab" aria-selected={i === e.indice} onClick={() => e.elegirCapitulo(i)}>
                  {i + 1}. {nombreDeCapitulo(c, i)}
                </button>
              ))}
              <button aria-label="Nuevo capítulo" onClick={() => setVentana('nuevoCapitulo')}>+</button>
            </div>
            <ListaJugadas key={e.indice} arbol={arbol} actual={e.nodoId} alElegir={e.ir} />
            <div className="acciones pie">
              <button className="boton pequeno" disabled={!variante} onClick={() => e.editar((a) => promover(a, e.nodoId))}>
                Promover variante
              </button>
              <button className="boton pequeno rojo" disabled={!variante} onClick={() => e.editar((a) => eliminar(a, variante!))}>
                Eliminar variante
              </button>
              <button
                className="boton pequeno rojo"
                disabled={actual.id === RAIZ}
                onClick={() => e.editar((a) => eliminar(a, e.nodoId))}
              >
                Borrar desde aquí
              </button>
            </div>
          </div>

          <CampoComentario
            key={`${e.indice}/${e.nodoId}`}
            titulo={actual.id === RAIZ ? 'Comentario inicial' : `Comentario en ${sanEnEspanol(actual.san)}`}
            guardado={textoDe(actual.comentarios)}
            alCambiar={(texto) => e.editar((a) => ponerTexto(a, e.nodoId, texto), `texto/${e.indice}/${e.nodoId}`)}
          />
          <div className="acciones" role="group" aria-label="Símbolo de la jugada">
            {CALIDAD.map((nag) => (
              <button
                key={nag}
                className="boton simbolo"
                disabled={actual.id === RAIZ}
                aria-pressed={actual.nags.includes(nag)}
                onClick={() => e.editar((a) => alternarNag(a, e.nodoId, nag))}
              >
                {simboloNag(nag)}
              </button>
            ))}
          </div>
          <div className="acciones">
            <button className="enlace" onClick={() => setVentana('renombrarCapitulo')}>Renombrar capítulo</button>
            <button className="enlace rojo" disabled={e.capitulos.length < 2} onClick={() => setVentana('eliminarCapitulo')}>
              Eliminar capítulo
            </button>
          </div>
        </section>
      </main>

      {ventana === 'renombrar' && (
        <DialogoNombre
          titulo="Renombrar estudio"
          accion="Guardar"
          inicial={nombre}
          alCerrar={cerrar}
          alAceptar={(n) => void repo.renombrarEstudio(id, n).then(cerrar)}
        />
      )}
      {ventana === 'nuevoCapitulo' && (
        <DialogoNombre
          titulo="Nuevo capítulo"
          accion="Crear"
          inicial={`Capítulo ${e.capitulos.length + 1}`}
          alCerrar={cerrar}
          alAceptar={(n) => {
            e.agregarCapitulo(n);
            cerrar();
          }}
        />
      )}
      {ventana === 'renombrarCapitulo' && (
        <DialogoNombre
          titulo="Renombrar capítulo"
          accion="Guardar"
          inicial={nombreDeCapitulo(capitulo, e.indice)}
          alCerrar={cerrar}
          alAceptar={(n) => {
            e.renombrarCapitulo(n);
            cerrar();
          }}
        />
      )}
      {ventana === 'eliminarCapitulo' && (
        <Dialogo
          titulo={`¿Eliminar «${nombreDeCapitulo(capitulo, e.indice)}»?`}
          accion="Eliminar"
          peligro
          alCerrar={cerrar}
          alAceptar={() => {
            e.eliminarCapitulo();
            cerrar();
          }}
        >
          <p>Puedes recuperarlo con «Deshacer» mientras el estudio siga abierto.</p>
        </Dialogo>
      )}
    </>
  );
}

function CampoComentario(props: { titulo: string; guardado: string; alCambiar: (texto: string) => void }) {
  const [borrador, setBorrador] = useState(props.guardado);
  // El PGN recorta espacios al final; el borrador los conserva mientras se escribe. Si el texto
  // guardado cambió por otra vía (deshacer), manda el guardado.
  const vigente = textoDe(conTexto([], borrador)) === props.guardado ? borrador : props.guardado;
  return (
    <label className="campo">
      {props.titulo}
      <textarea
        rows={3}
        value={vigente}
        onChange={(ev) => {
          setBorrador(ev.target.value);
          props.alCambiar(ev.target.value);
        }}
      />
    </label>
  );
}

const Icono = ({ d }: { d: string }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d={d} />
  </svg>
);
