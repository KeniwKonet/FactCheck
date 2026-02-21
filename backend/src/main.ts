import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Security
  app.use(helmet());
  app.enableCors({
    origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
    credentials: true,
  });

  // Validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // API prefix
  app.setGlobalPrefix('api');

  // Swagger
  const config = new DocumentBuilder()
    .setTitle('FACTCHECK.COM API')
    .setDescription('Misinformation verification platform API')
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('verification', 'Fact-checking endpoints')
    .addTag('submissions', 'Public submission endpoints')
    .addTag('admin', 'Admin dashboard endpoints')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT || 4000;
  await app.listen(port);
  console.log(`
╔══════════════════════════════════════════╗
║  FACTCHECK.COM API                       ║
║  Running on http://localhost:${port}        ║
║  Docs at   http://localhost:${port}/api/docs║
╚══════════════════════════════════════════╝
  `);
}

bootstrap();
