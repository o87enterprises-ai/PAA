const MAX_SIDE = 2000

/** Shrinks photos to a readable JPEG so uploads stay small; PDFs pass through. */
export async function prepareReceipt(file: File): Promise<Blob> {
  if (file.type === 'application/pdf') {
    if (file.size > 5_000_000) throw new Error('That PDF is over 5 MB. Try a screenshot instead.')
    return file
  }
  const image = await createImageBitmap(file).catch(() => {
    throw new Error('Could not open that image. Use a JPEG, PNG or screenshot.')
  })
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff' // transparent screenshots would otherwise turn black
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not process that image.'))), 'image/jpeg', 0.85),
  )
}

export const toBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
