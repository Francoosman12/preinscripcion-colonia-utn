const ageGroupDefinitions = Object.freeze([
  { id: 'younger', name: 'Los Peques', minAge: 4, maxAge: 6 },
  { id: 'middle', name: 'Los Aventureros', minAge: 7, maxAge: 9 },
  { id: 'older', name: 'Los Halcones', minAge: 10, maxAge: 14 },
])
const seasonPeriod = Object.freeze({ startDate: '2026-12-14', endDate: '2027-02-12' })

export function getArgentinaCurrentDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return `${values.year}-${values.month}-${values.day}`
}

function parseDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(`${value}T00:00:00.000Z`)
  return Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== value ? null : date
}

export function calculateAge(birthDate, referenceDate) {
  const birth = parseDate(birthDate)
  const reference = parseDate(referenceDate)
  if (!birth || !reference || birth > reference) return null

  let age = reference.getUTCFullYear() - birth.getUTCFullYear()
  const birthdayHasPassed = reference.getUTCMonth() > birth.getUTCMonth()
    || (reference.getUTCMonth() === birth.getUTCMonth() && reference.getUTCDate() >= birth.getUTCDate())
  if (!birthdayHasPassed) age -= 1
  return age
}

export function groupStudentsByAge(students, savedNames = [], referenceDate) {
  const names = new Map(savedNames.map(({ id, name }) => [id, name]))
  const groups = ageGroupDefinitions.map((definition) => ({
    ...definition,
    name: names.get(definition.id) || definition.name,
    students: [],
  }))
  const outsideRange = []

  for (const student of students) {
    const age = calculateAge(student.birthDate, referenceDate)
    const entry = {
      firstName: student.firstName,
      lastName: student.lastName,
      age,
    }
    const group = groups.find(({ minAge, maxAge }) => age !== null && age >= minAge && age <= maxAge)
    if (group) group.students.push(entry)
    else outsideRange.push(entry)
  }

  const sortByName = (a, b) => a.lastName.localeCompare(b.lastName, 'es') || a.firstName.localeCompare(b.firstName, 'es')
  groups.forEach((group) => group.students.sort(sortByName))
  outsideRange.sort(sortByName)
  return { groups, outsideRange }
}

export function findSeasonBirthdays(students) {
  return students.flatMap((student) => {
    const birth = parseDate(student.birthDate)
    if (!birth) return []
    const month = birth.getUTCMonth() + 1
    const year = month === 12 ? 2026 : month <= 2 ? 2027 : null
    if (!year) return []
    const birthdayDate = `${year}-${String(month).padStart(2, '0')}-${String(birth.getUTCDate()).padStart(2, '0')}`
    if (birthdayDate < seasonPeriod.startDate || birthdayDate > seasonPeriod.endDate) return []
    return [{
      firstName: student.firstName,
      lastName: student.lastName,
      birthdayDate,
      ageTurning: year - birth.getUTCFullYear(),
    }]
  }).sort((a, b) => a.birthdayDate.localeCompare(b.birthdayDate)
    || a.lastName.localeCompare(b.lastName, 'es')
    || a.firstName.localeCompare(b.firstName, 'es'))
}

export { ageGroupDefinitions, seasonPeriod }
