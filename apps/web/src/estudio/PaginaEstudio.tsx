import { ErrorPgn } from '@ajedrez/nucleo';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useRepositorio } from '../biblioteca/useBiblioteca';
import { crearEditor, type TiendaEditor } from './editor';
import { VistaEstudio } from './VistaEstudio';

type Carga = { id: string } & ({ editor: TiendaEditor } | { mensaje: string });

export function PaginaEstudio() {
  const id = useParams().id!;
  const repo = useRepositorio();
  const [carga, setCarga] = useState<Carga>();

  useEffect(() => {
    let vigente = true;
    repo
      .abrirEstudio(id)
      .then((estudio): Carga =>
        estudio ? { id, editor: crearEditor(estudio, repo) } : { id, mensaje: 'Este estudio ya no existe en este dispositivo.' },
      )
      .catch((error): Carga => {
        console.error(error);
        return { id, mensaje: error instanceof ErrorPgn ? error.message : 'No se pudo abrir el estudio.' };
      })
      .then((c) => vigente && setCarga(c));
    return () => {
      vigente = false;
    };
  }, [id, repo]);

  if (carga?.id !== id) return null;
  if ('editor' in carga) return <VistaEstudio key={id} id={id} editor={carga.editor} />;
  return (
    <main className="pagina">
      <p className="mensaje error">{carga.mensaje}</p>
      <Link to="/">Volver a la biblioteca</Link>
    </main>
  );
}
