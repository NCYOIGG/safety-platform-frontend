import request from '../request'
import type { PageResult } from '@/types/api'

export type FineStatus = 'UNPAID' | 'PAYING' | 'PAID'

export interface Fine {
  id: number
  fineNo: string
  userId: number
  username: string
  realName: string
  issuerId: number
  issuerName: string
  reason: string
  amount: number
  status: FineStatus
  alipayTradeNo?: string
  paidAt?: string
  createdAt: string
}

export interface PaymentForm {
  fineId: number
  fineNo: string
  formHtml: string
}

export const fineApi = {
  adminList: (params: Record<string, unknown>) =>
    request.get<never, PageResult<Fine>>('/api/system/fines/admin', { params }),
  mine: (params: Record<string, unknown>) =>
    request.get<never, PageResult<Fine>>('/api/system/fines/mine', { params }),
  issue: (data: { userId: number; reason: string }) =>
    request.post<never, Fine>('/api/system/fines', data),
  payment: (id: number) =>
    request.post<never, PaymentForm>(`/api/system/fines/${id}/payment`),
  synchronize: (id: number) =>
    request.post<never, Fine>(`/api/system/fines/${id}/sync`),
}
