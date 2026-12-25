export type EnvironmentMode = 'sandbox' | 'live'

export interface OrganizationItem {
  id: string
  name: string
  slug: string
  plan: 'Starter' | 'Growth' | 'Enterprise'
  verificationStatus: 'verified' | 'pending' | 'rejected'
  monthlySessions: number
  sessionLimit: number
}

export type CallStatus =
  | 'completed'
  | 'active'
  | 'ringing'
  | 'failed'
  | 'expired'
  | 'rejected'

export interface CommunicationSessionItem {
  id: string
  sessionCode: string
  orderCode: string
  externalOrderRef: string
  organizationId: string
  customerCommId: string
  deliveryCommId: string
  customerName: string
  deliveryName: string
  customerPhoneMasked: string
  deliveryPhoneMasked: string
  customerLang: string
  deliveryLang: string
  status: CallStatus
  durationSec: number
  estimatedCostInr: number
  recordingEnabled: boolean
  transcriptionEnabled: boolean
  translationEnabled: boolean
  aiSummary?: string
  deliveryIntent?: string
  anomalyFlag?: string
  createdAt: string
}

export interface ApiKeyItem {
  id: string
  name: string
  prefix: string
  environment: EnvironmentMode
  status: 'active' | 'revoked'
  lastUsed: string
  createdAt: string
}

export interface ApiLogItem {
  id: string
  method: 'GET' | 'POST' | 'DELETE'
  path: string
  statusCode: number
  latencyMs: number
  environment: EnvironmentMode
  requestId: string
  timestamp: string
}