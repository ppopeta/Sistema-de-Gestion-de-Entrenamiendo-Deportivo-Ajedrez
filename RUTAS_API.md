# Rutas del API

<!-- Archivo generado con "npm run rutas". No lo edites a mano: se sobrescribe. -->

Este archivo se genera desde el código y siempre contiene todas las rutas del API.
En desarrollo, el servidor está en `http://localhost:3000`.

| Método | Ruta | Qué hace | Requiere sesión |
|---|---|---|---|
| GET | `/api/salud` | Indica si el API está funcionando | No |

## Salud

### GET /api/salud

Indica si el API está funcionando

**Respuesta 200**

| Campo | Tipo | Obligatorio |
|---|---|---|
| `estado` | string | Sí |
