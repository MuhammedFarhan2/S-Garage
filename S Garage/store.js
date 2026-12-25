const STORAGE_KEY = 'motorvault.cars.v1'

const SAMPLE_CAR = {
  id: 'sample-911',
  name: 'Porsche 911 Carrera GTS',
  price: 109950,
  mileage: 18400,
  year: 2021,
  transmission: 'Automatic',
  fuel: 'Petrol',
  body: 'Coupé',
  engine: '3.0L twin-turbo flat-six',
  photos: [
    { src: 'vehicles/911-front.webp', name: 'Front three-quarter', group: 'Exterior' },
    { src: 'vehicles/911-rear.webp', name: 'Rear three-quarter', group: 'Exterior' },
    { src: 'vehicles/911-wheel.webp', name: 'Front wheel detail', group: 'Exterior', crop: true },
    { src: 'vehicles/911-trim.webp', name: 'Rear trim detail', group: 'Exterior', crop: true },
  ],
}

function loadCars() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw === null) {
      saveCars([SAMPLE_CAR])
      return [SAMPLE_CAR]
    }
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return [SAMPLE_CAR]
    return parsed.filter((car) => car && Array.isArray(car.photos) && car.photos.length > 0)
  } catch {
    return [SAMPLE_CAR]
  }
}

function saveCars(cars) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cars))
}

function getCar(id) {
  if (!id) return null
  return loadCars().find((car) => car.id === id) || null
}

function createId() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID()
  return `car-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function fileToDataUrl(file, maxDim = 1600, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
        const width = Math.max(1, Math.round(img.width * scale))
        const height = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, width, height)
        resolve(canvas.toDataURL('image/jpeg', quality))
      }
      img.onerror = () => reject(new Error('Unable to read image'))
      img.src = reader.result
    }
    reader.onerror = () => reject(new Error('Unable to read file'))
    reader.readAsDataURL(file)
  })
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char])
}

function formatPrice(value) {
  const amount = Number(value)
  return `₹${Number.isFinite(amount) ? amount.toLocaleString('en-GB') : '0'}`
}

function formatMileage(value) {
  const amount = Number(value)
  return `${Number.isFinite(amount) ? amount.toLocaleString('en-GB') : '0'} km`
}