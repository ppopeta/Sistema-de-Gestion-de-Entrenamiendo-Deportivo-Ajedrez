import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/space-grotesk/wght.css';
import 'chessground/assets/chessground.base.css';
import 'chessground/assets/chessground.brown.css';
import 'chessground/assets/chessground.cburnett.css';
import './estilos.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import { PaginaBiblioteca } from './biblioteca/PaginaBiblioteca';
import { RepositorioIndexedDB } from './biblioteca/repositorioIndexedDB';
import { ContextoRepositorio } from './biblioteca/useBiblioteca';
import { PaginaEstudio } from './estudio/PaginaEstudio';

const repositorio = new RepositorioIndexedDB();
const rutas = createBrowserRouter([
  { path: '/', element: <PaginaBiblioteca /> },
  { path: '/estudios/:id', element: <PaginaEstudio /> },
  { path: '*', element: <Navigate to="/" replace /> },
]);

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <ContextoRepositorio value={repositorio}>
      <RouterProvider router={rutas} />
    </ContextoRepositorio>
  </StrictMode>,
);
