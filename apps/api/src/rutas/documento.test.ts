import { describe, expect, it } from 'vitest';
import type { OpenAPIObject } from '@nestjs/swagger';
import { documentoDeRutas } from './documento.js';

const doc = (paths: object, schemas = {}) =>
  ({ openapi: '3.0.0', info: { title: '', version: '' }, paths, components: { schemas } }) as OpenAPIObject;

describe('documentoDeRutas', () => {
  it('publica método, ruta, parámetros, cuerpo y respuestas', () => {
    const texto = documentoDeRutas(
      doc(
        {
          '/api/cursos/{id}': {
            patch: {
              summary: 'Cambia un curso',
              tags: ['Cursos'],
              security: [{ sesion: [] }],
              parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
              requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/Curso' } } } },
              responses: { 204: { description: '' } },
            },
          },
        },
        { Curso: { properties: { nombre: { type: 'string' } }, required: ['nombre'] } },
      ),
    );
    expect(texto).toContain('| PATCH | `/api/cursos/{id}` | Cambia un curso | Sí |');
    expect(texto).toContain('| `id` | ruta | string | Sí |');
    expect(texto).toContain('| `nombre` | string | Sí |');
    expect(texto).toContain('**Respuesta 204**\n\nSin contenido.');
  });

  it('rechaza una ruta sin descripción', () => {
    expect(() => documentoDeRutas(doc({ '/api/x': { get: { responses: {} } } }))).toThrow('GET /api/x');
  });
});
