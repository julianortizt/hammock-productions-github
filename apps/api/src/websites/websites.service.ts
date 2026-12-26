import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { resolveTxt } from 'node:dns/promises';
import {
  artistDomains,
  artistTemplates,
  artists,
  websitePages,
  websiteSections,
  websiteVersions,
  websites,
  type Database,
} from '@hammock/db';
import { randomToken } from '@hammock/security';
import { DB } from '../database/database.service';
import { AccessService } from '../common/access.service';
import type { AuthenticatedUser } from '../common/auth.types';
import type {
  CreateDomainDto,
  CreatePageDto,
  CreateTemplateDto,
  CreateWebsiteDto,
  SaveSectionsDto,
  UpdatePageDto,
  UpdateWebsiteDto,
} from './websites.dto';

const DEFAULT_SECTIONS = [
  {
    type: 'hero',
    content: {
      eyebrow: 'Música',
      title: '{{artist}}',
      subtitle: 'Sitio oficial. Edite este contenido desde el panel administrativo.',
      ctaLabel: 'Escuchar',
      ctaHref: '#musica',
    },
  },
  {
    type: 'bio',
    content: {
      title: 'Biografía',
      body: 'Agregue aquí la biografía oficial del artista.',
    },
  },
  { type: 'music', content: { title: 'Música', items: [] } },
  { type: 'events', content: { title: 'Próximas fechas', emptyText: 'No hay fechas publicadas.' } },
  { type: 'social', content: { title: 'Seguir', links: [] } },
  { type: 'contact', content: { title: 'Contrataciones', email: '', note: 'Complete el formulario para consultas.' } },
];

@Injectable()
export class WebsitesService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly access: AccessService,
  ) {}

  async list(user: AuthenticatedUser) {
    const scoped = this.access.artistFilter(user);
    if (scoped && scoped.length === 0) return [];
    const conditions = [eq(websites.orgId, user.orgId)];
    if (scoped) conditions.push(inArray(websites.artistId, scoped));
    return this.db
      .select({
        id: websites.id,
        artistId: websites.artistId,
        artistName: artists.stageName,
        artistSlug: artists.slug,
        status: websites.status,
        publishedAt: websites.publishedAt,
        updatedAt: websites.updatedAt,
        templateName: artistTemplates.name,
      })
      .from(websites)
      .innerJoin(artists, eq(websites.artistId, artists.id))
      .leftJoin(artistTemplates, eq(websites.templateId, artistTemplates.id))
      .where(and(...conditions))
      .orderBy(artists.stageName);
  }

  async create(user: AuthenticatedUser, dto: CreateWebsiteDto) {
    await this.access.assertArtist(user, dto.artistId);
    const [existing] = await this.db
      .select({ id: websites.id })
      .from(websites)
      .where(and(eq(websites.orgId, user.orgId), eq(websites.artistId, dto.artistId)))
      .limit(1);
    if (existing) throw new ConflictException('El artista ya tiene un sitio web');
    const [artist] = await this.db.select().from(artists).where(eq(artists.id, dto.artistId)).limit(1);
    if (!artist) throw new NotFoundException('Artista no encontrado');

    let template = null;
    if (dto.templateId) {
      [template] = await this.db
        .select()
        .from(artistTemplates)
        .where(
          and(
            eq(artistTemplates.id, dto.templateId),
            or(eq(artistTemplates.isSystem, true), eq(artistTemplates.orgId, user.orgId)),
          ),
        )
        .limit(1);
      if (!template) throw new BadRequestException('Plantilla inválida');
    }
    const theme =
      (template?.config as { theme?: Record<string, unknown> } | undefined)?.theme ?? {
        bg: '#0d0b0a',
        surface: '#171310',
        ink: '#f4ede3',
        accent: artist.accentColor ?? '#C8552B',
        muted: '#a79a8b',
        display: 'Cormorant Garamond',
        body: 'Manrope',
      };

    const [site] = await this.db
      .insert(websites)
      .values({
        orgId: user.orgId,
        artistId: dto.artistId,
        templateId: template?.id,
        theme,
        seo: {
          title: `${artist.stageName} — Sitio oficial`,
          description: artist.shortBio ?? `Sitio oficial de ${artist.stageName}`,
          ogImage: artist.imageUrl ?? undefined,
        },
      })
      .returning();

    const [page] = await this.db
      .insert(websitePages)
      .values({
        orgId: user.orgId,
        websiteId: site!.id,
        slug: 'inicio',
        title: 'Inicio',
        isHome: true,
        seoTitle: `${artist.stageName} — Sitio oficial`,
        seoDescription: artist.shortBio,
      })
      .returning();

    await this.db.insert(websiteSections).values(
      DEFAULT_SECTIONS.map((s, index) => ({
        orgId: user.orgId,
        pageId: page!.id,
        type: s.type,
        position: String(index),
        content: JSON.parse(JSON.stringify(s.content).replace('{{artist}}', artist.stageName)),
      })),
    );
    return site;
  }

  async get(user: AuthenticatedUser, websiteId: string) {
    const [site] = await this.db
      .select()
      .from(websites)
      .where(and(eq(websites.id, websiteId), eq(websites.orgId, user.orgId)))
      .limit(1);
    if (!site) throw new NotFoundException('Sitio no encontrado');
    await this.access.assertArtist(user, site.artistId);
    const [artist] = await this.db.select().from(artists).where(eq(artists.id, site.artistId)).limit(1);
    const pages = await this.db
      .select()
      .from(websitePages)
      .where(eq(websitePages.websiteId, websiteId))
      .orderBy(websitePages.createdAt);
    const sections = await this.db
      .select()
      .from(websiteSections)
      .where(eq(websiteSections.orgId, user.orgId))
      .orderBy(asc(websiteSections.position));
    const domains = await this.db
      .select()
      .from(artistDomains)
      .where(and(eq(artistDomains.artistId, site.artistId), eq(artistDomains.orgId, user.orgId)));
    const versions = await this.db
      .select({
        id: websiteVersions.id,
        version: websiteVersions.version,
        note: websiteVersions.note,
        createdAt: websiteVersions.createdAt,
      })
      .from(websiteVersions)
      .where(eq(websiteVersions.websiteId, websiteId))
      .orderBy(sql`${websiteVersions.createdAt} desc`);
    const templates = await this.db
      .select()
      .from(artistTemplates)
      .where(or(eq(artistTemplates.isSystem, true), eq(artistTemplates.orgId, user.orgId)));

    return {
      ...site,
      artist: {
        id: site.artistId,
        stageName: artist?.stageName,
        slug: artist?.slug,
        imageUrl: artist?.imageUrl,
        accentColor: artist?.accentColor,
      },
      pages: pages.map((p) => ({
        ...p,
        sections: sections
          .filter((s) => s.pageId === p.id)
          .map((s) => ({ ...s, position: Number(s.position) })),
      })),
      domains,
      versions,
      templates,
    };
  }

  async update(user: AuthenticatedUser, websiteId: string, dto: UpdateWebsiteDto) {
    const site = await this.get(user, websiteId);
    const [updated] = await this.db
      .update(websites)
      .set({
        theme: dto.theme ?? site.theme,
        seo: dto.seo ?? site.seo,
        updatedAt: new Date(),
      })
      .where(eq(websites.id, websiteId))
      .returning();
    return updated;
  }

  async createPage(user: AuthenticatedUser, websiteId: string, dto: CreatePageDto) {
    const site = await this.get(user, websiteId);
    if (site.pages.some((p) => p.slug === dto.slug)) {
      throw new ConflictException('Ya existe una página con ese slug');
    }
    const [page] = await this.db
      .insert(websitePages)
      .values({
        orgId: user.orgId,
        websiteId,
        slug: dto.slug,
        title: dto.title,
        seoTitle: dto.seoTitle ?? dto.title,
        seoDescription: dto.seoDescription,
        isHome: site.pages.length === 0,
      })
      .returning();
    await this.db.update(websites).set({ updatedAt: new Date() }).where(eq(websites.id, websiteId));
    return page;
  }

  async updatePage(user: AuthenticatedUser, websiteId: string, pageId: string, dto: UpdatePageDto) {
    const site = await this.get(user, websiteId);
    const page = site.pages.find((p) => p.id === pageId);
    if (!page) throw new NotFoundException('Página no encontrada');
    const [updated] = await this.db
      .update(websitePages)
      .set({
        title: dto.title ?? page.title,
        seoTitle: dto.seoTitle ?? page.seoTitle,
        seoDescription: dto.seoDescription ?? page.seoDescription,
        updatedAt: new Date(),
      })
      .where(and(eq(websitePages.id, pageId), eq(websitePages.websiteId, websiteId)))
      .returning();
    await this.db.update(websites).set({ updatedAt: new Date() }).where(eq(websites.id, websiteId));
    return updated;
  }

  async deletePage(user: AuthenticatedUser, websiteId: string, pageId: string) {
    const site = await this.get(user, websiteId);
    const page = site.pages.find((p) => p.id === pageId);
    if (!page) throw new NotFoundException('Página no encontrada');
    if (page.isHome) throw new BadRequestException('No se puede eliminar la página de inicio');
    if (site.pages.length <= 1) throw new BadRequestException('El sitio debe conservar al menos una página');
    await this.db.transaction(async (tx) => {
      await tx.delete(websiteSections).where(eq(websiteSections.pageId, pageId));
      await tx.delete(websitePages).where(eq(websitePages.id, pageId));
      await tx.update(websites).set({ updatedAt: new Date() }).where(eq(websites.id, websiteId));
    });
    return { deleted: true };
  }

  async saveSections(user: AuthenticatedUser, websiteId: string, pageId: string, dto: SaveSectionsDto) {
    const site = await this.get(user, websiteId);
    const page = site.pages.find((p) => p.id === pageId);
    if (!page) throw new NotFoundException('Página no encontrada');
    await this.db.transaction(async (tx) => {
      await tx.delete(websiteSections).where(eq(websiteSections.pageId, pageId));
      if (dto.sections.length > 0) {
        await tx.insert(websiteSections).values(
          dto.sections.map((s, index) => ({
            orgId: user.orgId,
            pageId,
            type: s.type,
            position: String(index),
            isVisible: s.isVisible ?? true,
            content: s.content,
            style: s.style,
          })),
        );
      }
      await tx.update(websites).set({ updatedAt: new Date() }).where(eq(websites.id, websiteId));
    });
    return { saved: true, count: dto.sections.length };
  }

  async publish(user: AuthenticatedUser, websiteId: string, note?: string) {
    const site = await this.get(user, websiteId);
    const last = await this.db
      .select({ version: websiteVersions.version })
      .from(websiteVersions)
      .where(eq(websiteVersions.websiteId, websiteId))
      .orderBy(sql`${websiteVersions.createdAt} desc`)
      .limit(1);
    const nextVersion = last.length > 0 ? Number(last[0]!.version) + 1 : 1;
    const snapshot = {
      website: { theme: site.theme, seo: site.seo, templateId: site.templateId },
      pages: site.pages.map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        seoTitle: p.seoTitle,
        seoDescription: p.seoDescription,
        isHome: p.isHome,
        sections: p.sections,
      })),
    };
    const [version] = await this.db
      .insert(websiteVersions)
      .values({
        orgId: user.orgId,
        websiteId,
        version: String(nextVersion).padStart(4, '0'),
        snapshot,
        note: note ?? 'Publicación',
        createdBy: user.userId,
      })
      .returning();
    await this.db.transaction(async (tx) => {
      await tx
        .update(websites)
        .set({ status: 'published', publishedAt: new Date(), updatedAt: new Date() })
        .where(eq(websites.id, websiteId));
      await tx.update(websitePages).set({ status: 'published' }).where(eq(websitePages.websiteId, websiteId));
    });
    return { published: true, version: version?.version, publishedAt: new Date().toISOString() };
  }

  async listVersions(user: AuthenticatedUser, websiteId: string) {
    await this.get(user, websiteId);
    return this.db
      .select()
      .from(websiteVersions)
      .where(eq(websiteVersions.websiteId, websiteId))
      .orderBy(sql`${websiteVersions.createdAt} desc`);
  }

  async restoreVersion(user: AuthenticatedUser, websiteId: string, versionId: string) {
    const site = await this.get(user, websiteId);
    const [version] = await this.db
      .select()
      .from(websiteVersions)
      .where(and(eq(websiteVersions.id, versionId), eq(websiteVersions.websiteId, websiteId)))
      .limit(1);
    if (!version) throw new NotFoundException('Versión no encontrada');
    const snapshot = version.snapshot as {
      website?: { theme?: Record<string, unknown>; seo?: Record<string, unknown>; templateId?: string };
      pages?: Array<{
        slug: string;
        title: string;
        seoTitle?: string | null;
        seoDescription?: string | null;
        isHome: boolean;
        sections: Array<{ type: string; content: Record<string, unknown>; style?: Record<string, unknown> | null; isVisible: boolean }>;
      }>;
    };
    if (!snapshot.pages?.length) throw new BadRequestException('La versión no contiene páginas restaurables');

    await this.db.transaction(async (tx) => {
      await tx
        .update(websites)
        .set({
          theme: snapshot.website?.theme ?? site.theme,
          seo: snapshot.website?.seo ?? site.seo,
          status: 'draft',
          updatedAt: new Date(),
        })
        .where(eq(websites.id, websiteId));
      await tx.delete(websitePages).where(eq(websitePages.websiteId, websiteId));
      for (const page of snapshot.pages!) {
        const [created] = await tx
          .insert(websitePages)
          .values({
            orgId: user.orgId,
            websiteId,
            slug: page.slug,
            title: page.title,
            seoTitle: page.seoTitle,
            seoDescription: page.seoDescription,
            isHome: page.isHome,
          })
          .returning();
        if (page.sections.length > 0) {
          await tx.insert(websiteSections).values(
            page.sections.map((s, index) => ({
              orgId: user.orgId,
              pageId: created!.id,
              type: s.type,
              position: String(index),
              isVisible: s.isVisible,
              content: s.content,
              style: s.style,
            })),
          );
        }
      }
    });
    return { restored: true, version: version.version, status: 'draft' };
  }

  async addDomain(user: AuthenticatedUser, websiteId: string, dto: CreateDomainDto) {
    const site = await this.get(user, websiteId);
    const hostname = dto.hostname.toLowerCase().replace(/^www\./, '');
    const [existing] = await this.db
      .select({ id: artistDomains.id })
      .from(artistDomains)
      .where(eq(artistDomains.hostname, hostname))
      .limit(1);
    if (existing) throw new ConflictException('El dominio ya está registrado');
    const token = `hammock-verify=${randomToken(16)}`;
    const [domain] = await this.db
      .insert(artistDomains)
      .values({
        orgId: user.orgId,
        artistId: site.artistId,
        hostname,
        type: 'custom',
        verificationToken: token,
      })
      .returning();
    return {
      ...domain,
      instructions: `Cree un registro TXT en _hammock-verification.${hostname} con el valor: ${token}`,
    };
  }

  async verifyDomain(user: AuthenticatedUser, websiteId: string, domainId: string) {
    const site = await this.get(user, websiteId);
    const [domain] = await this.db
      .select()
      .from(artistDomains)
      .where(
        and(
          eq(artistDomains.id, domainId),
          eq(artistDomains.artistId, site.artistId),
          eq(artistDomains.orgId, user.orgId),
        ),
      )
      .limit(1);
    if (!domain) throw new NotFoundException('Dominio no encontrado');
    if (!domain.verificationToken) throw new BadRequestException('El dominio no tiene token de verificación');
    try {
      const records = await resolveTxt(`_hammock-verification.${domain.hostname}`);
      const verified = records.some((parts) => parts.join('').includes(domain.verificationToken!));
      if (verified) {
        await this.db
          .update(artistDomains)
          .set({ verified: true, sslStatus: 'pending_issuance' })
          .where(eq(artistDomains.id, domainId));
        return { verified: true, sslStatus: 'pending_issuance', note: 'El certificado TLS se emite en el despliegue.' };
      }
      return { verified: false, message: 'No se encontró el registro TXT esperado. La verificación DNS puede tardar.' };
    } catch {
      return { verified: false, message: 'No se pudo consultar el DNS del dominio.' };
    }
  }

  async removeDomain(user: AuthenticatedUser, websiteId: string, domainId: string) {
    const site = await this.get(user, websiteId);
    await this.db
      .delete(artistDomains)
      .where(
        and(
          eq(artistDomains.id, domainId),
          eq(artistDomains.artistId, site.artistId),
          eq(artistDomains.orgId, user.orgId),
        ),
      );
    return { removed: true };
  }

  async listTemplates(user: AuthenticatedUser) {
    return this.db
      .select()
      .from(artistTemplates)
      .where(or(eq(artistTemplates.isSystem, true), eq(artistTemplates.orgId, user.orgId)))
      .orderBy(artistTemplates.name);
  }

  async createTemplate(user: AuthenticatedUser, dto: CreateTemplateDto) {
    const [existing] = await this.db
      .select({ id: artistTemplates.id })
      .from(artistTemplates)
      .where(and(eq(artistTemplates.orgId, user.orgId), eq(artistTemplates.key, dto.key)))
      .limit(1);
    if (existing) throw new ConflictException('Ya existe una plantilla con esa clave');
    const [created] = await this.db
      .insert(artistTemplates)
      .values({
        orgId: user.orgId,
        key: dto.key,
        name: dto.name,
        genreKey: dto.genreKey,
        description: dto.description,
        config: dto.config,
      })
      .returning();
    return created;
  }

  async applyTemplate(user: AuthenticatedUser, websiteId: string, templateId: string) {
    const site = await this.get(user, websiteId);
    const [template] = await this.db
      .select()
      .from(artistTemplates)
      .where(
        and(
          eq(artistTemplates.id, templateId),
          or(eq(artistTemplates.isSystem, true), eq(artistTemplates.orgId, user.orgId)),
        ),
      )
      .limit(1);
    if (!template) throw new NotFoundException('Plantilla no encontrada');
    const config = template.config as { theme?: Record<string, unknown> };
    const merged = { ...(site.theme as Record<string, unknown>), ...(config.theme ?? {}) };
    const [updated] = await this.db
      .update(websites)
      .set({ templateId: template.id, theme: merged, updatedAt: new Date() })
      .where(eq(websites.id, websiteId))
      .returning();
    return { ...updated, appliedTemplate: template.key, requiresPublish: true };
  }
}
