import { Reflector } from '@nestjs/core';
import type { JwtPayload } from './auth.types';

export const Roles = Reflector.createDecorator<JwtPayload['role']>();
