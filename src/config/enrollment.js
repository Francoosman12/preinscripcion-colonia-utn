export const enrollmentConfig = {
  familyCommunityRateEnabled: false,
  periods: [
    { value: 'diciembre-2026', label: 'Diciembre 2026 · desde el 14' },
    { value: 'enero-2027', label: 'Enero 2027' },
    { value: 'febrero-2027', label: 'Febrero 2027 · hasta el 12' },
  ],
  prices: {
    general: { season: 210000, month: 180000, insurance: 30000 },
    university: { season: 180000, month: 160000, insurance: 30000 },
  },
  consentVersion: '1.0-borrador',
}

export const affiliations = [
  { value: 'general', label: 'Público general', detail: 'Sin vínculo con la comunidad UTN' },
  { value: 'student', label: 'Estudiante', detail: 'UTN Facultad Regional Tucumán' },
  { value: 'graduate', label: 'Graduado/a', detail: 'UTN Facultad Regional Tucumán' },
  { value: 'faculty', label: 'Docente', detail: 'UTN Facultad Regional Tucumán' },
  { value: 'staff', label: 'No docente', detail: 'UTN Facultad Regional Tucumán' },
  { value: 'family', label: 'Familiar de integrante', detail: 'Padre, madre o tutor de alguien de la comunidad' },
]

export const sportOptions = ['Fútbol', 'Hockey', 'Rugby', 'Básquet', 'Vóley', 'Handball', 'Gimnasia', 'Natación (si está disponible)', 'Otra', 'No tiene preferencia']

export function getPrice(category, modality) {
  const selected = enrollmentConfig.prices[category] ?? enrollmentConfig.prices.general
  const base = modality === 'season' ? selected.season : selected.month
  return { base, insurance: selected.insurance, total: base + selected.insurance }
}

export function formatARS(value) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(value)
}
