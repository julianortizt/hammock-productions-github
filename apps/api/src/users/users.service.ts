import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, inArray, sql } from 'drizzle-orm';
import {
  artists,
  permissions,
  rolePermissions,
  roles,
  userRoles,
  users,
  type Database,
} from '@hammock/db';
import { hashPassword } from '@hammock/security';
import { DB } from '../database/database.service';
import type { AuthenticatedUser } from '../common/auth.types';
import type { CreateRoleDto, CreateUserDto, UpdateUserDto } from './users.dto';

@Injectable()
export class UsersService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async list(orgId: string) {
    const rows = await this.db
      .select({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        status: users.status,
        mfaEnabled: users.mfaEnabled,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.orgId, orgId))
      .orderBy(sql`${users.createdAt} desc`);

    const orgRoles = await this.db
      .select({ id: roles.id })
      .from(roles)
      .where(eq(roles.orgId, orgId));
    const roleIds = orgRoles.map((r) => r.id);
    if (rows.length === 0 || roleIds.length === 0) {
      return rows.map((u) => ({ ...u, assignments: [] }));
    }

    const assignments = await this.db
      .select({
        userId: userRoles.userId,
        roleKey: roles.key,
        roleName: roles.name,
        artistId: userRoles.artistId,
        artistName: artists.stageName,
      })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .leftJoin(artists, eq(userRoles.artistId, artists.id))
      .where(inArray(userRoles.roleId, roleIds));

    return rows.map((u) => ({
      ...u,
      assignments: assignments.filter((a) => a.userId === u.id),
    }));
  }

  async create(actor: AuthenticatedUser, dto: CreateUserDto) {
    const email = dto.email.trim().toLowerCase();
    const [existing] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.orgId, actor.orgId), eq(users.email, email)))
      .limit(1);
    if (existing) throw new ConflictException('Ya existe un usuario con ese correo en la organización');

    const role = await this.findRole(actor.orgId, dto.roleKey);
    await this.assertCanAssignRole(actor, role.key);
    if (dto.artistId) {
      const [artist] = await this.db
        .select({ id: artists.id })
        .from(artists)
        .where(and(eq(artists.id, dto.artistId), eq(artists.orgId, actor.orgId)))
        .limit(1);
      if (!artist) throw new BadRequestException('Artista inválido');
    }

    const [created] = await this.db
      .insert(users)
      .values({
        orgId: actor.orgId,
        email,
        fullName: dto.fullName,
        passwordHash: await hashPassword(dto.password),
        status: 'active',
      })
      .returning({ id: users.id, email: users.email, fullName: users.fullName, status: users.status });

    await this.db.insert(userRoles).values({ userId: created!.id, roleId: role.id, artistId: dto.artistId ?? null });
    return { ...created, role: role.key, artistId: dto.artistId ?? null };
  }

  async update(actor: AuthenticatedUser, userId: string, dto: UpdateUserDto) {
    const [target] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.id, userId), eq(users.orgId, actor.orgId)))
      .limit(1);
    if (!target) throw new NotFoundException('Usuario no encontrado');
    if (userId === actor.userId && dto.status && dto.status !== 'active') {
      throw new BadRequestException('No puede desactivar su propio usuario');
    }

    const patch: Partial<typeof users.$inferInsert> = {};
    if (dto.fullName) patch.fullName = dto.fullName;
    if (dto.status) patch.status = dto.status;
    if (Object.keys(patch).length > 0) {
      await this.db.update(users).set(patch).where(eq(users.id, userId));
    }

    if (dto.roleKey) {
      const role = await this.findRole(actor.orgId, dto.roleKey);
      await this.assertCanAssignRole(actor, role.key);
      if (dto.artistId) {
        const [artist] = await this.db
          .select({ id: artists.id })
          .from(artists)
          .where(and(eq(artists.id, dto.artistId), eq(artists.orgId, actor.orgId)))
          .limit(1);
        if (!artist) throw new BadRequestException('Artista inválido');
      }
      await this.db.transaction(async (tx) => {
        await tx.delete(userRoles).where(eq(userRoles.userId, userId));
        await tx.insert(userRoles).values({ userId, roleId: role.id, artistId: dto.artistId ?? null });
      });
    }
    return { updated: true };
  }

  private async findRole(orgId: string, key: string) {
    const [role] = await this.db
      .select()
      .from(roles)
      .where(and(eq(roles.orgId, orgId), eq(roles.key, key)))
      .limit(1);
    if (!role) throw new BadRequestException(`Rol inexistente: ${key}`);
    return role;
  }

  private async assertCanAssignRole(actor: AuthenticatedUser, roleKey: string) {
    if (roleKey === 'superadmin' && !actor.isSuperadmin) {
      throw new ForbiddenException('Solo un superadministrador puede asignar el rol superadmin');
    }
  }

  async listRoles(orgId: string) {
    const roleRows = await this.db.select().from(roles).where(eq(roles.orgId, orgId)).orderBy(roles.name);
    const perms = await this.db
      .select({ roleId: rolePermissions.roleId, key: permissions.key })
      .from(rolePermissions)
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id));
    return roleRows.map((r) => ({
      id: r.id,
      key: r.key,
      name: r.name,
      description: r.description,
      isSystem: r.isSystem,
      permissions: perms.filter((p) => p.roleId === r.id).map((p) => p.key),
    }));
  }

  async listPermissions() {
    return this.db.select().from(permissions).orderBy(permissions.module, permissions.key);
  }

  async createRole(actor: AuthenticatedUser, dto: CreateRoleDto) {
    const [existing] = await this.db
      .select({ id: roles.id })
      .from(roles)
      .where(and(eq(roles.orgId, actor.orgId), eq(roles.key, dto.key)))
      .limit(1);
    if (existing) throw new ConflictException('Ya existe un rol con esa clave');

    const perms = dto.permissions.length
      ? await this.db.select().from(permissions).where(inArray(permissions.key, dto.permissions))
      : [];
    if (perms.length !== dto.permissions.length) {
      throw new BadRequestException('Uno o más permisos no existen');
    }
    const [created] = await this.db
      .insert(roles)
      .values({ orgId: actor.orgId, key: dto.key, name: dto.name, description: dto.description })
      .returning();
    if (perms.length) {
      await this.db.insert(rolePermissions).values(
        perms.map((p) => ({ roleId: created!.id, permissionId: p.id })),
      );
    }
    return { ...created, permissions: dto.permissions };
  }
}
