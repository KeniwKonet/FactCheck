/**
 * FACTCHECK.COM — Background Worker
 * Runs BullMQ job processing separately from the API server
 */

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  console.log('🔧 FACTCHECK.COM Worker running — processing background jobs');

  // Keep the process alive
  process.on('SIGTERM', async () => {
    console.log('Worker shutting down...');
    await app.close();
    process.exit(0);
  });
}

bootstrap();
