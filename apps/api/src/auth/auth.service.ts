import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { JwtPayload } from './auth.types';

const TELEGRAM = 'https://oauth.telegram.org';

const TELEGRAM_KEYS = createRemoteJWKSet(
  new URL('https://oauth.telegram.org/.well-known/jwks.json'),
);

@Injectable()
export class AuthService {
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly redirectUri: string;

  constructor(
    config: ConfigService,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {
    this.clientId = config.getOrThrow<string>('TELEGRAM_CLIENT_ID');
    this.clientSecret = config.getOrThrow<string>('TELEGRAM_CLIENT_SECRET');
    this.redirectUri = `${config.getOrThrow<string>('APP_URL')}/api/auth/telegram/callback`;
  }

  createTelegramLogin() {
    const state = randomBytes(32).toString('base64url');
    const verifier = randomBytes(32).toString('base64url');
    const challenge = createHash('sha256').update(verifier).digest('base64url');

    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: this.redirectUri,
      response_type: 'code',
      scope: 'openid profile',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    });

    return { url: `${TELEGRAM}/auth?${params}`, state, verifier };
  }

  async loginWithTelegram(code: string, verifier: string): Promise<string> {
    const idToken = await this.exchangeCode(code, verifier);
    const telegramId = await this.verifyIdToken(idToken);

    const user = await this.prisma.client.user.upsert({
      where: { telegramId },
      create: { telegramId },
      update: {},
      select: { id: true, role: true },
    });

    const payload: JwtPayload = { sub: user.id, role: user.role };
    return this.jwt.signAsync(payload);
  }

  private async exchangeCode(code: string, verifier: string): Promise<string> {
    const credentials = Buffer.from(
      `${this.clientId}:${this.clientSecret}`,
    ).toString('base64');

    const res = await fetch(`${TELEGRAM}/token`, {
      method: 'POST',
      headers: { Authorization: `Basic ${credentials}` },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: this.redirectUri,
        client_id: this.clientId,
        code_verifier: verifier,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new UnauthorizedException('Telegram rejected the code');

    const { id_token } = (await res.json()) as { id_token?: string };
    if (!id_token) throw new UnauthorizedException('No id_token');
    return id_token;
  }

  private async verifyIdToken(idToken: string): Promise<bigint> {
    try {
      const { payload } = await jwtVerify(idToken, TELEGRAM_KEYS, {
        issuer: TELEGRAM,
        audience: this.clientId,
      });
      return BigInt(payload.id as number);
    } catch {
      throw new UnauthorizedException('Invalid id_token');
    }
  }
}
