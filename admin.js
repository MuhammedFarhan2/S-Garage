const form = document.getElementById('car-form')
const formTitle = document.getElementById('form-title')
const formSub = document.getElementById('form-sub')
const submitBtn = document.getElementById('submit-btn')
const cancelBtn = document.getElementById('cancel-edit')
const addBox = document.getElementById('add-car-box')
const pageStatusEl = document.getElementById('page-status')
const exteriorInput = form.elements.exteriorPhotos
const interiorInput = form.elements.interiorPhotos
const exteriorPreviews = document.getElementById('exterior-previews')
const interiorPreviews = document.getElementById('interior-previews')
const errorEl = document.getElementById('form-error')
const listEl = document.getElementById('saved-cars')
const loginScreen = document.getElementById('login-screen')
const loginForm = document.getElementById('login-form')
const loginEmail = document.getElementById('login-email')
const loginPassword = document.getElementById('login-password')
const loginError = document.getElementById('login-error')
const adminMain = document.querySelector('.sheet-main')

const DEFAULT_SUB = 'Click the + in Saved cars to add a car, or click a saved car to edit or delete it.'

const auth = firebase.auth()

let photoItems = []
let editingId = null
let pageStatusTimer = null

function showError(message) {
  errorEl.textContent = message
  errorEl.hidden = false
}

function clearError() {
  errorEl.textContent = ''
  errorEl.hidden = true
}

function showPageStatus(message) {
  pageStatusEl.textContent = message
  pageStatusEl.hidden = false
  clearTimeout(pageStatusTimer)
  pageStatusTimer = setTimeout(() => {
    pageStatusEl.hidden = true
  }, 2600)
}

function isImage(file) {
  return file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|avif)$/i.test(file.name)
}

function buildPreview(item) {
  const figure = document.createElement('figure')

  const img = document.createElement('img')
  img.src = item.src
  img.alt = item.name
  figure.appendChild(img)

  const badge = document.createElement('span')
  badge.className = 'preview-badge'
  badge.textContent = item.group
  figure.appendChild(badge)

  const remove = document.createElement('button')
  remove.type = 'button'
  remove.textContent = '×'
  remove.setAttribute('aria-label', `Remove ${item.name}`)
  remove.addEventListener('click', () => {
    photoItems = photoItems.filter((entry) => entry !== item)
    renderPreviews()
  })
  figure.appendChild(remove)

  return figure
}

function renderPreviews() {
  exteriorPreviews.innerHTML = ''
  interiorPreviews.innerHTML = ''
  for (const item of photoItems) {
    const container = item.group === 'Interior' ? interiorPreviews : exteriorPreviews
    container.appendChild(buildPreview(item))
  }
}

async function getUploadSignature() {
  if (!auth.currentUser) throw new Error('Please log in again.')
  const token = await auth.currentUser.getIdToken()
  const response = await fetch('/api/upload-signature', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({}),
  })
  if (!response.ok) {
    let message = 'Could not prepare upload.'
    try {
      const data = await response.json()
      if (data.error) message = data.error
    } catch {}
    throw new Error(message)
  }
  return response.json()
}

function dataUrlToBlob(dataUrl) {
  return fetch(dataUrl).then((response) => response.blob())
}

async function uploadFileToCloudinary(dataUrl) {
  if (!window.CLOUDINARY_CLOUD_NAME) throw new Error('Cloudinary cloud name is not configured.')
  if (!window.CLOUDINARY_UPLOAD_PRESET) throw new Error('Cloudinary upload preset is not configured.')
  const signature = await getUploadSignature()
  const blob = await dataUrlToBlob(dataUrl)
  const formData = new FormData()
  formData.append('file', blob, 'photo.jpg')
  formData.append('api_key', signature.api_key)
  formData.append('timestamp', signature.timestamp)
  formData.append('signature', signature.signature)
  formData.append('upload_preset', window.CLOUDINARY_UPLOAD_PRESET)

  const response = await fetch(`https://api.cloudinary.com/v1_2/${window.CLOUDINARY_CLOUD_NAME}/image/upload`, {
    method: 'POST',
    body: formData,
  })
  if (!response.ok) {
    let message = `Cloudinary upload failed (HTTP ${response.status})`
    try {
      const text = await response.text()
      if (text) {
        try {
          const data = JSON.parse(text)
          message = data?.error?.message || text
        } catch {
          message = text
        }
      }
    } catch {}
    console.error('Cloudinary upload failed', response.status, message)
    throw new Error(message)
  }

  const result = await response.json()
  return { url: result.secure_url, publicId: result.public_id }
}

async function addPhotoFiles(fileList, group) {
  for (const file of [...fileList]) {
    if (!isImage(file)) continue
    try {
      const src = await fileToDataUrl(file)
      const groupCount = photoItems.filter((item) => item.group === group).length
      photoItems.push({ src, file, name: `${group} ${groupCount + 1}`, group })
    } catch {
      showError('One of the images could not be read. Try another file.')
      return
    }
  }
  renderPreviews()
}

exteriorInput.addEventListener('change', () => {
  addPhotoFiles(exteriorInput.files, 'Exterior').finally(() => {
    exteriorInput.value = ''
  })
})

interiorInput.addEventListener('change', () => {
  addPhotoFiles(interiorInput.files, 'Interior').finally(() => {
    interiorInput.value = ''
  })
})

async function renderSaved() {
  let cars = []
  try {
    cars = await loadCars()
  } catch (error) {
    listEl.innerHTML = '<p class="admin-empty">Could not load cars. Check Firebase configuration.</p>'
    return
  }

  if (cars.length === 0) {
    listEl.innerHTML = '<p class="admin-empty">No cars saved yet.</p>'
    return
  }

  listEl.innerHTML = cars.map((car) => `
    <article class="saved-row" data-id="${escapeHtml(car.id)}">
      <img class="saved-thumb" src="${car.photos[0].src}" alt="" />
      <div class="saved-info">
        <strong>${escapeHtml(car.name)}</strong>
        <span>${formatPrice(car.price)} · ${formatMileage(car.mileage)} · ${car.year}</span>
        <span class="saved-meta">${escapeHtml(car.transmission)} · ${escapeHtml(car.fuel)} · ${escapeHtml(car.body)}${car.engine ? ' · ' + escapeHtml(car.engine) : ''}</span>
      </div>
      <div class="saved-actions">
        <button type="button" class="icon-btn" data-edit="${escapeHtml(car.id)}" aria-label="Edit ${escapeHtml(car.name)}" title="Edit">
          <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
        </button>
        <button type="button" class="icon-btn" data-delete="${escapeHtml(car.id)}" aria-label="Delete ${escapeHtml(car.name)}" title="Delete">
          <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V5h6v2m-8 0 1 14h8l1-14M10 11v6m4-6v6"/></svg>
        </button>
      </div>
    </article>
  `).join('')
}

async function startEdit(id) {
  const car = await getCar(id)
  if (!car) {
    showPageStatus('That car no longer exists. Refresh the page.')
    return
  }

  editingId = id
  form.elements['name'].value = car.name
  form.elements.price.value = car.price
  form.elements.mileage.value = car.mileage
  form.elements.year.value = car.year
  form.elements.transmission.value = car.transmission
  form.elements.fuel.value = car.fuel
  form.elements.body.value = car.body
  form.elements.ownership.value = car.ownership || 'First Owner'
  form.elements.accident.value = car.accident || 'No'
  form.elements.tyre.value = car.tyre ?? ''

  photoItems = car.photos.map((photo) => ({
    src: photo.src,
    name: photo.name,
    group: photo.group,
  }))
  renderPreviews()

  formTitle.textContent = 'Edit car'
  formSub.textContent = 'Update the details and photos, then save your changes.'
  submitBtn.textContent = 'Save changes'
  cancelBtn.hidden = false
  cancelBtn.textContent = 'Cancel editing'

  clearError()
  openForm()
  form.scrollIntoView({ behavior: 'smooth', block: 'start' })
  form.elements['name'].focus()
}

function enterAddMode() {
  editingId = null
  form.reset()
  photoItems = []
  renderPreviews()

  formTitle.textContent = 'Manage cars'
  formSub.textContent = DEFAULT_SUB
  submitBtn.textContent = 'Add car'
  cancelBtn.hidden = false
  cancelBtn.textContent = 'Cancel'
}

function openForm() {
  form.hidden = false
  addBox.hidden = true
}

function closeForm() {
  form.hidden = true
  addBox.hidden = false
}

listEl.addEventListener('click', async (event) => {
  const deleteButton = event.target.closest('[data-delete]')
  if (deleteButton) {
    const id = deleteButton.dataset.delete
    if (!window.confirm('Delete this listing?')) return
    try {
      await deleteCar(id)
    } catch (error) {
      showPageStatus('Could not delete the car.')
      return
    }
    if (editingId === id) {
      enterAddMode()
      closeForm()
    }
    await renderSaved()
    return
  }

  const editButton = event.target.closest('[data-edit]')
  const row = event.target.closest('.saved-row')
  if (!editButton && !row) return

  const id = editButton ? editButton.dataset.edit : row.dataset.id
  await startEdit(id)
})

addBox.addEventListener('click', () => {
  clearError()
  enterAddMode()
  openForm()
  form.scrollIntoView({ behavior: 'smooth', block: 'center' })
  form.elements['name'].focus()
})

cancelBtn.addEventListener('click', () => {
  enterAddMode()
  closeForm()
  window.scrollTo({ top: 0, behavior: 'smooth' })
})

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  clearError()

  const data = new FormData(form)
  const name = String(data.get('name') || '').trim()
  const price = Number(data.get('price'))
  const mileage = Number(data.get('mileage'))
  const year = Number(data.get('year'))
  const ownership = String(data.get('ownership') || 'First Owner')
  const accident = String(data.get('accident') || 'No')
  const tyreRaw = String(data.get('tyre') || '').trim()
  const features = data.getAll('feature').map((value) => String(value))

  if (!name) {
    showError('Enter a name for the car.')
    return
  }
  if (!Number.isFinite(price) || price < 0) {
    showError('Enter a valid price.')
    return
  }
  if (!Number.isFinite(mileage) || mileage < 0) {
    showError('Enter a valid Kilometer Driven value.')
    return
  }
  if (!Number.isInteger(year) || year < 1900 || year > new Date().getFullYear() + 1) {
    showError('Enter a valid model year.')
    return
  }
  if (tyreRaw !== '' && (!Number.isFinite(Number(tyreRaw)) || Number(tyreRaw) < 0 || Number(tyreRaw) > 100)) {
    showError('Tyre condition must be a number between 0 and 100.')
    return
  }
  const tyre = tyreRaw === '' ? '' : Number(tyreRaw)
  if (photoItems.length === 0) {
    showError('Add at least one exterior or interior photo.')
    return
  }

  const existing = editingId ? await getCar(editingId) : null
  if (editingId && !existing) {
    showError('That car no longer exists. Refresh the page.')
    return
  }

  const uploadedPhotos = []
  try {
    for (const item of photoItems) {
      if (item.file) {
        const uploaded = await uploadFileToCloudinary(item.src)
        uploadedPhotos.push({ src: uploaded.url, name: item.name, group: item.group })
      } else {
        uploadedPhotos.push({ src: item.src, name: item.name, group: item.group })
      }
    }
  } catch (error) {
    showError(`Photo upload failed: ${error.message}. Check Cloudinary configuration and try again.`)
    return
  }

  const car = {
    id: editingId || undefined,
    name,
    price,
    mileage,
    year,
    transmission: String(data.get('transmission') || 'Other'),
    fuel: String(data.get('fuel') || 'Other'),
    body: String(data.get('body') || 'Other'),
    ownership,
    accident,
    tyre,
    features,
    photos: uploadedPhotos,
    createdAt: existing ? existing.createdAt : Date.now(),
    updatedAt: Date.now(),
  }

  try {
    await saveCar(car)
  } catch (error) {
    showError('Could not save the car. Check Firebase configuration and permissions.')
    return
  }

  const wasEditing = Boolean(editingId)
  enterAddMode()
  closeForm()
  await renderSaved()
  showPageStatus(wasEditing ? 'Changes saved.' : 'Car added.')
  window.scrollTo({ top: 0, behavior: 'smooth' })
})

auth.onAuthStateChanged((user) => {
  if (user) {
    loginScreen.hidden = true
    adminMain.hidden = false
    renderSaved()
  } else {
    loginScreen.hidden = false
    adminMain.hidden = true
    listEl.innerHTML = '<p class="admin-empty">Log in to manage cars.</p>'
  }
})

loginForm.addEventListener('submit', (event) => {
  event.preventDefault()
  loginError.hidden = true
  auth.signInWithEmailAndPassword(loginEmail.value.trim(), loginPassword.value).catch(() => {
    loginError.textContent = 'Invalid email or password.'
    loginError.hidden = false
  })
})

renderSaved()