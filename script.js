const ICON_PATHS = {
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15 9h.01',
  check: 'm5 12 4 4L19 6',
  link: 'M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.4 1.4M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.4-1.4',
}

function icon(name, size = 20) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON_PATHS[name]}"/></svg>`
}

const pad = (n) => String(n).padStart(2, '0')

const cardsGrid = document.getElementById('cards-grid')
const galleryStage = document.getElementById('gallery-stage')

function makePhotoImg(photo, className, carName, decorative) {
  const img = document.createElement('img')
  img.className = className
  img.src = photo.src
  img.alt = decorative ? '' : `${carName} — ${photo.name}${photo.crop ? ' (photo crop)' : ''}`
  img.draggable = false
  img.addEventListener('error', () => {
    const span = document.createElement('span')
    span.className = `photo-missing ${className}`
    span.innerHTML = `${icon('image')} Photo unavailable`
    img.replaceWith(span)
  })
  return img
}

function attachImageFallback(root) {
  root.querySelectorAll('img').forEach((img) => {
    img.addEventListener('error', () => {
      const span = document.createElement('span')
      span.className = 'photo-missing card-img'
      span.innerHTML = `${icon('image')} Photo unavailable`
      img.replaceWith(span)
    })
  })
}

/* ---------- Home page ---------- */

async function renderCards() {
  cardsGrid.innerHTML = `
    <div class="loading-state" role="status">
      <span class="loading-spinner" aria-hidden="true"></span>
      <span>Loading cars…</span>
    </div>`

  let cars = []
  try {
    cars = await loadCars()
  } catch (error) {
    cardsGrid.innerHTML = `
      <div class="empty-state cards-empty">
        ${icon('image', 32)}
        <h3>Could not load cars</h3>
        <p>Check the Firebase configuration and your connection.</p>
      </div>`
    return
  }

  if (cars.length === 0) {
    cardsGrid.innerHTML = `
      <div class="empty-state cards-empty">
        ${icon('image', 32)}
        <h3>No cars yet</h3>
        <p>No cars are listed here.</p>
      </div>`
    return
  }

  cardsGrid.innerHTML = cars.map((car) => {
    const photo = car.photos[0]
    return `
      <a class="listing-card" href="detail?id=${encodeURIComponent(car.id)}">
        <img class="card-img" src="${photo.src}" alt="${escapeHtml(`${car.name} — ${photo.name}`)}" draggable="false" />
        <span class="card-body">
          <span class="eyebrow card-year">${car.year}</span>
          <span class="card-title">
            <span>${escapeHtml(car.name)}</span>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>
          </span>
          <span class="card-price">${formatPrice(car.price)} · ${formatMileage(car.mileage)}</span>
        </span>
      </a>`
  }).join('')
  attachImageFallback(cardsGrid)
}

/* ---------- Vehicle page ---------- */

async function initVehicle() {
  let car = null
  try {
    car = await getCar(new URLSearchParams(window.location.search).get('id'))
  } catch (error) {
    console.error('Failed to load vehicle:', error)
  }
  document.getElementById('stage-loading')?.remove()
  if (!car) {
    window.location.replace('home')
    return
  }

  const galleryFade = document.getElementById('gallery-fade')
  const prevBtn = document.getElementById('prev-btn')
  const nextBtn = document.getElementById('next-btn')
  const expandBtn = document.getElementById('expand-btn')
  const filtersEl = document.getElementById('gallery-filters')
  const thumbsEl = document.getElementById('thumbs')
  const contactOpenBtn = document.getElementById('contact-open-btn')
  const galleryDialog = document.getElementById('gallery-dialog')
  const gdContent = document.getElementById('gd-content')
  const gdTitle = document.getElementById('gd-title')
  const gdCloseBtn = document.getElementById('gd-close-btn')
  const gdMedia = document.getElementById('gd-media')
  const gdSub = document.getElementById('gd-sub')
  const gdCounter = document.getElementById('gd-counter')
  const gdNumbers = document.getElementById('gd-numbers')
  const gdPrevBtn = document.getElementById('gd-prev-btn')
  const gdNextBtn = document.getElementById('gd-next-btn')
  const shareBtn = document.getElementById('share-btn')
  const shareDialog = document.getElementById('share-dialog')
  const shareCloseBtn = document.getElementById('share-close-btn')
  const shareImageBtn = document.getElementById('share-image-btn')

  document.title = `${car.name} — S Garage · Detail`
  document.getElementById('vehicle-title').textContent = car.name
  document.getElementById('sheet-title').textContent = car.name
  document.getElementById('price').textContent = formatPrice(car.price)
  document.getElementById('fact-year').textContent = String(car.year)
  document.getElementById('fact-mileage').textContent = formatMileage(car.mileage)
  document.getElementById('fact-transmission').textContent = car.transmission
  document.getElementById('fact-fuel').textContent = car.fuel
  document.getElementById('footer-left').textContent = 'S Garage · Vehicle showroom'
  document.getElementById('footer-right').innerHTML = car.id === 'sample-911'
    ? 'Photos by MrWalkr: <a href="https://commons.wikimedia.org/wiki/File:2021_Porsche_911_Carrera_GTS.jpg">front</a>, <a href="https://commons.wikimedia.org/wiki/File:2021_Porsche_911_Carrera_GTS_Rear.jpg">rear</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a> · detail crops from originals'
    : ''

  const specs = [
    ['Ownership', car.ownership || '—'],
    ['Accident History', car.accident || '—'],
    ['Tyre Condition', car.tyre !== undefined && car.tyre !== null && car.tyre !== '' ? `${car.tyre}%` : '—'],
    ['Vehicle Features', car.features && car.features.length ? car.features.join(', ') : '—'],
  ]
  document.getElementById('spec-list').innerHTML = specs
    .map(([label, value]) => `<div class="spec-row"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`)
    .join('')

  const photos = car.photos
  const groups = [...new Set(photos.map((photo) => photo.group || 'Exterior'))]
  const categories = ['All', 'Exterior', 'Interior', ...groups.filter((group) => group !== 'Exterior' && group !== 'Interior')]
  let filter = 'All'
  let index = 0
  let dialogTrigger = null
  let autoTimer = null

  function photoGroup(photo) {
    return photo.group || 'Exterior'
  }

  function matchesFilter(photo, filterValue) {
    return filterValue === 'All' || photoGroup(photo) === filterValue
  }

  function visiblePhotos(filterValue) {
    const active = categories.includes(filterValue) ? filterValue : 'All'
    return photos.filter((photo) => active === 'All' || photoGroup(photo) === active)
  }

  function currentPhoto() {
    if (!photos.length) return null
    const selected = photos[index]
    if (matchesFilter(selected, filter)) return selected
    return visiblePhotos(filter)[0] || null
  }

  function buildEmptyState() {
    const wrap = document.createElement('div')
    wrap.className = 'empty-state'
    wrap.innerHTML = `
      ${icon('image', 32)}
      <h3>No ${filter.toLowerCase()} photos</h3>
      <p>No photos in this category have been supplied.</p>
      <button type="button">See available photos</button>`
    wrap.querySelector('button').addEventListener('click', () => setFilter('All'))
    return wrap
  }

  function renderStage() {
    const visible = visiblePhotos(filter)
    const current = currentPhoto()
    galleryStage.querySelectorAll('.gallery-img, .photo-missing, .empty-state').forEach((el) => el.remove())
    if (current) {
      galleryStage.insertBefore(makePhotoImg(current, 'gallery-img', car.name, false), galleryFade)
      galleryFade.hidden = false
    } else {
      galleryFade.hidden = true
      galleryStage.appendChild(buildEmptyState())
    }
    const multi = visible.length > 1
    prevBtn.hidden = !multi
    nextBtn.hidden = !multi
    expandBtn.hidden = !current
  }

  async function shareCarImage(photo, shareText) {
    if (!photo || !navigator.share) return false

    const response = await fetch(photo.src)
    if (!response.ok) return false
    let blob = await response.blob()

    if (!['image/jpeg', 'image/png'].includes(blob.type)) {
      const bitmap = await createImageBitmap(blob)
      const canvas = document.createElement('canvas')
      canvas.width = bitmap.width
      canvas.height = bitmap.height
      canvas.getContext('2d').drawImage(bitmap, 0, 0)
      blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
      if (!blob) return false
    }

    const ext = blob.type === 'image/png' ? 'png' : 'jpg'
    const baseName = car.name.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'car'
    const file = new File([blob], `${baseName}.${ext}`, { type: blob.type })

    if (navigator.canShare && !navigator.canShare({ files: [file] })) return false

    await navigator.share({ files: [file], title: car.name, text: shareText })
    return true
  }

  function shareToWhatsApp(onShared) {
    const photo = currentPhoto() || photos.find((item) => !item.src.startsWith('data:')) || photos[0]
    const pageUrl = new URL(window.location.href)
    pageUrl.searchParams.set('id', car.id)
    pageUrl.hash = ''
    const interested = `Hi S Garage,\n\nI am interested in your ${car.name}.\n\n${pageUrl.href}`
    const imageUrl = photo ? new URL(photo.src, window.location.href).href : ''
    const fallbackMessage = `${interested}${imageUrl ? `\n\n${imageUrl}` : ''}`
    const fallback = () => window.open(`https://api.whatsapp.com/send?phone=917736141430&text=${encodeURIComponent(fallbackMessage)}`, '_blank', 'noopener')

    shareCarImage(photo, interested)
      .then((shared) => {
        if (shared) {
          onShared?.()
          return
        }
        fallback()
      })
      .catch((error) => {
        if (error && error.name === 'AbortError') return
        fallback()
      })
  }

  function openCarOnWhatsApp() {
    const pageUrl = new URL(window.location.href)
    pageUrl.searchParams.set('id', car.id)
    pageUrl.hash = ''

    const photo = currentPhoto() || photos.find((item) => !item.src.startsWith('data:')) || photos[0]
    const imageUrl = photo ? new URL(photo.src, window.location.href).href : ''
    const message = `Hi S Garage,\n\nI am interested in your ${car.name}.\n\n${pageUrl.href}${imageUrl ? `\n\n${imageUrl}` : ''}`

    window.open(`https://api.whatsapp.com/send?phone=919876543210&text=${encodeURIComponent(message)}`, '_blank', 'noopener')
  }

  function buildFilters() {
    filtersEl.hidden = false
    filtersEl.innerHTML = categories
      .map((category) => `<button type="button" class="filter-btn" data-filter="${escapeHtml(category)}" aria-pressed="false">${escapeHtml(category)}</button>`)
      .join('')
  }

  function renderFilters() {
    filtersEl.querySelectorAll('.filter-btn').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.filter === filter))
    })
  }

  function renderThumbs() {
    thumbsEl.innerHTML = ''
    photos.forEach((photo, i) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'thumb'
      if (filter !== 'All' && !matchesFilter(photo, filter)) btn.classList.add('is-dim')
      btn.dataset.index = String(i)
      btn.setAttribute('aria-label', photo.name + (photo.crop ? ', photo crop' : ''))
      btn.setAttribute('aria-pressed', String(i === index))
      btn.appendChild(makePhotoImg(photo, 'thumb-img', car.name, true))
      const name = document.createElement('span')
      name.className = 'thumb-name'
      name.textContent = photo.name
      btn.appendChild(name)
      thumbsEl.appendChild(btn)
    })
  }

  function renderGalleryDialog() {
    const visible = visiblePhotos(filter)
    const current = currentPhoto()
    if (!current) return
    gdTitle.textContent = car.name
    gdMedia.innerHTML = ''
    gdMedia.appendChild(makePhotoImg(current, 'gd-img', car.name, false))
    gdSub.textContent = current.name + (current.crop ? ' · Photo crop' : '')
    const position = visible.indexOf(current)
    gdCounter.innerHTML = `${pad(position + 1)} <span class="sep">/</span> ${pad(visible.length)}`
    const multi = visible.length > 1
    gdPrevBtn.hidden = !multi
    gdNextBtn.hidden = !multi
    gdNumbers.innerHTML = ''
    visible.forEach((photo, i) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'gd-num'
      btn.textContent = pad(i + 1)
      btn.setAttribute('aria-label', photo.name)
      btn.setAttribute('aria-pressed', String(photo === current))
      btn.addEventListener('click', () => {
        index = photos.indexOf(photo)
        renderGallery()
        restartAuto()
      })
      gdNumbers.appendChild(btn)
    })
  }

  function scrollActiveThumbIntoView() {
    const activeThumb = thumbsEl.querySelector('.thumb[aria-pressed="true"]')
    if (!activeThumb) return

    const canScroll = thumbsEl.scrollWidth > thumbsEl.clientWidth + 1
    if (!canScroll) return

    const thumbRect = activeThumb.getBoundingClientRect()
    const trackRect = thumbsEl.getBoundingClientRect()
    const targetLeft = thumbRect.left - trackRect.left + thumbsEl.scrollLeft - (thumbsEl.clientWidth - thumbRect.width) / 2

    thumbsEl.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: 'smooth',
    })
  }

  function renderGallery() {
    renderStage()
    renderFilters()
    renderThumbs()
    requestAnimationFrame(scrollActiveThumbIntoView)
    if (galleryDialog.open) renderGalleryDialog()
  }

  function move(delta) {
    const visible = visiblePhotos(filter)
    if (!visible.length) return
    const position = visible.indexOf(photos[index])
    const nextPosition = (position + delta + visible.length) % visible.length
    index = photos.indexOf(visible[nextPosition])
    renderGallery()
    restartAuto()
  }

  function stopAuto() {
    clearInterval(autoTimer)
    autoTimer = null
  }

  function startAuto() {
    stopAuto()
    autoTimer = setInterval(() => {
      const visible = visiblePhotos(filter)
      if (visible.length < 2) return
      const position = visible.indexOf(photos[index])
      const nextPosition = (position + 1 + visible.length) % visible.length
      index = photos.indexOf(visible[nextPosition])
      renderGallery()
    }, 3000)
  }

  function restartAuto() {
    startAuto()
  }

  function setFilter(next) {
    filter = categories.includes(next) ? next : 'All'
    const visible = visiblePhotos(filter)
    index = visible.length ? photos.indexOf(visible[0]) : 0
    renderGallery()
    restartAuto()
  }

  function openDialog(dialog, focusEl) {
    dialogTrigger = document.activeElement
    dialog.showModal()
    focusEl?.focus()
  }

  function closeDialog(dialog) {
    if (!dialog.open) return
    dialog.close()
    dialogTrigger?.focus({ preventScroll: true })
    dialogTrigger = null
  }

  function wireDialog(dialog, closeBtn) {
    dialog.addEventListener('cancel', (e) => {
      e.preventDefault()
      closeDialog(dialog)
    })
    closeBtn.addEventListener('click', () => closeDialog(dialog))
  }

  function onStageKeydown(event) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      move(event.key === 'ArrowLeft' ? -1 : 1)
    }
  }

  buildFilters()
  renderGallery()
  startAuto()

  filtersEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-btn')
    if (btn) setFilter(btn.dataset.filter)
  })

  thumbsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.thumb')
    if (!btn) return
    const photo = photos[Number(btn.dataset.index)]
    if (!photo) return
    if (filter !== 'All' && !matchesFilter(photo, filter)) {
      filter = photoGroup(photo)
    }
    index = photos.indexOf(photo)
    renderGallery()
    restartAuto()
  })

  galleryStage.addEventListener('keydown', onStageKeydown)
  gdContent.addEventListener('keydown', onStageKeydown)
  prevBtn.addEventListener('click', () => move(-1))
  nextBtn.addEventListener('click', () => move(1))
  gdPrevBtn.addEventListener('click', () => move(-1))
  gdNextBtn.addEventListener('click', () => move(1))

  expandBtn.addEventListener('click', () => openDialog(galleryDialog, gdCloseBtn))
  galleryDialog.addEventListener('open', renderGalleryDialog)
  wireDialog(galleryDialog, gdCloseBtn)

  contactOpenBtn.addEventListener('click', openCarOnWhatsApp)

  shareBtn.addEventListener('click', () => openDialog(shareDialog, shareImageBtn))
  wireDialog(shareDialog, shareCloseBtn)

  shareImageBtn.addEventListener('click', () => {
    shareToWhatsApp(() => closeDialog(shareDialog))
  })

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
      window.location.href = 'home'
    }
  })
}

if (cardsGrid) renderCards()
if (galleryStage) initVehicle()