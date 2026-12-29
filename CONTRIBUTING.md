# Cómo trabajamos en este repositorio

Por ahora trabaja una sola persona. Estas reglas mantienen `develop` siempre funcionando y ya sirven para cuando se sume alguien más.

## Ramas

| Rama | Para qué sirve | Quién escribe en ella |
|---|---|---|
| `develop` | Rama principal de trabajo. Siempre debe compilar y pasar las pruebas. | Nadie directamente: solo entra por pull request. |
| `main` | Versión terminada. | Nadie directamente: solo recibe `develop` cuando todo está terminado. |
| `tipo/descripcion-corta` | Un cambio concreto. Sale de `develop` y vuelve a `develop`. | Quien hace el cambio. |

El tipo de la rama es el mismo de los commits: `feat`, `fix`, `docs`, `refactor`, `test` o `chore`.
Ejemplos: `feat/motor-de-analisis`, `fix/coronacion-en-tablet`.

## Paso a paso de un cambio

1. Actualiza `develop` y crea tu rama:
   ```
   git switch develop
   git pull
   git switch -c feat/mi-cambio
   ```
2. Haz commits pequeños (formato abajo).
3. Antes de subir, comprueba lo mismo que revisa el CI: `npm run verificar`.
4. Sube la rama y abre un pull request **hacia `develop`**. La plantilla aparece sola; complétala.
   ```
   git push -u origin feat/mi-cambio
   ```
5. Lee los cambios completos en la pestaña **Files changed** y espera a que el CI esté en verde.
6. Se integra con **Squash and merge** y se borra la rama.

Si `develop` avanzó mientras trabajabas, tráelo a tu rama con `git merge develop` y resuelve ahí los conflictos.

## Commits

Formato: `tipo: qué cambia`, en español y en presente. Ejemplo: `feat: agrega carpetas a la biblioteca`.

| Tipo | Cuándo |
|---|---|
| `feat` | Nueva funcionalidad |
| `fix` | Corrección de un error |
| `docs` | Documentación |
| `refactor` | Reorganizar código sin cambiar lo que hace |
| `test` | Pruebas |
| `chore` | Configuración o infraestructura |

## Rutas del API

**[RUTAS_API.md](RUTAS_API.md) siempre contiene todas las rutas del API.** Se genera desde el código; no se edita a mano.

Cuando agregues, cambies o quites una ruta:

1. Ponle `@ApiOperation({ summary: '...' })` al método del controlador. Sin descripción, el generador falla.
2. Ejecuta `npm run rutas`.
3. Incluye `RUTAS_API.md` en el mismo commit que la ruta.

Si se te olvida, el commit se rechaza en tu equipo y el CI falla en el pull request.

## Pasar `develop` a `main`

Solo cuando todo está terminado:

1. Abre un pull request de `develop` hacia `main`.
2. Intégralo con **Create a merge commit**, no con squash, para que las dos ramas no se separen.
3. Marca la versión: `git tag v1.0.0` y `git push origin v1.0.0`.

## Nunca

- `git push --force` sobre `develop` o `main`.
- Subir contraseñas, claves o archivos `.env`. Los nombres de las variables van en `.env.example`, sin valores reales.
- Integrar un pull request con el CI en rojo.

## Si se suma otra persona

Cada pull request lo revisa y lo aprueba quien no lo escribió.

## Licencia

El proyecto usa la licencia [GPL versión 3 o posterior](LICENSE). Lo que se aporte aquí se publica con esa misma licencia, y solo se pueden agregar librerías compatibles con ella.
