import { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';

export function setupApp(app: INestApplication) {
  app.use(cookieParser());
}
