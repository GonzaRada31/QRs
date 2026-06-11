export const PLAN_LIMITS = {
  FREE: {
    qrCodes: 1,
    menuItems: 20,
    dynamicQr: false,
    analytics: false,
    customLogo: false,
    multiUser: false,
    apiAccess: false,
  },
  PRO: {
    qrCodes: 10,
    menuItems: -1,
    dynamicQr: true,
    analytics: true,
    customLogo: true,
    multiUser: false,
    apiAccess: false,
  },
  BUSINESS: {
    qrCodes: -1,
    menuItems: -1,
    dynamicQr: true,
    analytics: true,
    customLogo: true,
    multiUser: true,
    apiAccess: true,
  },
} as const

export type PlanKey = keyof typeof PLAN_LIMITS
