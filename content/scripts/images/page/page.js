// Page de contrôle des images : chaque changement est enregistré tout de suite dans la fiche, sur ce PC.
import { lastProgressInside, ZOOM_CHOICE_MS, zoomProgress, zoomView } from '/zoom.js'
import { filterViews, nextImage, sortViews, statusOf, STATUSES, summaryText } from '/order.js'

const $ = (id) => document.getElementById(id)
const FRAME = { width: 748, height: 474 }
const LETTERS = ['A', 'B', 'C', 'D']
const CHECKS = {
  license: 'J’ai relu la licence sur la page de la source.',
  people: 'Aucune personne d’aujourd’hui reconnaissable (tableaux anciens acceptés).',
  marks: 'Ni marque, ni affiche, ni personnage, ni œuvre protégée.',
  answers: 'La bonne réponse est juste, les trois autres sont fausses.',
  difficulty: 'Le départ n’est ni trop facile ni impossible.',
}

let views = []
let themes = []
let current = null
// Liste affichée quand l'image en cours a été ouverte : sert à trouver la suivante.
let openOrder = []
let animation = 0
let saveTimer = 0
let renderedKey = ''

const view = () => views.find((item) => item.fiche.id === current)
const shownViews = () => filterViews(sortViews(views, themes), { theme: $('filterTheme').value, status: $('filterStatus').value })
const GROUPS = { todo: 'À contrôler', changed: 'À contrôler', started: 'À terminer', approved: 'Approuvées', rejected: 'Refusées' }

async function call(action, body = {}) {
  const id = current
  const response = await fetch(`/api/${id}/${action}`, { method: 'POST', body: JSON.stringify(body) })
  if (!response.ok) throw new Error(await response.text())
  const updated = await response.json()
  views = views.map((item) => (item.fiche.id === id ? updated : item))
  return updated
}

function showMessage(text) {
  $('message').textContent = text
}

// Enregistre un changement, puis refait les deux fichiers si l'image elle-même a changé.
async function save(change) {
  try {
    await call('changer', change)
    showMessage('Enregistré.')
    draw()
    await render()
  } catch (error) {
    showMessage(error.message)
  }
}

function saveSoon(change) {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => save(change), 250)
}

// --- Recul : mêmes fichiers et même calcul que la TV ---

function sceneOf({ fiche }) {
  return { imageWidth: 1600, imageHeight: 1014, frameWidth: FRAME.width, frameHeight: FRAME.height, focus: fiche.focus, factor: fiche.zoom }
}

function showProgress(progress) {
  const item = view()
  const scene = sceneOf(item)
  const place = zoomView(scene, progress)
  const area = item.detailArea
  const put = (image, left, top, width, height) => {
    image.style.width = `${width}px`
    image.style.height = `${height}px`
    image.style.transform = `translate(${left}px, ${top}px)`
  }
  put($('full'), place.left, place.top, place.width, place.height)
  put($('detail'), place.left + area.x * place.width, place.top + area.y * place.height, area.width * place.width, area.height * place.height)
  $('detail').hidden = progress > (lastProgressInside(scene, area) ?? -1)
  $('progress').value = String(Math.round(progress * 1000))
  $('zoomNow').textContent = `Grossissement : × ${place.zoom.toFixed(1).replace('.', ',')}`
}

function stop() {
  cancelAnimationFrame(animation)
  $('play').textContent = '▶ Voir le recul (20 s)'
  animation = 0
}

function play() {
  if (animation) return stop()
  const start = performance.now()
  $('play').textContent = '■ Arrêter'
  const tick = (now) => {
    const elapsed = Math.max(0, now - start)
    showProgress(zoomProgress(elapsed, ZOOM_CHOICE_MS))
    if (elapsed >= ZOOM_CHOICE_MS) return stop()
    animation = requestAnimationFrame(tick)
  }
  animation = requestAnimationFrame(tick)
}

async function render() {
  const { fiche } = view()
  const key = JSON.stringify([fiche.id, fiche.crop, fiche.focus, fiche.zoom])
  if (key === renderedKey) return
  stop()
  renderedKey = key
  $('loading').hidden = false
  try {
    await call('rendre')
    if (renderedKey !== key) return
    const load = (id, name) => new Promise((resolve, reject) => {
      $(id).onload = resolve
      $(id).onerror = () => reject(new Error('Aperçu illisible.'))
      $(id).src = `/rendu/${fiche.id}/${name}?${Date.now()}`
    })
    await Promise.all([load('full', 'entiere'), load('detail', 'detail')])
    showProgress(0)
  } catch (error) {
    renderedKey = ''
    showMessage(error.message)
  }
  $('loading').hidden = true
}

// --- Affichage ---

function drawList() {
  $('summary').textContent = summaryText(views)
  const shown = shownViews()
  $('empty').hidden = shown.length > 0
  const nav = document.querySelector('nav')
  const place = nav.scrollTop
  let group = ''
  $('list').replaceChildren(...shown.flatMap((item) => {
    const { fiche } = item
    const status = statusOf(item)
    const heading = GROUPS[status] === group ? [] : [Object.assign(document.createElement('li'), { className: 'group', textContent: GROUPS[status] })]
    group = GROUPS[status]
    const button = document.createElement('button')
    button.type = 'button'
    button.setAttribute('aria-current', String(fiche.id === current))
    const image = document.createElement('img')
    image.src = `/apercu/${fiche.id}`
    image.alt = ''
    const label = document.createElement('span')
    label.textContent = fiche.options[fiche.correctIndex] || fiche.id
    const small = document.createElement('small')
    small.textContent = `${fiche.theme}, ${STATUSES[status].toLowerCase()}`
    label.append(small)
    button.append(image, label)
    button.onclick = () => open(fiche.id)
    const row = document.createElement('li')
    row.append(button)
    return [...heading, row]
  }))
  // Une image qui change de zone ne fait pas défiler la liste.
  nav.scrollTop = place
}

function placeCrop(crop, focus) {
  const { fiche, ratio } = view()
  const scale = $('preview').clientWidth / fiche.source.width
  const height = crop.width / ratio
  Object.assign($('crop').style, { left: `${crop.x * scale}px`, top: `${crop.y * scale}px`, width: `${crop.width * scale}px`, height: `${height * scale}px` })
  Object.assign($('focus').style, { left: `${(crop.x + focus.x * crop.width) * scale}px`, top: `${(crop.y + focus.y * height) * scale}px` })
}

const setIfIdle = (input, value) => {
  if (document.activeElement !== input) input.value = value
}

function draw() {
  const item = view()
  const { fiche } = item
  const { source } = fiche
  drawList()
  $('main').hidden = false
  $('title').textContent = `${fiche.theme} : ${fiche.options[fiche.correctIndex] || 'à compléter'}`
  $('reason').textContent = fiche.reason
  $('state').textContent = STATUSES[statusOf(item)]
  $('state').dataset.state = statusOf(item)
  const problem = (kind) => (text) => Object.assign(document.createElement('p'), { className: kind, textContent: text })
  $('problems').replaceChildren(...item.errors.map(problem('error')), ...item.warnings.map(problem('warning')))

  const zoomText = `× ${String(fiche.zoom).replace('.', ',')}`
  $('zoom').max = String(item.maxZoom ?? 5)
  $('zoom').disabled = item.maxZoom === null || item.maxZoom === 5
  $('zoom').value = String(fiche.zoom)
  $('zoomValue').textContent = item.maxZoom === null ? 'image trop petite' : `${zoomText} (maximum × ${String(item.maxZoom).replace('.', ',')})`

  $('cropSize').min = String(Math.min(item.minWidth, item.largestCrop.width))
  $('cropSize').max = String(item.largestCrop.width)
  $('cropSize').value = String(fiche.crop.width)
  $('cropValue').textContent = `${fiche.crop.width} × ${Math.round(fiche.crop.width / item.ratio)} px`
  placeCrop(fiche.crop, fiche.focus)

  setIfIdle($('shortTitle'), fiche.shortTitle ?? '')
  $('shortTitleCheck').hidden = !fiche.shortTitle || !fiche.shortTitleToCheck
  setIfIdle($('accepted'), fiche.acceptedAnswers.join(', '))
  setIfIdle($('visibleClue'), fiche.visibleClue ?? '')
  setIfIdle($('note'), fiche.note ?? '')
  $('difficulty').value = String(fiche.difficulty)
  fiche.options.forEach((option, index) => {
    const row = $('options').children[index]
    const [radio, input, count, author] = [row.children[0], row.children[2], row.children[3], row.children[4]]
    radio.checked = index === fiche.correctIndex
    setIfIdle(input, option)
    count.textContent = `${option.length} / ${item.optionMax ?? 40}`
    setIfIdle(author, fiche.authors?.[index] ?? '')
    // Page rechargée mais commande pas relancée : elle ne sait pas encore enregistrer les auteurs.
    author.disabled = item.authorMax === undefined
    author.placeholder = author.disabled ? 'Relance la page' : 'Auteur (facultatif)'
  })
  $('authorsReminder').hidden = !fiche.authors

  const proof = item.proof ?? {}
  const lines = {
    Titre: source.title, Auteur: source.author, Source: source.sourceName, Licence: source.license, 'Lien de la licence': source.licenseUrl,
    'Texte relevé': proof.licenseText ?? 'preuve absente', 'Consultée le': proof.consultedAt ? new Date(proof.consultedAt).toLocaleString('fr-FR') : '–',
    Original: `${source.width} × ${source.height} px, ${source.file}`,
  }
  $('source').replaceChildren(...Object.entries(lines).flatMap(([name, value]) => [Object.assign(document.createElement('dt'), { textContent: name }), Object.assign(document.createElement('dd'), { textContent: value })]))
  $('sourceLink').href = source.pageUrl
  for (const name of Object.keys(CHECKS)) $(`check-${name}`).checked = fiche.checks[name]
  $('approve').disabled = item.errors.length > 0 || Object.keys(CHECKS).some((name) => !fiche.checks[name])
}

function open(id) {
  stop()
  clearTimeout(saveTimer)
  current = id
  openOrder = shownViews().map(({ fiche }) => fiche.id)
  renderedKey = ''
  showMessage('')
  document.activeElement?.blur()
  $('preview').onload = () => placeCrop(view().fiche.crop, view().fiche.focus)
  $('preview').src = `/apercu/${id}`
  draw()
  scrollTo(0, 0)
  void render()
}

// --- Gestes et champs ---

$('play').onclick = play
$('progress').oninput = () => {
  stop()
  showProgress(Number($('progress').value) / 1000)
}
$('zoom').oninput = () => {
  $('zoomValue').textContent = `× ${$('zoom').value.replace('.', ',')}`
  saveSoon({ zoom: Number($('zoom').value) })
}

// Glisser déplace le cadre, cliquer sans bouger place le point de départ.
let drag = null
$('editor').onpointerdown = (event) => {
  $('editor').setPointerCapture(event.pointerId)
  drag = { x: event.clientX, y: event.clientY, crop: { ...view().fiche.crop }, moved: false }
}
$('editor').onpointermove = (event) => {
  if (!drag) return
  const { fiche, ratio } = view()
  const scale = $('preview').clientWidth / fiche.source.width
  if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 4) drag.moved = true
  if (!drag.moved) return
  const limit = (value, max) => Math.min(Math.max(0, value), max)
  drag.next = {
    width: drag.crop.width,
    x: limit(drag.crop.x + (event.clientX - drag.x) / scale, fiche.source.width - drag.crop.width),
    y: limit(drag.crop.y + (event.clientY - drag.y) / scale, fiche.source.height - drag.crop.width / ratio),
  }
  placeCrop(drag.next, fiche.focus)
}
$('editor').onpointerup = (event) => {
  const { fiche, ratio } = view()
  const scale = $('preview').clientWidth / fiche.source.width
  const box = $('preview').getBoundingClientRect()
  const done = drag
  drag = null
  if (done?.next) return void save({ crop: done.next })
  const x = ((event.clientX - box.left) / scale - fiche.crop.x) / fiche.crop.width
  const y = ((event.clientY - box.top) / scale - fiche.crop.y) / (fiche.crop.width / ratio)
  if (x >= 0 && x <= 1 && y >= 0 && y <= 1) void save({ focus: { x, y } })
}
$('cropSize').oninput = () => {
  const { fiche, ratio } = view()
  const width = Number($('cropSize').value)
  // Le cadre grandit ou rétrécit autour de son centre.
  const shift = (fiche.crop.width - width) / 2
  const crop = {
    width,
    x: Math.min(Math.max(0, fiche.crop.x + shift), fiche.source.width - width),
    y: Math.min(Math.max(0, fiche.crop.y + shift / ratio), fiche.source.height - width / ratio),
  }
  placeCrop(crop, fiche.focus)
  $('cropValue').textContent = `${width} × ${Math.round(width / ratio)} px`
  saveSoon({ crop })
}

$('options').replaceChildren(...LETTERS.map((letter, index) => {
  const row = Object.assign(document.createElement('div'), { className: 'option' })
  const radio = Object.assign(document.createElement('input'), { type: 'radio', name: 'correct', title: 'Bonne réponse' })
  radio.setAttribute('aria-label', `Bonne réponse : ${letter}`)
  radio.onchange = () => save({ correctIndex: index })
  const input = Object.assign(document.createElement('input'), { type: 'text', maxLength: 60 })
  input.setAttribute('aria-label', `Proposition ${letter}`)
  input.onchange = () => save({ options: [...$('options').children].map((item) => item.children[2].value) })
  const author = Object.assign(document.createElement('input'), { type: 'text', maxLength: 40, className: 'author' })
  author.setAttribute('aria-label', `Auteur de la proposition ${letter}`)
  author.onchange = () => save({ authors: [...$('options').children].map((item) => item.children[4].value) })
  row.append(radio, Object.assign(document.createElement('b'), { textContent: letter }), input, document.createElement('span'), author)
  return row
}))
$('checks').replaceChildren(...Object.entries(CHECKS).map(([name, text]) => {
  const label = document.createElement('label')
  const box = Object.assign(document.createElement('input'), { type: 'checkbox', id: `check-${name}` })
  box.onchange = () => save({ checks: { [name]: box.checked } })
  label.append(box, ` ${text}`)
  return label
}))
$('shortTitle').onchange = () => save({ shortTitle: $('shortTitle').value })
$('shortTitleOk').onclick = () => save({ shortTitleToCheck: false })
$('accepted').onchange = () => save({ acceptedAnswers: $('accepted').value.split(',') })
$('visibleClue').onchange = () => save({ visibleClue: $('visibleClue').value })
$('note').onchange = () => save({ note: $('note').value })
$('difficulty').onchange = () => save({ difficulty: Number($('difficulty').value) })

async function decide(decision) {
  try {
    await call('decider', { decision })
    showMessage(STATUSES[statusOf(view())])
    draw()
  } catch (error) {
    showMessage(error.message)
  }
}
$('approve').onclick = () => decide('approved')
$('reject').onclick = () => decide('rejected')
$('reset').onclick = () => decide('pending')
$('next').onclick = () => open(nextImage(openOrder, current, views))
for (const id of ['filterTheme', 'filterStatus']) {
  $(id).onchange = () => {
    drawList()
    openOrder = shownViews().map(({ fiche }) => fiche.id)
  }
}
addEventListener('resize', () => current && placeCrop(view().fiche.crop, view().fiche.focus))

const addChoice = (id, value, text) => $(id).append(new Option(text, value))
themes = await (await fetch('/themes.json')).json()
for (const theme of themes) addChoice('filterTheme', theme, theme)
for (const [status, text] of Object.entries(STATUSES)) addChoice('filterStatus', status, text)
views = await (await fetch('/api/images')).json()
if (views.length > 0) open(sortViews(views, themes)[0].fiche.id)
else $('summary').textContent = 'Aucune image. Lance d’abord npm run images:add.'
