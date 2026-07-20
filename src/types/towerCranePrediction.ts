import type { PageResult } from '@/types/api'

export type TowerCraneRiskLevel = 'SAFE' | 'WARNING' | 'DANGER'

export interface TowerCraneProbabilities {
  SAFE: number
  WARNING: number
  DANGER: number
}

export interface TowerCraneRiskFactor {
  feature: string
  deviationScore: number
  direction: string
  method: string
}

export interface TowerCranePrediction {
  deviceId: string
  riskLevel: TowerCraneRiskLevel
  rawRiskLevel: TowerCraneRiskLevel
  probabilities: TowerCraneProbabilities
  riskFactors: TowerCraneRiskFactor[]
  modelVersion: string
  policyVersion: string
  telemetryContractVersion: string
  dangerThreshold: number
  windowStart: string
  windowEnd: string
  sampleCount: number
  samplingIntervalSeconds: number
  predictedAt: string
}

export interface TowerCranePredictionReceipt {
  predictionId: number
  requestId: string
  reused: boolean
  prediction: TowerCranePrediction
}

export interface TowerCranePredictionHistory {
  predictionId: number
  requestId: string
  deviceId: string
  status: 'SUCCESS' | 'FAILED'
  prediction: TowerCranePrediction | null
  errorCode?: string
  errorMessage?: string
  createdAt: string
}

export interface TowerCranePredictionTrendPoint {
  bucketStart: string
  predictionCount: number
  averageSafeProbability: number
  averageWarningProbability: number
  averageDangerProbability: number
  maximumDangerProbability: number
  dominantRiskLevel: TowerCraneRiskLevel
}

export interface TowerCraneRiskDistribution {
  SAFE: number
  WARNING: number
  DANGER: number
  successful: number
  failed: number
  total: number
}

export interface TowerCranePredictionTrend {
  deviceId: string
  startTime: string
  endTime: string
  bucket: string
  points: TowerCranePredictionTrendPoint[]
  distribution: TowerCraneRiskDistribution
}

export type TowerCranePredictionPage = PageResult<TowerCranePredictionHistory>
