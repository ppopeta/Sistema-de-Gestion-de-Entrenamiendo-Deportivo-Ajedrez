import { nodo, RAIZ, sanEnEspanol, simboloNag, textoDe, type Arbol, type Nodo } from '@ajedrez/nucleo';
import { Fragment, memo, useEffect, useRef, type ReactNode } from 'react';

interface Props {
  arbol: Arbol;
  actual: string;
  alElegir: (id: string) => void;
}

/** La lista se dibuja solo cuando cambia el árbol; moverse por ella solo cambia cuál jugada está marcada. */
export function ListaJugadas({ arbol, actual, alElegir }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const lista = ref.current!;
    const marcada = lista.querySelector(`[data-nodo="${actual}"]`);
    marcada?.setAttribute('aria-current', 'true');
    // Desplaza solo la lista: scrollIntoView movería también la página y escondería el tablero.
    const caja = lista.getBoundingClientRect();
    const jugada = marcada?.getBoundingClientRect() ?? { top: caja.top, bottom: caja.top };
    if (!marcada) lista.scrollTop = 0;
    else if (jugada.top < caja.top || jugada.bottom > caja.bottom) {
      lista.scrollTop += jugada.top - caja.top - caja.height / 2;
    }
    return () => marcada?.removeAttribute('aria-current');
  }, [actual, arbol]);

  return (
    <div
      ref={ref}
      className="jugadas"
      onClick={(e) => {
        const id = (e.target as Element).closest<HTMLElement>('[data-nodo]')?.dataset.nodo;
        if (id) alElegir(id);
      }}
    >
      <Contenido arbol={arbol} />
    </div>
  );
}

const Contenido = memo(function Contenido({ arbol }: { arbol: Arbol }) {
  const inicial = textoDe(nodo(arbol, RAIZ).comentarios);
  if (nodo(arbol, RAIZ).hijos.length === 0 && !inicial) {
    return <p className="ayuda">Mueve una pieza en el tablero para empezar.</p>;
  }
  return (
    <>
      {inicial && <p className="comentario">{inicial}</p>}
      <Linea arbol={arbol} primera={nodo(arbol, RAIZ).hijos[0]} principal />
    </>
  );
});

/** Una línea completa. Avanza con un ciclo y solo se anida al entrar en una variante. */
function Linea({ arbol, primera, principal = false }: { arbol: Arbol; primera?: string; principal?: boolean }) {
  const partes: ReactNode[] = [];
  let conNumero = true;
  for (let id = primera; id; id = nodo(arbol, id).hijos[0]) {
    const n = nodo(arbol, id);
    const previo = textoDe(n.comentariosPrevios);
    const texto = textoDe(n.comentarios);
    // Las variantes de una jugada cuelgan de su padre, así que se muestran junto a la primera de la línea principal.
    const hermanas = nodo(arbol, n.padre!).hijos;
    const variantes = hermanas[0] === id ? hermanas.slice(1) : [];
    partes.push(
      <Fragment key={id}>
        {previo && <Comentario texto={previo} aparte={principal} />}
        <Jugada n={n} conNumero={conNumero || n.ply % 2 === 1} />{' '}
        {texto && <Comentario texto={texto} aparte={principal} />}
        {variantes.map((v) => (
          <div key={v} className="variante">
            <Linea arbol={arbol} primera={v} />
          </div>
        ))}
      </Fragment>,
    );
    conNumero = texto !== '' || variantes.length > 0;
  }
  return partes;
}

function Jugada({ n, conNumero }: { n: Nodo; conNumero: boolean }) {
  // ply cuenta después de jugar: impar es jugada de blancas.
  const numero = `${Math.ceil(n.ply / 2)}${n.ply % 2 === 1 ? '.' : '...'}`;
  return (
    <button className="jugada" data-nodo={n.id}>
      {conNumero && <span className="numero">{numero}</span>}
      {sanEnEspanol(n.san)}
      {n.nags.map(simboloNag).join(' ')}
    </button>
  );
}

const Comentario = ({ texto, aparte }: { texto: string; aparte: boolean }) =>
  aparte ? <p className="comentario">{texto}</p> : <span className="comentario-linea">{texto} </span>;
