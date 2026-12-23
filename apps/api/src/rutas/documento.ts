import type { OpenAPIObject } from '@nestjs/swagger';

const METODOS = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head'] as const;

interface Esquema {
  $ref?: string;
  type?: string | string[];
  format?: string;
  enum?: unknown[];
  items?: Esquema;
  properties?: Record<string, Esquema>;
  required?: string[];
}

interface ConContenido {
  description?: string;
  content?: Record<string, { schema?: Esquema }>;
}

interface Operacion {
  summary?: string;
  tags?: string[];
  security?: unknown[];
  parameters?: { name: string; in: string; required?: boolean; schema?: Esquema }[];
  requestBody?: ConContenido;
  responses?: Record<string, ConContenido>;
}

const LUGARES: Record<string, string> = { path: 'ruta', query: 'consulta', header: 'encabezado', cookie: 'cookie' };

/** Convierte el documento OpenAPI del servidor en el contenido de RUTAS_API.md. */
export function documentoDeRutas(doc: OpenAPIObject): string {
  const esquemas = (doc.components?.schemas ?? {}) as Record<string, Esquema>;
  const rutas = Object.entries(doc.paths)
    .flatMap(([ruta, item]) =>
      METODOS.flatMap((metodo) => {
        const op = (item as Record<string, unknown>)[metodo] as Operacion | undefined;
        return op ? [{ ruta, metodo: metodo.toUpperCase(), op, modulo: op.tags?.[0] ?? 'General' }] : [];
      }),
    )
    .sort(
      (a, b) =>
        comparar(a.modulo, b.modulo) || comparar(a.ruta, b.ruta) || comparar(a.metodo, b.metodo),
    );

  const sinDescripcion = rutas.filter((r) => !r.op.summary?.trim());
  if (sinDescripcion.length > 0) {
    const lista = sinDescripcion.map((r) => `  - ${r.metodo} ${r.ruta}`).join('\n');
    throw new Error(`Estas rutas necesitan @ApiOperation({ summary: '...' }):\n${lista}`);
  }

  const lineas = [
    '# Rutas del API',
    '',
    '<!-- Archivo generado con "npm run rutas". No lo edites a mano: se sobrescribe. -->',
    '',
    'Este archivo se genera desde el código y siempre contiene todas las rutas del API.',
    'En desarrollo, el servidor está en `http://localhost:3000`.',
    '',
    '| Método | Ruta | Qué hace | Requiere sesión |',
    '|---|---|---|---|',
    ...rutas.map(
      ({ metodo, ruta, op }) => `| ${metodo} | \`${ruta}\` | ${celda(op.summary!)} | ${op.security?.length ? 'Sí' : 'No'} |`,
    ),
  ];

  let modulo = '';
  for (const r of rutas) {
    if (r.modulo !== modulo) {
      modulo = r.modulo;
      lineas.push('', `## ${modulo}`);
    }
    lineas.push('', `### ${r.metodo} ${r.ruta}`, '', r.op.summary!);
    if (r.op.parameters?.length) {
      lineas.push('', '| Parámetro | Va en | Tipo | Obligatorio |', '|---|---|---|---|');
      for (const p of r.op.parameters) {
        lineas.push(
          `| \`${p.name}\` | ${LUGARES[p.in] ?? p.in} | ${celda(tipo(p.schema))} | ${p.required ? 'Sí' : 'No'} |`,
        );
      }
    }
    if (r.op.requestBody) lineas.push('', '**Cuerpo**', ...cuerpo(r.op.requestBody, esquemas));
    for (const [codigo, respuesta] of Object.entries(r.op.responses ?? {})) {
      lineas.push('', `**Respuesta ${codigo}**`, ...cuerpo(respuesta, esquemas));
    }
  }
  return lineas.join('\n') + '\n';
}

function cuerpo(contenido: ConContenido, esquemas: Record<string, Esquema>): string[] {
  const lineas: string[] = [];
  if (contenido.description) lineas.push('', contenido.description);
  const esquema = Object.values(contenido.content ?? {})[0]?.schema;
  if (!esquema) return lineas.length ? lineas : ['', 'Sin contenido.'];

  const nombre = nombreDe(esquema) ?? nombreDe(esquema.items);
  const propiedades = (nombre ? esquemas[nombre] : esquema)?.properties;
  if (!propiedades) return [...lineas, '', `Tipo: ${tipo(esquema)}`];

  const obligatorios = (nombre ? esquemas[nombre] : esquema)?.required ?? [];
  if (esquema.items) lineas.push('', 'Lista de elementos con:');
  lineas.push('', '| Campo | Tipo | Obligatorio |', '|---|---|---|');
  for (const [campo, e] of Object.entries(propiedades)) {
    lineas.push(`| \`${campo}\` | ${celda(tipo(e))} | ${obligatorios.includes(campo) ? 'Sí' : 'No'} |`);
  }
  return lineas;
}

function tipo(e: Esquema | undefined): string {
  if (!e) return 'cualquiera';
  if (e.enum) return e.enum.map((v) => `\`${String(v)}\``).join(' o ');
  if (e.type === 'array') return `lista de ${tipo(e.items)}`;
  const base = nombreDe(e) ?? (Array.isArray(e.type) ? e.type.join(' o ') : e.type) ?? 'cualquiera';
  return e.format ? `${base} (${e.format})` : base;
}

const nombreDe = (e: Esquema | undefined) => e?.$ref?.split('/').pop();
const celda = (texto: string) => texto.replaceAll('|', '\\|').replaceAll('\n', ' ');
const comparar = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
