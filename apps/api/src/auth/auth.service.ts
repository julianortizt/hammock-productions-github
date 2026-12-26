import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { and, eq, gt, inArray, isNull, or, sql } from 'drizzle-orm';
import {
  authTokens,
  auditLogs,
  organizations,
  permissions,
  rolePermissions,
  roles,
  sessions,
  userRoles,
  users,
  type Database,
} from '@hammock/db';
import { hashPassword, randomToken, sha256, verifyPassword } from '@hammock/security';
import { DB } from '../database/database.service';
import { CryptoService } from '../common/crypto.service';
import { MailService } from '../common/mail.service';
import { generateTotpSecret, totpUri, verifyTotp } from '../common/totp';
import type { AuthenticatedUser } from '../common/auth.types';
import type {
  LoginDto,
  MfaDisableDto,
  MfaEnableDto,
  PasswordResetConfirmDto,
  PasswordResetRequestDto,
} from './auth.dto';

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly crypto: CryptoService,
    private readonly mail: MailService,
  ) {}

  private defaultOrgSlug(): string {
    return this.config.get<string>('DEFAULT_ORG_SLUG') ?? 'cumbre';
  }

  async loadUser(userId: string, orgId: string): Promise<AuthenticatedUser> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.id, userId), eq(users.orgId, orgId)))
      .limit(1);
    if (!user || user.status !== 'active') {
      throw new UnauthorizedException('Usuario no disponible');
    }

    const assignments = await this.db
      .select({ roleId: userRoles.roleId, artistId: userRoles.artistId })
      .from(userRoles)
      .where(eq(userRoles.userId, userId));

    const roleIds = [...new Set(assignments.map((a) => a.roleId))];
    let roleKeys: string[] = [];
    let permKeys: string[] = [];
    if (roleIds.length > 0) {
      const roleRows = await this.db
        .select({ key: roles.key })
        .from(roles)
        .where(inArray(roles.id, roleIds));
      roleKeys = roleRows.map((r) => r.key);

      const permRows = await this.db
        .select({ key: permissions.key })
        .from(rolePermissions)
        .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
        .where(inArray(rolePermissions.roleId, roleIds));
      permKeys = [...new Set(permRows.map((p) => p.key))];
    }

    const artistIds = [...new Set(assignments.map((a) => a.artistId).filter((id): id is string => Boolean(id)))];
    const orgWide = assignments.some((a) => a.artistId === null);
    const isSuperadmin = permKeys.includes('platform:admin');

    return {
      userId: user.id,
      orgId: user.orgId,
      email: user.email,
      fullName: user.fullName,
      roles: roleKeys,
      permissions: permKeys,
      artistIds,
      orgWide: orgWide || isSuperadmin,
      isSuperadmin,
    };
  }

  async login(dto: LoginDto, ip?: string, userAgent?: string) {
    const slug = dto.orgSlug ?? this.defaultOrgSlug();
    const [org] = await this.db.select().from(organizations).where(eq(organizations.slug, slug)).limit(1);
    if (!org) throw new UnauthorizedException('Credenciales inválidas');

    const email = dto.email.trim().toLowerCase();
    const [user] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.orgId, org.id), eq(users.email, email)))
      .limit(1);

    if (!user) {
      throw new UnauthorizedException('Credenciales inválidas');
    }
    if (user.status !== 'active') {
      throw new UnauthorizedException('Usuario suspendido o inactivo');
    }
    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      throw new UnauthorizedException('Cuenta temporalmente bloqueada por intentos fallidos. Intente más tarde.');
    }

    const validPassword = await verifyPassword(dto.password, user.passwordHash);
    if (!validPassword) {
      await this.registerFailedAttempt(user.id, user.failedLoginAttempts);
      throw new UnauthorizedException('Credenciales inválidas');
    }

    if (user.mfaEnabled) {
      if (!dto.mfaCode) {
        return { mfaRequired: true as const };
      }
      if (!user.mfaSecretEnc) {
        throw new UnauthorizedException('MFA mal configurado. Contacte al administrador.');
      }
      const secret = this.crypto.decryptSerialized(user.mfaSecretEnc);
      if (!verifyTotp(secret, dto.mfaCode)) {
        await this.registerFailedAttempt(user.id, user.failedLoginAttempts);
        throw new UnauthorizedException('Código MFA inválido');
      }
    }

    await this.db
      .update(users)
      .set({ failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() })
      .where(eq(users.id, user.id));

    const tokens = await this.issueTokens(user.id, user.orgId, user.email, ip, userAgent);
    const authenticated = await this.loadUser(user.id, user.orgId);

    void this.db
      .insert(auditLogs)
      .values({
        orgId: org.id,
        actorId: user.id,
        action: 'auth.login',
        entityType: 'auth',
        metadata: { mfa: user.mfaEnabled },
        ip,
        userAgent: userAgent?.slice(0, 500),
      })
      .catch(() => undefined);

    return {
      mfaRequired: false as const,
      ...tokens,
      user: {
        id: authenticated.userId,
        email: authenticated.email,
        fullName: authenticated.fullName,
        roles: authenticated.roles,
        permissions: authenticated.permissions,
        artistIds: authenticated.artistIds,
        orgWide: authenticated.orgWide,
      },
    };
  }

  private async registerFailedAttempt(userId: string, current: number) {
    const attempts = current + 1;
    const lockedUntil = attempts >= MAX_FAILED_ATTEMPTS ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null;
    await this.db
      .update(users)
      .set({ failedLoginAttempts: attempts, lockedUntil })
      .where(eq(users.id, userId));
  }

  private async issueTokens(userId: string, orgId: string, email: string, ip?: string, userAgent?: string) {
    const accessToken = await this.jwt.signAsync({ sub: userId, orgId, email });
    const refreshToken = randomToken(40);
    const expiresAt = new Date(
      Date.now() + Number(this.config.get('JWT_REFRESH_TTL_DAYS') ?? 30) * 24 * 60 * 60 * 1000,
    );
    await this.db.insert(sessions).values({
      orgId,
      userId,
      refreshTokenHash: sha256(refreshToken),
      expiresAt,
      ip,
      userAgent: userAgent?.slice(0, 500),
    });
    return {
      accessToken,
      refreshToken,
      accessTokenExpiresIn: 900,
      refreshTokenExpiresAt: expiresAt.toISOString(),
    };
  }

  async refresh(refreshToken: string, ip?: string, userAgent?: string) {
    const hash = sha256(refreshToken);
    const [session] = await this.db.select().from(sessions).where(eq(sessions.refreshTokenHash, hash)).limit(1);
    if (!session) throw new UnauthorizedException('Sesión inválida');
    if (session.revokedAt) {
      // Posible reutilización de un token rotado: se revocan todas las sesiones.
      await this.db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.userId, session.userId));
      throw new UnauthorizedException('Sesión revocada. Inicie sesión nuevamente.');
    }
    if (session.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException('Sesión expirada');
    }
    const [user] = await this.db.select().from(users).where(eq(users.id, session.userId)).limit(1);
    if (!user || user.status !== 'active') throw new UnauthorizedException('Usuario no disponible');

    await this.db.update(sessions).set({ revokedAt: new Date(), lastUsedAt: new Date() }).where(eq(sessions.id, session.id));
    return this.issueTokens(user.id, user.orgId, user.email, ip, userAgent);
  }

  async logout(refreshToken: string) {
    const hash = sha256(refreshToken);
    await this.db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(sessions.refreshTokenHash, hash), isNull(sessions.revokedAt)));
    return { loggedOut: true };
  }

  async revokeAllSessions(userId: string) {
    await this.db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.userId, userId));
  }

  async setupMfa(user: AuthenticatedUser) {
    const [dbUser] = await this.db.select().from(users).where(eq(users.id, user.userId)).limit(1);
    if (!dbUser) throw new UnauthorizedException();
    const secret = generateTotpSecret();
    const encrypted = this.crypto.encrypt(secret);
    await this.db.update(users).set({ mfaSecretEnc: encrypted.serialized }).where(eq(users.id, user.userId));
    return {
      secret,
      otpauthUri: totpUri(secret, user.email, this.config.get<string>('APP_NAME') ?? 'Hammock Productions'),
      enabled: false,
      note: 'Escanee el código y confirme con un código de 6 dígitos para activar MFA.',
    };
  }

  async enableMfa(user: AuthenticatedUser, dto: MfaEnableDto) {
    const [dbUser] = await this.db.select().from(users).where(eq(users.id, user.userId)).limit(1);
    if (!dbUser?.mfaSecretEnc) throw new BadRequestException('Primero debe iniciar la configuración de MFA');
    const secret = this.crypto.decryptSerialized(dbUser.mfaSecretEnc);
    if (!verifyTotp(secret, dto.code)) throw new BadRequestException('Código inválido');
    await this.db.update(users).set({ mfaEnabled: true }).where(eq(users.id, user.userId));
    return { enabled: true };
  }

  async disableMfa(user: AuthenticatedUser, dto: MfaDisableDto) {
    const [dbUser] = await this.db.select().from(users).where(eq(users.id, user.userId)).limit(1);
    if (!dbUser) throw new UnauthorizedException();
    if (!(await verifyPassword(dto.password, dbUser.passwordHash))) {
      throw new BadRequestException('Contraseña incorrecta');
    }
    if (dbUser.mfaSecretEnc) {
      const secret = this.crypto.decryptSerialized(dbUser.mfaSecretEnc);
      if (!verifyTotp(secret, dto.code)) throw new BadRequestException('Código inválido');
    }
    await this.db.update(users).set({ mfaEnabled: false, mfaSecretEnc: null }).where(eq(users.id, user.userId));
    return { enabled: false };
  }

  async requestPasswordReset(dto: PasswordResetRequestDto) {
    const slug = dto.orgSlug ?? this.defaultOrgSlug();
    const [org] = await this.db.select().from(organizations).where(eq(organizations.slug, slug)).limit(1);
    if (!org) return { accepted: true };
    const email = dto.email.trim().toLowerCase();
    const [user] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.orgId, org.id), eq(users.email, email)))
      .limit(1);
    if (!user || user.status !== 'active') return { accepted: true };

    const token = randomToken(32);
    await this.db.insert(authTokens).values({
      orgId: org.id,
      userId: user.id,
      type: 'password_reset',
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + 30 * 60_000),
    });
    const webOrigin = this.config.get<string>('WEB_ORIGIN') ?? 'http://localhost:3001';
    const link = `${webOrigin}/recuperar-contrasena?token=${encodeURIComponent(token)}`;
    const result = await this.mail.send(
      user.email,
      'Recuperación de contraseña — Hammock Productions',
      `Recibimos una solicitud para restablecer su contraseña. El enlace expira en 30 minutos:\n${link}\n\nSi no realizó esta solicitud, ignore este mensaje.`,
    );
    if (!result.delivered && this.config.get('NODE_ENV') !== 'production') {
      this.logger.warn(`[DEV] Enlace de recuperación para ${user.email}: ${link}`);
    }
    return { accepted: true };
  }

  async confirmPasswordReset(dto: PasswordResetConfirmDto) {
    const hash = sha256(dto.token);
    const [record] = await this.db
      .select()
      .from(authTokens)
      .where(
        and(
          eq(authTokens.tokenHash, hash),
          eq(authTokens.type, 'password_reset'),
          isNull(authTokens.usedAt),
          gt(authTokens.expiresAt, new Date()),
        ),
      )
      .limit(1);
    if (!record) throw new BadRequestException('Token inválido o expirado');
    const passwordHash = await hashPassword(dto.newPassword);
    await this.db.transaction(async (tx) => {
      await tx.update(users).set({ passwordHash, failedLoginAttempts: 0, lockedUntil: null }).where(eq(users.id, record.userId));
      await tx.update(authTokens).set({ usedAt: new Date() }).where(eq(authTokens.id, record.id));
      await tx.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.userId, record.userId));
    });
    return { reset: true };
  }

  async listActiveSessions(user: AuthenticatedUser) {
    return this.db
      .select({
        id: sessions.id,
        createdAt: sessions.createdAt,
        lastUsedAt: sessions.lastUsedAt,
        expiresAt: sessions.expiresAt,
        ip: sessions.ip,
        userAgent: sessions.userAgent,
      })
      .from(sessions)
      .where(and(eq(sessions.userId, user.userId), isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date())))
      .orderBy(sql`${sessions.createdAt} desc`);
  }
}

