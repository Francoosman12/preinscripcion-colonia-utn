export const parentWhatsAppGroupUrl = 'https://chat.whatsapp.com/BtqYCyfqyzJ2Hh6oizX4G4?s=cl&p=a&iam=2'

export function createParentWhatsAppInviteUrl(phone, adultName) {
  let number = String(phone || '').replace(/\D/g, '')
  if (!number) return null

  if (number.startsWith('54')) {
    let nationalNumber = number.slice(2).replace(/^0/, '')
    if (!nationalNumber.startsWith('9')) nationalNumber = `9${nationalNumber}`
    number = `54${nationalNumber}`
  } else {
    let nationalNumber = number.replace(/^0/, '')
    if (nationalNumber.length === 12) {
      const mobileMarker = [2, 3, 4].find((index) => nationalNumber.slice(index, index + 2) === '15')
      if (mobileMarker !== undefined) nationalNumber = `${nationalNumber.slice(0, mobileMarker)}${nationalNumber.slice(mobileMarker + 2)}`
    }
    if (nationalNumber.length !== 10) return null
    number = `549${nationalNumber}`
  }

  if (!/^549\d{10}$/.test(number)) return null
  const message = `Hola ${String(adultName || '').trim()}, te invitamos al grupo de WhatsApp de las familias de la Colonia de Vacaciones UTN. Allí compartiremos información detallada y novedades. Si querés sumarte, ingresá acá: ${parentWhatsAppGroupUrl}`
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`
}
