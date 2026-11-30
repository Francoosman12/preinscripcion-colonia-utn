const formulaPrefix = /^[\s\uFEFF]*[=+\-@＝＋－＠]/u

export function toCsvCell(value) {
  const text = String(value ?? '')
  const safeText = formulaPrefix.test(text) ? `\t${text}` : text
  return `"${safeText.replaceAll('"', '""')}"`
}
