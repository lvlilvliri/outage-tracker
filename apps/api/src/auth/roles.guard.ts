import {
  CanActivate,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ExecutionContext } from '@nestjs/common/interfaces/features/execution-context.interface.js';
import { Reflector } from '@nestjs/core';
import { Roles } from './roles.decorator';
import type { AuthRequest } from './auth.types';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const role = this.reflector.getAllAndOverride(Roles, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!role) return true;

    const userRole = context.switchToHttp().getRequest<AuthRequest>()
      .user?.role;

    if (!userRole) throw new UnauthorizedException();

    if (role !== userRole) throw new ForbiddenException();

    return true;
  }
}
