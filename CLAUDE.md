# Reglas del proyecto

Sistema de entrenamiento de ajedrez. Todo (código, commits, interfaz) va en español.

- Las reglas de git están en `CONTRIBUTING.md`. Los cambios salen de `develop` en una rama `tipo/descripcion` y vuelven por pull request a `develop`. Nunca se escribe directo en `develop` ni en `main`.
- Los pull requests usan `.github/PULL_REQUEST_TEMPLATE.md`.
- Todo cambio en una ruta del API actualiza `RUTAS_API.md` en el mismo commit, con `npm run rutas`. No se edita a mano.
- Antes de dar un cambio por terminado: `npm run verificar`.

## Estructura

- `apps/web`: PWA en React. Las pantallas usan el contrato `RepositorioBiblioteca`, nunca IndexedDB directamente.
- `apps/api`: API en NestJS, un módulo por carpeta.
- `packages/nucleo`: reglas de ajedrez, árbol de variantes y PGN. TypeScript puro, sin React ni navegador.
