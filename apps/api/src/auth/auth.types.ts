import type { Request } from 'express';

export type JwtPayload = { sub: string; role: 'USER' | 'ADMIN' };
export type AuthRequest = Request & { user?: JwtPayload };
