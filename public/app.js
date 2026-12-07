const boardSize = 16

const portraitExtensions = ['jpg', 'jpeg', 'png', 'webp', 'avif']
const characterId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const series = []
const characters = new Map()
const selection = new Set()
let catalogStatus = 'loading'
let catalogError = ''

const app = document.querySelector('#app')
const start = app.innerHTML
const instructions = document.querySelector('#instructions')
const secret = document.querySelector('#secret')
const secretCard = document.querySelector('#secret-card')
const share = document.querySelector('#share')
const shareURL = document.querySelector('#share-url')
const shareStatus = document.querySelector('#share-status')

let board = []
let round
const progress = new Map()
const portraits = new Map()

const icons = {
  back: '<path d="m15 18-6-6 6-6"/>',
  link: '<path d="M10 13a4 4 0 0 0 6 .5l4-4a4 4 0 0 0-5.7-5.7L12 6m2 5a4 4 0 0 0-6-.5l-4 4a4 4 0 0 0 5.7 5.7L12 18"/>',
  card: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 10h6m-6 4h4"/>',
  cross: '<path d="m6 6 12 12M18 6 6 18"/>',
}

function icon(name, size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`
}

function escapeHtml(text) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

function parseCatalog(catalog) {
  if (!Array.isArray(catalog?.series) || catalog.series.length === 0) {
    throw new Error('Das Feld „series“ muss mindestens eine Buchreihe enthalten.')
  }

  const ids = new Set()
  const groups = catalog.series.map(group => {
    const { title, color = '#7d1731', characters: entries } = group ?? {}
    if (typeof title !== 'string' || !title.trim() || !entries || typeof entries !== 'object' ||
        Array.isArray(entries) || Object.keys(entries).length === 0) {
      throw new Error('Jede Reihe braucht einen Titel und mindestens eine Figur.')
    }
    if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) {
      throw new Error(`Die Farbe für „${title}“ muss ein Hex-Farbcode mit sechs Stellen sein.`)
    }

    const members = Object.entries(entries).map(([id, name]) => {
      if (!characterId.test(id) || ids.has(id) || typeof name !== 'string' || !name.trim()) {
        throw new Error(`„${id}“ braucht eine gültige, eindeutige ID und einen Anzeigenamen.`)
      }
      ids.add(id)
      return { id, name: name.trim(), title, color }
    })
    return { title, color, characters: members }
  })

  const defaults = catalog.defaultSelection ?? [...ids].slice(0, boardSize)
  if (!Array.isArray(defaults) || defaults.some(id => typeof id !== 'string')) {
    throw new Error('„defaultSelection“ muss eine Liste von Figuren-IDs sein.')
  }
  return { groups, defaults }
}

async function loadCatalog() {
  try {
    const response = await fetch(new URL('./buchreihen.json', import.meta.url))
    if (!response.ok) throw new Error('Die Datei ist nicht erreichbar.')
    const { groups, defaults } = parseCatalog(await response.json())

    series.push(...groups)
    for (const group of groups) {
      for (const character of group.characters) characters.set(character.id, character)
    }
    for (const id of defaults) {
      if (characters.has(id)) selection.add(id)
    }
    catalogStatus = 'ready'
  } catch (error) {
    catalogStatus = 'error'
    const detail = error instanceof SyntaxError ? 'Prüfe die JSON-Syntax.' : error.message
    catalogError = `Prüfe die Datei buchreihen.json. ${detail}`
  }

  if (location.hash) renderRoute()
}

function avatar(character) {
  return `<span class="avatar" data-portrait="${character.id}" style="--series-color:${character.color}" aria-hidden="true">${escapeHtml(Array.from(character.name)[0])}</span>`
}

function findPortrait(id) {
  if (!portraits.has(id)) {
    const find = async () => {
      for (const extension of portraitExtensions) {
        const url = new URL(`./characters/${id}.${extension}`, import.meta.url).href
        const image = new Image()
        image.src = url
        try {
          await image.decode()
          return url
        } catch {
          // Try the next supported extension.
        }
      }
      return null
    }
    portraits.set(id, find())
  }
  return portraits.get(id)
}

async function addPortraits(root) {
  const placeholders = [...root.querySelectorAll('.avatar[data-portrait]')]
  await Promise.all(placeholders.map(async placeholder => {
    const path = await findPortrait(placeholder.dataset.portrait)
    if (!path || !placeholder.isConnected) return
    const img = document.createElement('img')
    img.alt = ''
    img.addEventListener('error', () => img.remove(), { once: true })
    img.src = path
    placeholder.append(img)
  }))
}

function renderSelection() {
  app.innerHTML = `
    <section class="selection" aria-labelledby="selection-title">
      <header>
        <a class="icon-button" href="#" aria-label="Zum Start">${icon('back', 22)}</a>
        <h1 id="selection-title">Bücher wählen</h1>
      </header>
      ${series.map((group, index) => `
        <section class="series" style="--series-color:${group.color}" aria-labelledby="series-${index}">
          <header>
            <h2 id="series-${index}">${escapeHtml(group.title)}</h2>
            <button type="button" class="switch" role="switch" aria-labelledby="series-${index}" data-series="${index}"></button>
          </header>
          <div class="chips">
            ${group.characters.map(character => `
              <button type="button" class="chip" data-character="${character.id}">${escapeHtml(character.name)}</button>
            `).join('')}
          </div>
        </section>
      `).join('')}
      <footer>
        <p id="selection-count" aria-live="polite"></p>
        <p>Für das Brett werden ${boardSize} Figuren zufällig aus dem Lostopf gezogen.</p>
        <button type="button" class="button primary" data-action="create">Brett erstellen</button>
      </footer>
    </section>
  `
  updateSelection()
}

function updateSelection() {
  for (const toggle of app.querySelectorAll('[data-series]')) {
    const group = series[Number(toggle.dataset.series)]
    toggle.setAttribute('aria-checked', group.characters.some(character => selection.has(character.id)))
  }
  for (const chip of app.querySelectorAll('[data-character]')) {
    chip.setAttribute('aria-pressed', selection.has(chip.dataset.character))
  }
  const selected = selection.size
  const count = selected === 1 ? '1 Figur im Lostopf' : `${selected} Figuren im Lostopf`
  document.querySelector('#selection-count').textContent = selected < boardSize
    ? `${count} · Wähle mindestens ${boardSize}`
    : count
  app.querySelector('[data-action="create"]').disabled = selected < boardSize
}

function renderBoard() {
  app.innerHTML = `
    <section class="board" aria-labelledby="board-title">
      <header>
        <h1 id="board-title">Wer ist es?</h1>
        <p id="remaining" aria-live="polite"></p>
      </header>
      <div class="actions">
        <button type="button" class="button" data-action="share">${icon('link', 17)} Link teilen</button>
        <button type="button" class="button primary" data-action="secret">${icon('card', 18)} <span>Karte ziehen</span></button>
      </div>
      <div class="grid" aria-label="Spielfiguren">
        ${board.map(character => `
          <button type="button" class="card" data-card="${character.id}" aria-label="${escapeHtml(character.name)} umdrehen">
            <span class="card-face">${avatar(character)}<span class="card-caption">${escapeHtml(character.name)}</span></span>
            <span class="card-back" hidden>${icon('cross')}</span>
          </button>
        `).join('')}
      </div>
      <div class="board-footer"><a href="#auswahl">Neues Brett</a></div>
    </section>
  `
  for (const card of app.querySelectorAll('[data-card]')) updateCard(card)
  updateBoardStatus()
  addPortraits(app)
}

function updateCard(card) {
  const flipped = round.flipped.has(card.dataset.card)
  card.setAttribute('aria-pressed', flipped)
  card.querySelector('.card-face').hidden = flipped
  card.querySelector('.card-back').hidden = !flipped
}

function updateBoardStatus() {
  document.querySelector('#remaining').textContent = `${board.length - round.flipped.size} von ${board.length} übrig`
  app.querySelector('[data-action="secret"] span').textContent = round.secret ? 'Karte ansehen' : 'Karte ziehen'
}

function storageKey() {
  return 'wer-ist-es:' + location.hash
}

function randomIndex(length) {
  const value = crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32
  return Math.floor(value * length)
}

function shuffle(ids) {
  for (let index = ids.length - 1; index > 0; index--) {
    const other = randomIndex(index + 1)
    const id = ids[index]
    ids[index] = ids[other]
    ids[other] = id
  }
  return ids
}

function loadRound(ids) {
  const key = storageKey()
  if (progress.has(key)) return progress.get(key)

  let saved
  try {
    saved = JSON.parse(sessionStorage.getItem(key))
  } catch {
    // The game also works when storage is disabled.
  }

  const flipped = Array.isArray(saved?.flipped) ? saved.flipped.filter(id => ids.has(id)) : []
  const validOrder = Array.isArray(saved?.order) && saved.order.length === ids.size &&
    new Set(saved.order).size === ids.size && saved.order.every(id => ids.has(id))
  const state = {
    order: validOrder ? saved.order : shuffle([...ids]),
    flipped: new Set(flipped),
    secret: ids.has(saved?.secret) ? saved.secret : null,
  }
  progress.set(key, state)
  return state
}

function saveRound() {
  try {
    sessionStorage.setItem(storageKey(), JSON.stringify({ ...round, flipped: [...round.flipped] }))
  } catch {
    // The in-memory state still keeps the round playable.
  }
}

function renderRoute() {
  for (const dialog of [instructions, secret, share]) dialog.close()
  const [route, query] = location.hash.slice(1).split('?')

  if (['auswahl', 'brett'].includes(route) && catalogStatus !== 'ready') {
    app.innerHTML = catalogStatus === 'loading'
      ? '<section class="board"><p role="status">Buchreihen werden geladen …</p></section>'
      : `<section class="board empty">
          <h1>Buchreihen konnten nicht geladen werden</h1>
          <p>${escapeHtml(catalogError)}</p>
          <a class="button" href="#">Zum Start</a>
        </section>`
  } else if (route === 'auswahl') {
    renderSelection()
  } else if (route === 'brett') {
    const ids = new Set(new URLSearchParams(query).get('figuren')?.split(','))
    if (ids.size !== boardSize || [...ids].some(id => !characters.has(id))) {
      app.innerHTML = `
        <section class="board empty">
          <h1>Brett nicht gefunden</h1>
          <p>Ein Brett-Link muss genau 16 verschiedene Figuren enthalten.</p>
          <a class="button primary" href="#auswahl">Eigenes Brett erstellen</a>
        </section>
      `
      return
    }
    round = loadRound(ids)
    board = round.order.map(id => characters.get(id))
    saveRound()
    renderBoard()
  } else {
    app.innerHTML = start
  }
  window.scrollTo(0, 0)
}

function showSecret(redraw = false) {
  if (!round.secret || redraw) {
    const pool = board.filter(character => character.id !== round.secret)
    round.secret = pool[randomIndex(pool.length)].id
    saveRound()
  }

  const character = board.find(item => item.id === round.secret)
  secretCard.innerHTML = `${avatar(character)}<div class="card-caption"><h3>${escapeHtml(character.name)}</h3><p>${escapeHtml(character.title)}</p></div>`
  addPortraits(secretCard)
  updateBoardStatus()
  if (!secret.open) secret.showModal()
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(shareURL.value)
    shareStatus.textContent = 'Link kopiert.'
  } catch {
    shareURL.focus()
    shareURL.select()
    shareStatus.textContent = 'Kopiere den markierten Link.'
  }
}

const actions = {
  instructions: () => instructions.showModal(),
  create: () => {
    if (selection.size < boardSize) return
    const ids = shuffle([...selection]).slice(0, boardSize)
    const token = Array.from(crypto.getRandomValues(new Uint32Array(2)), value => value.toString(36)).join('-')
    location.hash = `brett?figuren=${ids.join(',')}&runde=${token}`
  },
  secret: () => showSecret(),
  redraw: () => showSecret(true),
  share: () => {
    shareURL.value = location.href
    shareStatus.textContent = ''
    share.showModal()
  },
  copy: copyLink,
}

document.addEventListener('click', event => {
  const button = event.target.closest('button')
  if (!button) return
  const { action, character, series: groupIndex, card } = button.dataset

  if (action) {
    actions[action]()
  } else if (character) {
    if (selection.has(character)) selection.delete(character)
    else selection.add(character)
    updateSelection()
  } else if (groupIndex !== undefined) {
    const group = series[Number(groupIndex)]
    const enabled = group.characters.some(item => selection.has(item.id))
    for (const item of group.characters) {
      if (enabled) selection.delete(item.id)
      else selection.add(item.id)
    }
    updateSelection()
  } else if (card) {
    if (round.flipped.has(card)) round.flipped.delete(card)
    else round.flipped.add(card)
    saveRound()
    updateCard(button)
    updateBoardStatus()
  }
})

secret.addEventListener('close', () => secretCard.replaceChildren())
window.addEventListener('hashchange', renderRoute)
renderRoute()
loadCatalog()
