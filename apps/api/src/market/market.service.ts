import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { marketOpportunities, marketResearch, type Database } from '@hammock/db';
import { DB } from '../database/database.service';
import { AccessService } from '../common/access.service';
import type { AuthenticatedUser } from '../common/auth.types';
import type { CreateOpportunityDto, CreateResearchDto, UpdateOpportunityStatusDto } from './market.dto';
import { SCORE_KEYS } from './market.dto';

const DEFAULT_WEIGHTS: Record<(typeof SCORE_KEYS)[number], number> = {
  demand: 25,
  growth: 15,
  affinity: 15,
  competition: 10,
  monetization: 15,
  acquisitionCost: 10,
  hiring: 10,
};

export interface ScoreInput {
  demand: number;
  growth: number;
  affinity: number;
  competition: number;
  monetization: number;
  acquisitionCost: number;
  hiring: number;
}

@Injectable()
export class MarketService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly access: AccessService,
  ) {}

  /**
   * Motor de puntuación transparente y determinista. Solo transforma datos
   * introducidos por el usuario; no inventa métricas de mercado.
   * - competencia y costo de adquisición se invierten (mayor = peor).
   */
  score(input: ScoreInput, weightsInput?: Record<string, number>) {
    const weights = { ...DEFAULT_WEIGHTS };
    if (weightsInput) {
      for (const key of SCORE_KEYS) {
        if (weightsInput[key] !== undefined) {
          const value = Number(weightsInput[key]);
          if (!Number.isFinite(value) || value < 0) {
            throw new BadRequestException(`Peso inválido para ${key}`);
          }
          weights[key] = value;
        }
      }
    }
    const totalWeight = SCORE_KEYS.reduce((sum, key) => sum + weights[key], 0);
    if (totalWeight <= 0) throw new BadRequestException('La suma de pesos debe ser mayor que cero');
    const normalized: Record<string, number> = {
      demand: input.demand,
      growth: input.growth,
      affinity: input.affinity,
      competition: 100 - input.competition,
      monetization: input.monetization,
      acquisitionCost: 100 - input.acquisitionCost,
      hiring: input.hiring,
    };
    const breakdown: Record<string, { raw: number; normalized: number; weight: number; contribution: number }> = {};
    let total = 0;
    for (const key of SCORE_KEYS) {
      const contribution = (normalized[key]! * weights[key]) / totalWeight;
      total += contribution;
      breakdown[key] = {
        raw: input[key],
        normalized: normalized[key]!,
        weight: weights[key],
        contribution: Math.round(contribution * 100) / 100,
      };
    }
    return {
      totalScore: Math.round(total * 100) / 100,
      weights,
      breakdown,
      methodology:
        'Promedio ponderado de puntuaciones 0-100. Competencia y costo de adquisición se invierten porque un valor alto es desfavorable. Los pesos son editables por la organización.',
    };
  }

  async listResearch(user: AuthenticatedUser, artistId?: string) {
    if (artistId) await this.access.assertArtist(user, artistId);
    const conditions = [eq(marketResearch.orgId, user.orgId)];
    if (artistId) conditions.push(eq(marketResearch.artistId, artistId));
    return this.db
      .select()
      .from(marketResearch)
      .where(and(...conditions))
      .orderBy(desc(marketResearch.createdAt));
  }

  async createResearch(user: AuthenticatedUser, dto: CreateResearchDto) {
    if (dto.artistId) await this.access.assertArtist(user, dto.artistId);
    if (!dto.observed || Object.keys(dto.observed).length === 0) {
      throw new BadRequestException('Debe registrar al menos un dato observado con su fuente');
    }
    const [created] = await this.db
      .insert(marketResearch)
      .values({
        orgId: user.orgId,
        artistId: dto.artistId,
        country: dto.country.toUpperCase(),
        city: dto.city,
        genreId: dto.genreId,
        source: dto.source,
        observed: dto.observed,
        estimated: dto.estimated,
        createdBy: user.userId,
      })
      .returning();
    return {
      ...created,
      note: 'Investigación registrada con fuente declarada. La plataforma no valida externamente los datos introducidos.',
    };
  }

  async listOpportunities(user: AuthenticatedUser, artistId?: string) {
    const scoped = this.access.artistFilter(user);
    if (artistId) await this.access.assertArtist(user, artistId);
    if (scoped && scoped.length === 0) return [];
    const conditions = [eq(marketOpportunities.orgId, user.orgId)];
    if (artistId) conditions.push(eq(marketOpportunities.artistId, artistId));
    else if (scoped) conditions.push(inArray(marketOpportunities.artistId, scoped));
    return this.db
      .select()
      .from(marketOpportunities)
      .where(and(...conditions))
      .orderBy(desc(marketOpportunities.totalScore));
  }

  async createOpportunity(user: AuthenticatedUser, dto: CreateOpportunityDto) {
    if (dto.artistId) await this.access.assertArtist(user, dto.artistId);
    const result = this.score(
      {
        demand: dto.demandScore,
        growth: dto.growthScore,
        affinity: dto.affinityScore,
        competition: dto.competitionScore,
        monetization: dto.monetizationScore,
        acquisitionCost: dto.acquisitionCostScore,
        hiring: dto.hiringScore,
      },
      dto.weights,
    );
    const [created] = await this.db
      .insert(marketOpportunities)
      .values({
        orgId: user.orgId,
        artistId: dto.artistId,
        country: dto.country.toUpperCase(),
        city: dto.city,
        genreId: dto.genreId,
        title: dto.title,
        demandScore: dto.demandScore.toFixed(2),
        growthScore: dto.growthScore.toFixed(2),
        affinityScore: dto.affinityScore.toFixed(2),
        competitionScore: dto.competitionScore.toFixed(2),
        monetizationScore: dto.monetizationScore.toFixed(2),
        acquisitionCostScore: dto.acquisitionCostScore.toFixed(2),
        hiringScore: dto.hiringScore.toFixed(2),
        totalScore: result.totalScore.toFixed(2),
        weights: result.weights,
        breakdown: result.breakdown,
        rationale: dto.rationale,
        dataMode: dto.dataMode ?? 'manual',
        createdBy: user.userId,
      })
      .returning();
    return { ...created, methodology: result.methodology, dataDisclaimer: 'Puntuación calculada a partir de datos introducidos manualmente.' };
  }

  async updateStatus(user: AuthenticatedUser, id: string, dto: UpdateOpportunityStatusDto) {
    const [opportunity] = await this.db
      .select()
      .from(marketOpportunities)
      .where(and(eq(marketOpportunities.id, id), eq(marketOpportunities.orgId, user.orgId)))
      .limit(1);
    if (!opportunity) throw new NotFoundException('Oportunidad no encontrada');
    if (opportunity.artistId) await this.access.assertArtist(user, opportunity.artistId);
    const [updated] = await this.db
      .update(marketOpportunities)
      .set({ status: dto.status, updatedAt: new Date() })
      .where(eq(marketOpportunities.id, id))
      .returning();
    return updated;
  }

  async compare(user: AuthenticatedUser, artistId?: string) {
    const rows = await this.listOpportunities(user, artistId);
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      country: r.country,
      city: r.city,
      totalScore: Number(r.totalScore),
      dataMode: r.dataMode,
      status: r.status,
    }));
  }
}
