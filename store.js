const COLLECTION = 'cars'

function normalizeCar(id, data) {
  return {
    id,
    name: data.name || '',
    price: Number(data.price) || 0,
    mileage: Number(data.mileage) || 0,
    year: Number(data.year) || new Date().getFullYear(),
    transmission: data.transmission || 'Other',
    fuel: data.fuel || 'Other',
    body: data.body || 'Other',
    ownership: data.ownership || 'First Owner',
    accident: data.accident || 'No',
    tyre: data.tyre === undefined || data.tyre === null || data.tyre === '' ? '' : Number(data.tyre),
    features: Array.isArray(data.features) ? data.features : [],
    photos: Array.isArray(data.photos) ? data.photos.filter((photo) => photo && photo.src) : [],
    createdAt: data.createdAt || Date.now(),
    updatedAt: data.updatedAt || Date.now(),
  }
}

async function loadCars() {
  if (!window.db) throw new Error('Firebase is not configured.')
  const snapshot = await window.db.collection(COLLECTION).get()
  return snapshot.docs
    .map((doc) => normalizeCar(doc.id, doc.data()))
    .sort((a, b) => b.createdAt - a.createdAt)
}

async function getCar(id) {
  if (!id || !window.db) return null
  const snapshot = await window.db.collection(COLLECTION).doc(id).get()
  return snapshot.exists ? normalizeCar(id, snapshot.data()) : null
}

async function saveCar(car) {
  if (!window.db) throw new Error('Firebase is not configured.')
  const ref = car.id ? window.db.collection(COLLECTION).doc(car.id) : window.db.collection(COLLECTION).doc()
  const id = car.id || ref.id
  const data = { ...car, id, updatedAt: Date.now() }
  await ref.set(data, { merge: true })
  return id
}

async function deleteCar(id) {
  if (!window.db) throw new Error('Firebase is not configured.')
  await window.db.collection(COLLECTION).doc(id).delete()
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