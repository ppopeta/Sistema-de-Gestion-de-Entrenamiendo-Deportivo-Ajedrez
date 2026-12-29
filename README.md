# Sistema de gestión de entrenamiento de ajedrez

Para empezar necesitas Node 24.

```
npm install
npm run dev
```

La web queda en http://localhost:5173 y el API en http://localhost:3000/api.

| Comando | Qué hace |
|---|---|
| `npm run dev` | Levanta la web y el API a la vez |
| `npm run rutas` | Actualiza [RUTAS_API.md](RUTAS_API.md) |
| `npm run verificar` | Estilo, tipos, pruebas, compilación y rutas del API, igual que el CI |

- [Cómo trabajamos con git](CONTRIBUTING.md)
- [Rutas del API](RUTAS_API.md)

## Licencia

Este programa es software libre: puedes usarlo, modificarlo y distribuirlo según la [GNU General Public License](LICENSE), versión 3 o cualquier versión posterior. Se ofrece sin ninguna garantía.

Usa [chessground](https://github.com/lichess-org/chessground) y [chessops](https://github.com/niklasf/chessops), que tienen la misma licencia.
