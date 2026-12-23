import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configurar } from './configurar.js';

const app = await NestFactory.create(AppModule);
configurar(app);
app.enableShutdownHooks();
await app.listen(process.env.PORT ?? 3000);
