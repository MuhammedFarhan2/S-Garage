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

const DEFAULT_SUB = 'Click the + in Saved cars to add a car, or click a saved car to edit or delete it.'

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

async function addPhotoFiles(fileList, group) {
  for (const file of [...fileList]) {
    if (!isImage(file)) continue
    try {
      const src = await fileToDataUrl(file)
      const groupCount = photoItems.filter((item) => item.group === group).length
      photoItems.push({ src, name: `${group} ${groupCount + 1}`, group })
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

function renderSaved() {
  const cars = loadCars()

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

function startEdit(id) {
  const car = getCar(id)
  if (!car) return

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
  form.querySelectorAll('input[name="feature"]').forEach((checkbox) => {
    checkbox.checked = Array.isArray(car.features) && car.features.includes(checkbox.value)
  })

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

listEl.addEventListener('click', (event) => {
  const deleteButton = event.target.closest('[data-delete]')
  if (deleteButton) {
    const id = deleteButton.dataset.delete
    if (!window.confirm('Delete this listing?')) return
    saveCars(loadCars().filter((car) => car.id !== id))
    if (editingId === id) {
      enterAddMode()
      closeForm()
    }
    renderSaved()
    return
  }

  const editButton = event.target.closest('[data-edit]')
  const row = event.target.closest('.saved-row')
  if (!editButton && !row) return

  const id = editButton ? editButton.dataset.edit : row.dataset.id
  startEdit(id)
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

  const existing = editingId ? getCar(editingId) : null
  if (editingId && !existing) {
    showError('That car no longer exists. Refresh the page.')
    return
  }

  const car = {
    id: editingId || createId(),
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
    photos: photoItems.map((item) => ({
      src: item.src,
      name: item.name,
      group: item.group,
    })),
    createdAt: existing ? existing.createdAt : Date.now(),
    updatedAt: Date.now(),
  }

  const cars = loadCars()
  if (editingId) {
    const index = cars.findIndex((item) => item.id === editingId)
    if (index === -1) {
      showError('That car no longer exists. Refresh the page.')
      return
    }
    cars[index] = car
  } else {
    cars.unshift(car)
  }

  try {
    saveCars(cars)
  } catch {
    showError('That photo is too large to save here. Try smaller or fewer photos.')
    return
  }

  const wasEditing = Boolean(editingId)
  enterAddMode()
  closeForm()
  renderSaved()
  showPageStatus(wasEditing ? 'Changes saved.' : 'Car added.')
  window.scrollTo({ top: 0, behavior: 'smooth' })
})

renderSaved()