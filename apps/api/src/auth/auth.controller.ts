import {
  Controller,
  Get,
  Query,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import type { CookieOptions, Response, Request } from 'express';
import { ConfigService } from '@nestjs/config';

const COOKIE: CookieOptions = { httpOnly: true, secure: true, sameSite: 'lax' };
const MINUTE = 60 * 1000;

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Get('telegram')
  login(@Res() res: Response) {
    const { url, state, verifier } = this.auth.createTelegramLogin();

    res.cookie('tg_state', state, { ...COOKIE, maxAge: 10 * MINUTE });
    res.cookie('tg_verifier', verifier, { ...COOKIE, maxAge: 10 * MINUTE });
    res.redirect(url);
  }

  @Get('telegram/callback')
  async callback(
    @Req() req: Request,
    @Res() res: Response,
    @Query('code') code?: string,
    @Query('state') state?: string,
  ) {
    const { tg_state, tg_verifier } = req.cookies as Record<
      string,
      string | undefined
    >;

    res.clearCookie('tg_state', COOKIE);
    res.clearCookie('tg_verifier', COOKIE);

    if (!code || !state || !tg_verifier || state !== tg_state) {
      throw new UnauthorizedException('Login was not started in this browser');
    }

    const token = await this.auth.loginWithTelegram(code, tg_verifier);

    res.cookie('access_token', token, { ...COOKIE, maxAge: 15 * MINUTE });
    res.redirect(`${this.config.getOrThrow<string>('APP_URL')}/admin`);
  }
}
