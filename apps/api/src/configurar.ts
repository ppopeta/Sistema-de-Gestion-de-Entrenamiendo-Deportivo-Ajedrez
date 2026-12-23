import type { INestApplication } from '@nestjs/common';

export const PREFIJO = 'api';

/** Configuración común al servidor y al generador de rutas, para que publiquen lo mismo. */
export function configurar(app: INestApplication): void {
  app.setGlobalPrefix(PREFIJO);
}
