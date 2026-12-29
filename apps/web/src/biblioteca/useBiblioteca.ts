import { createContext, useContext, useEffect, useState } from 'react';
import type { Biblioteca, RepositorioBiblioteca } from './repositorio';

export const ContextoRepositorio = createContext<RepositorioBiblioteca | null>(null);

export function useRepositorio(): RepositorioBiblioteca {
  const repositorio = useContext(ContextoRepositorio);
  if (!repositorio) throw new Error('Falta ContextoRepositorio');
  return repositorio;
}

/** La biblioteca, siempre al día. Es undefined mientras carga. */
export function useBiblioteca(): { biblioteca?: Biblioteca; fallo: boolean } {
  const repositorio = useRepositorio();
  const [biblioteca, setBiblioteca] = useState<Biblioteca>();
  const [fallo, setFallo] = useState(false);
  useEffect(
    () =>
      repositorio.observar(setBiblioteca, (error) => {
        console.error('No se pudo leer la biblioteca', error);
        setFallo(true);
      }),
    [repositorio],
  );
  return { biblioteca, fallo };
}
