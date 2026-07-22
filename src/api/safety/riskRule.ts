import request from '@/api/request'
import type { RiskType } from '@/api/safety/evidence'

export interface AiRiskRule {
  id: number
  riskType: RiskType
  enabled: boolean
  confidenceThreshold: number
  version: number
  updatedAt?: string | null
}

export interface UpdateAiRiskRuleRequest {
  enabled: boolean
  confidenceThreshold: number
  version: number
}

export const riskRuleApi = {
  list: () => request.get<never, AiRiskRule[]>('/api/safety/ai/risk-rules'),
  update: (riskType: RiskType, data: UpdateAiRiskRuleRequest) =>
    request.put<never, AiRiskRule>(`/api/safety/ai/risk-rules/${riskType}`, data),
}
