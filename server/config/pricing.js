export const pricingConfig = Object.freeze({
  familyCommunityRateEnabled: false,
  insurance: 30000,
  categories: {
    general: { season: 210000, month: 180000 },
    university: { season: 180000, month: 160000 },
  },
  periods: ['diciembre-2026', 'enero-2027', 'febrero-2027'],
})

export function resolveCategory(affiliation) {
  if (['student', 'graduate', 'faculty', 'staff'].includes(affiliation)) return 'university'
  if (affiliation === 'family' && pricingConfig.familyCommunityRateEnabled) return 'university'
  return 'general'
}

export function calculateStudentPrice(category, modality) {
  const catalog = pricingConfig.categories[category] ?? pricingConfig.categories.general
  const base = modality === 'season' ? catalog.season : catalog.month
  return { base, insurance: pricingConfig.insurance, total: base + pricingConfig.insurance }
}
