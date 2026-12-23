import 'reflect-metadata';
import { readFile, writeFile } from 'node:fs/promises';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from '../app.module.js';
import { configurar } from '../configurar.js';
import { documentoDeRutas } from './documento.js';

const archivo = new URL('../../../../RUTAS_API.md', import.meta.url);

try {
  // preview: lee las rutas sin crear los servicios, así no hace falta la base de datos.
  const app = await NestFactory.create(AppModule, { logger: ['error'], preview: true, abortOnError: false });
  configurar(app);
  const nuevo = documentoDeRutas(SwaggerModule.createDocument(app, new DocumentBuilder().build()));

  if (process.argv.includes('--comprobar')) {
    const actual = await readFile(archivo, 'utf8').catch(() => '');
    if (actual.replaceAll('\r\n', '\n') !== nuevo) {
      throw new Error('RUTAS_API.md no coincide con las rutas del código. Ejecuta "npm run rutas" e incluye el archivo en tu commit.');
    }
    console.log('RUTAS_API.md está al día.');
  } else {
    await writeFile(archivo, nuevo);
    console.log('RUTAS_API.md actualizado.');
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
