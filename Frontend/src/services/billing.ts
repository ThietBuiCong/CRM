import { api } from './api'

export type PaymentMethod = 'card'

export interface BillingPlan {
  id: number
  name: string
  price: number
}

export interface BillingAccount {
  billingTypeId: number | null
  planName: string
  isActive: boolean
  expiresAt: string | null
  paymentMethod: PaymentMethod | null
  cardNumber: string | null
  workspaceLimit: number | null
  memberLimit: number | null
  canArchiveWorkspaces: boolean
  canPurchaseGold: boolean
  canPurchasePremium: boolean
}

export function getBillingPlans() {
  return api<BillingPlan[]>('/billing/plans')
}

export function getBillingAccount() {
  return api<BillingAccount>('/billing/me')
}

export function purchaseBillingPlan(billingTypeId: number, cardLast4: string, otpCode: string) {
  return api<BillingAccount>('/billing/purchase', {
    method: 'POST',
    body: JSON.stringify({ billingTypeId, cardLast4, otpCode }),
  })
}
