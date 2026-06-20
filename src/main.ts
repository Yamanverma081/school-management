import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  // Global input validation. The cross-cutting enforcement pipeline
  // (Identity -> Authorization -> Isolation_Guard -> Audit) is wired as
  // global guards/interceptors inside EnforcementModule so every channel
  // (web, mobile, sync, gateway callback) inherits it.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  Logger.log(
    `multi-tenant-school-management listening on port ${port}`,
    'Bootstrap',
  );
}

void bootstrap();
