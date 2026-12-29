import { useEffect, useRef, type ReactNode } from 'react';

interface Props {
  titulo: string;
  accion: string;
  peligro?: boolean;
  children?: ReactNode;
  /** Si lanza un error, el diálogo sigue abierto y lo muestra quien lo usa. */
  alAceptar: (datos: FormData) => void;
  alCerrar: () => void;
}

/** Ventana con un formulario. Escape y «Cancelar» la cierran sin aplicar nada. */
export function Dialogo({ titulo, accion, peligro, children, alAceptar, alCerrar }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialogo = ref.current!;
    dialogo.showModal();
    return () => dialogo.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={titulo}
      onCancel={(e) => {
        e.preventDefault();
        alCerrar();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          alAceptar(new FormData(e.currentTarget));
        }}
      >
        <h2>{titulo}</h2>
        {children}
        <div className="acciones">
          <button type="button" className="boton discreto" onClick={alCerrar}>
            Cancelar
          </button>
          <button type="submit" className={`boton ${peligro ? 'peligro' : 'primario'}`}>
            {accion}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function DialogoNombre(props: {
  titulo: string;
  accion: string;
  inicial?: string;
  alAceptar: (nombre: string) => void;
  alCerrar: () => void;
}) {
  return (
    <Dialogo
      titulo={props.titulo}
      accion={props.accion}
      alCerrar={props.alCerrar}
      alAceptar={(datos) => {
        const nombre = String(datos.get('nombre')).trim();
        if (nombre) props.alAceptar(nombre);
      }}
    >
      <CampoNombre inicial={props.inicial} />
    </Dialogo>
  );
}

export function CampoNombre({ inicial }: { inicial?: string }) {
  return (
    <label className="campo">
      Nombre
      <input
        name="nombre"
        required
        pattern=".*\S.*"
        title="Escribe un nombre"
        maxLength={200}
        defaultValue={inicial}
        autoFocus
        autoComplete="off"
        onFocus={(e) => e.currentTarget.select()}
      />
    </label>
  );
}
