import { CRMRuleScopeType, Prisma } from '@prisma/client';

import { prisma } from '../../configs/database';

export type ScoreWeights = {
  dataCompletenessBonus: number;
  dataMissingPenalty: number;
  engagementPurchaseBonus: number;
  engagementRepeatBonus: number;
  engagementRecentInteractionBonus: number;
  followUpMissedPenalty: number;
  followUpOverduePenalty: number;
  followUpRecentCompletedBonus: number;
  paymentAlignmentBonus: number;
  recencyFreshBonus: number;
  recencyStalePenalty: number;
  recencyWarmBonus: number;
  statusInterested: number;
  statusNegotiation: number;
  statusPending: number;
  statusWon: number;
};

export type ActionThresholds = {
  high: number;
  low: number;
  medium: number;
};

export type EffectiveRuleConfig = {
  source: 'GLOBAL_DEFAULT' | 'GLOBAL_CONFIG' | 'STORE_CONFIG';
  storeId?: number;
  thresholds: ActionThresholds;
  version: number;
  weights: ScoreWeights;
};

export const DEFAULT_SCORE_WEIGHTS: ScoreWeights = {
  dataCompletenessBonus: 5,
  dataMissingPenalty: -10,
  engagementPurchaseBonus: 12,
  engagementRecentInteractionBonus: 10,
  engagementRepeatBonus: 8,
  followUpMissedPenalty: -20,
  followUpOverduePenalty: -15,
  followUpRecentCompletedBonus: 15,
  paymentAlignmentBonus: 10,
  recencyFreshBonus: 10,
  recencyStalePenalty: -10,
  recencyWarmBonus: 4,
  statusInterested: 30,
  statusNegotiation: 45,
  statusPending: 10,
  statusWon: 60,
};

export const DEFAULT_ACTION_THRESHOLDS: ActionThresholds = {
  high: 75,
  low: 35,
  medium: 55,
};

const normalizeWeights = (input: unknown): ScoreWeights => {
  const source = (input || {}) as Record<string, unknown>;
  const normalized: Record<string, number> = {};

  for (const [key, value] of Object.entries(DEFAULT_SCORE_WEIGHTS)) {
    const provided = Number(source[key]);
    normalized[key] = Number.isFinite(provided) ? provided : value;
  }

  return normalized as ScoreWeights;
};

const normalizeThresholds = (input: unknown): ActionThresholds => {
  const source = (input || {}) as Record<string, unknown>;
  const high = Number(source.high);
  const medium = Number(source.medium);
  const low = Number(source.low);

  return {
    high: Number.isFinite(high) ? high : DEFAULT_ACTION_THRESHOLDS.high,
    low: Number.isFinite(low) ? low : DEFAULT_ACTION_THRESHOLDS.low,
    medium: Number.isFinite(medium) ? medium : DEFAULT_ACTION_THRESHOLDS.medium,
  };
};

export const validateConfigPayload = (weights: ScoreWeights, thresholds: ActionThresholds) => {
  for (const [key, value] of Object.entries(weights)) {
    if (!Number.isFinite(value) || value < -100 || value > 100) {
      throw new Error(`Invalid weight: ${key}`);
    }
  }

  if (thresholds.low < 0 || thresholds.high > 100) {
    throw new Error('Threshold values must be within 0..100');
  }
  if (!(thresholds.low < thresholds.medium && thresholds.medium < thresholds.high)) {
    throw new Error('Thresholds must satisfy low < medium < high');
  }
};

export async function resolveEffectiveRuleConfig(storeId?: number): Promise<EffectiveRuleConfig> {
  if (storeId) {
    const storeConfig = await prisma.cRMRuleConfig.findFirst({
      where: {
        isActive: true,
        scopeType: CRMRuleScopeType.STORE,
        storeId,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (storeConfig) {
      return {
        source: 'STORE_CONFIG',
        storeId,
        thresholds: normalizeThresholds(storeConfig.thresholds),
        version: storeConfig.version,
        weights: normalizeWeights(storeConfig.weights),
      };
    }
  }

  const globalConfig = await prisma.cRMRuleConfig.findFirst({
    where: {
      isActive: true,
      scopeType: CRMRuleScopeType.GLOBAL,
      storeId: null,
    },
    orderBy: { createdAt: 'desc' },
  });

  if (globalConfig) {
    return {
      source: 'GLOBAL_CONFIG',
      thresholds: normalizeThresholds(globalConfig.thresholds),
      version: globalConfig.version,
      weights: normalizeWeights(globalConfig.weights),
    };
  }

  return {
    source: 'GLOBAL_DEFAULT',
    thresholds: DEFAULT_ACTION_THRESHOLDS,
    version: 1,
    weights: DEFAULT_SCORE_WEIGHTS,
  };
}

export async function getRuleConfigDetails(storeId?: number) {
  const effective = await resolveEffectiveRuleConfig(storeId);
  const [storeConfig, globalConfig] = await Promise.all([
    storeId
      ? prisma.cRMRuleConfig.findFirst({
          where: {
            isActive: true,
            scopeType: CRMRuleScopeType.STORE,
            storeId,
          },
          orderBy: { createdAt: 'desc' },
        })
      : Promise.resolve(null),
    prisma.cRMRuleConfig.findFirst({
      where: {
        isActive: true,
        scopeType: CRMRuleScopeType.GLOBAL,
        storeId: null,
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  return {
    effective,
    globalConfig,
    storeConfig,
  };
}

export async function saveRuleConfig(input: {
  createdById: number;
  scopeType: CRMRuleScopeType;
  storeId?: number;
  thresholds: ActionThresholds;
  weights: ScoreWeights;
}) {
  validateConfigPayload(input.weights, input.thresholds);

  const where: Prisma.CRMRuleConfigWhereInput = {
    isActive: true,
    scopeType: input.scopeType,
    storeId: input.scopeType === CRMRuleScopeType.STORE ? input.storeId : null,
  };

  return prisma.$transaction(async tx => {
    const previous = await tx.cRMRuleConfig.findFirst({
      where,
      orderBy: { createdAt: 'desc' },
    });

    if (previous) {
      await tx.cRMRuleConfig.updateMany({
        where,
        data: { isActive: false },
      });
    }

    const nextVersion = (previous?.version || 0) + 1;

    return tx.cRMRuleConfig.create({
      data: {
        createdById: input.createdById,
        isActive: true,
        scopeType: input.scopeType,
        storeId: input.scopeType === CRMRuleScopeType.STORE ? input.storeId : null,
        thresholds: input.thresholds as Prisma.InputJsonValue,
        version: nextVersion,
        weights: input.weights as Prisma.InputJsonValue,
      },
    });
  });
}
