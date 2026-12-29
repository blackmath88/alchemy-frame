import { scenes } from '../fixtures/scenes.js'
const style = document.body.className,
  physical = style === 'physical',
  world = style === 'world',
  instrument = style === 'instrument'
const root = document.querySelector('#app'),
  status = document.querySelector('#status')
const query = new URLSearchParams(location.search),
  titles = {
    birthday: 'Geburtstag',
    festival: 'Festival',
    campaign: 'Kampagne',
  }
const mode = Object.hasOwn(scenes, query.get('mode'))
    ? query.get('mode')
    : 'birthday',
  stations = scenes[mode],
  fest = mode === 'festival',
  camp = mode === 'campaign'
let station =
  stations.find((s) => s[0] === query.get('station')) || stations[fest ? 4 : 0]
const demo = query.get('demo') === '1'
const key = 'frame04.' + style + (demo ? '.demo' : ''),
  read = () =>
    JSON.parse(
      localStorage.getItem(key) || '{"seq":0,"photos":[],"printers":[]}',
    )
let db = read(),
  view = query.get('view') || (world ? 'map' : 'camera'),
  draft,
  selected = Number(query.get('photo')) || null,
  timer,
  zoom = 0,
  look = 0,
  notice,
  step = 0
const scope = () => station[3] || 'festival',
  album = () => db.photos.filter((p) => p.scope === scope()),
  current = () =>
    selected ? album().find((p) => p.seq === selected) : album()[0]
const instant =
    matchMedia('(prefers-reduced-motion: reduce)').matches ||
    query.get('speed') === 'instant',
  slow = query.get('speed') === 'slow' ? 3 : 1
document.body.style.setProperty('--time', instant ? '0s' : 260 * slow + 'ms')
const pad = (n) => String(n).padStart(2, '0'),
  code = (p) => p.station + '·' + String(p.seq).padStart(4, '0')
const lens = () => ({
  src: station[2],
  station: station[0],
  scope: scope(),
  zoom,
  look,
})
if (demo && !album().length) {
  db.photos.unshift({
    ...lens(),
    seq: ++db.seq,
    approved: fest && station[0] === 'E' && view === 'stage',
    ready: fest && station[0] === 'E' && view === 'stage',
  })
  persist()
}
document.body.classList.toggle('instant', instant)
const icons = {
  album: 'M3 5h18v15H3z M7 5v15 M10 9h7',
  camera: 'M2 7h5l2-3h6l2 3h5v13H2z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  back: 'M20 12H4m7-7-7 7 7 7',
  print: 'M6 8V3h12v5 M6 17H3V8h18v9h-3 M6 14h12v7H6z',
  map: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16 M15 5v16',
  path: 'M6 6h11a3 3 0 0 1 0 6H7a3 3 0 0 0 0 6h11m-3-3 3 3-3 3 M6 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  heart: 'M12 21 3 12C-2 4 8 1 12 7c4-6 14-3 9 5z',
}
const icon = (name) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
  icons[name] +
  '"/></svg>'
const btn = (id, label, cls = '', attrs = '') =>
  '<button data-do="' +
  id +
  '" class="' +
  cls +
  '" ' +
  attrs +
  '>' +
  label +
  '</button>'
const img = (p) =>
  `<span class="photo ${p.square ? 'square' : ''}" data-photo="${p.seq || 0}"><img alt="${p.src === 'artist.webp' ? 'Lachende Musikerin mit Kopfhörern am See' : p.src === 'party.webp' ? 'Zwei lachende Gäste mit Partyhüten' : 'Szene · ' + stations.find((s) => s[0] === p.station)[1]}" src="../shared/${p.src}" style="transform:scale(${1 + p.zoom * 0.23});filter:${['none', 'grayscale(1)', 'sepia(.54) saturate(1.4)'][p.look]}">${p.parent ? '<b class="star" aria-label="Stern">✹</b>' : ''}</span>`
const label = (p) =>
  code(p) + (p.parent ? ' · Kopie von ' + p.parent : ' · Original')
const paper = (p) =>
  '<figure>' + img(p) + '<figcaption>' + label(p) + '</figcaption></figure>'
const camera = () => btn('camera', icon('camera') + ' Kamera')
const back = () =>
  btn(world ? 'map' : 'camera', icon('back') + (world ? 'Karte' : 'Zur Kamera'))
const routeLabel = physical
  ? 'Gehäuse öffnen'
  : world
    ? 'Weg verfolgen'
    : 'Signalweg'
const stationBtn = (s, i) =>
  btn(
    'station' + i,
    '<b>' + s[0] + '</b> ' + s[1],
    'station',
    'aria-pressed="' + (s === station) + '"',
  )
const roles = () =>
  fest
    ? btn('wall', 'Regie') +
      btn('queue', 'Freigabe') +
      '<a href="?mode=festival&view=stage' +
      (demo ? '&demo=1' : '') +
      '" data-do="stage" target="_blank" rel="noopener">Bühne ↗</a>' +
      btn('pickup', 'Abholung')
    : camp
      ? btn('overview', 'Zentrale')
      : ''
const albumBtn = () =>
  btn('album', icon('album') + ' Album ' + pad(album().length), 'album')
function header() {
  return (
    `<header><strong><i aria-hidden="true"></i>FRAME</strong><nav>${Object.entries(
      titles,
    )
      .map(
        ([k, t]) =>
          '<a href="?mode=' +
          k +
          (demo ? '&demo=1' : '') +
          (slow === 3 ? '&speed=slow' : instant ? '&speed=instant' : '') +
          '" ' +
          (k === mode ? 'aria-current="page"' : '') +
          '>' +
          t +
          '</a>',
      )
      .join('')}</nav>${albumBtn()}</header>` +
    (view === 'map'
      ? ''
      : `<div class="tools" role="navigation" aria-label="Orte und Rollen">${world && view === 'camera' ? btn('map', icon('map') + ' Karte') : ''}${stations.length > 1 ? stations.map(stationBtn).join('') + '<select class="compact" aria-label="Standort">' + stations.map((s, i) => '<option value="' + i + '" ' + (station === s ? 'selected' : '') + '>' + s[0] + ' · ' + s[1] + '</option>').join('') + '</select>' : ''}${roles()}</div>`)
  )
}
function map() {
  const spots = fest
    ? [
        [21, 73],
        [26, 23],
        [13, 48],
        [73, 72],
        [48, 46],
      ]
    : camp
      ? [
          [26, 21],
          [45, 51],
          [73, 33],
        ]
      : [[48, 45]]
  const pin = (x, y, id, text) =>
    btn(
      id,
      text,
      'pin',
      (id.startsWith('station') && fest
        ? 'aria-label="' +
          text.slice(-1) +
          ' · ' +
          stations[Number(id.slice(-1))][1] +
          '" '
        : '') +
        'style="left:' +
        x +
        '%;top:' +
        y +
        '%"',
    )
  return `<section class="park ${mode}" aria-label="Gelände">${spots.map(([x, y], i) => pin(x, y, 'station' + i, icon('camera') + (stations.length === 1 ? 'Fotobox' : camp ? stations[i][1] : stations[i][0]))).join('')}
${fest ? '<a class="pin" style="left:83%;top:15%" href="?mode=festival&view=stage' + (demo ? '&demo=1' : '') + '" target="_blank" rel="noopener">Bühne ↗</a>' + pin(49, 80, 'pickup', 'Abholung') + pin(64, 27, 'queue', 'Freigabe') : camp ? pin(49, 78, 'overview', 'Zentrale') : pin(20, 62, 'album', 'Fotoalbum') + pin(74, 72, 'trace', 'Fotoweg')}
</section><div class="legend"><h1>${fest ? 'Am See' : camp ? 'Drei Orte' : 'Gartenfest'}</h1>${fest ? btn('wall', 'Regie') : camp ? btn('overview', 'Standorte') : camera()}</div>`
}
const filters = () =>
  ['Farbe', 'S/W', 'Warm']
    .map((s, i) =>
      btn(
        'look' + i,
        (instrument ? img({ ...lens(), look: i }) : '') + s,
        '',
        'aria-pressed="' + (look === i) + '"',
      ),
    )
    .join('')
function booth() {
  const shoot = btn(
    'shoot',
    '<span></span><em>Auslösen</em>',
    'shutter',
    'aria-label="Auslösen"',
  )
  const dial = btn(
    'zoom',
    ['1×', '1,2×', '1,5×'][zoom],
    'dial',
    'aria-label="' + ['1×', '1,2×', '1,5×'][zoom] + ' Ausschnitt ändern"',
  )
  const finder = `<div class="finder">${img(lens())}<div class="marks"></div><small>● &nbsp; ${fest ? 'Kamera ' + station[0] : '3 · 2 · 1'}</small><output aria-live="polite"></output></div>`
  const counter =
    '<div class="counter"><small>BILD</small> ' +
    pad(album().length + 1) +
    '</div>'
  if (physical)
    return `<section class="case"><div class="plate"><h1>${station[1]}</h1><span>F–04 &nbsp; / &nbsp; SOFORTBILD</span></div><div class="body">${finder}<div class="hardware">${counter}${shoot}${dial}<i class="speaker"></i></div></div><div class="slot"></div></section><div class="film">${filters()}</div>`
  if (world)
    return `<section class="tent"><h1>${station[1]}</h1>${finder}<div class="actions">${dial}${shoot}${albumBtn()}</div></section>`
  return `<div class="readout"><h1>${station[1]}</h1><span>35 MM &nbsp; / &nbsp; ƒ 2.8 &nbsp; / &nbsp; ISO 200</span>${counter}</div><section class="console"><div class="rail"></div>${finder}<div class="rail"></div></section><div class="deck"><div class="film">${filters()}</div>${shoot}<div class="optics">${dial}${albumBtn()}</div></div>`
}
const empty = (msg = 'Noch keine Fotos') => '<h1>' + msg + '</h1>' + camera()
function gallery(list, queue = false) {
  return (
    '<div class="grid">' +
    list
      .map(
        (p) =>
          '<article>' +
          btn('open' + p.seq, paper(p), 'thumb') +
          (queue
            ? moderate(p)
            : '<small>' +
              (p.approved ? 'Auf der Bühne' : 'Privat') +
              (p.fav ? ' ♥' : '') +
              '</small>') +
          '</article>',
      )
      .join('') +
    '</div>'
  )
}
function moderate(p) {
  return p.station !== 'E'
    ? '<p>Nur Abholung</p>'
    : btn(
        'toggle' + p.seq,
        p.approved
          ? 'Zurückziehen'
          : p.ready
            ? 'Für Bühne freigeben'
            : 'Vorschau erstellen',
        'primary',
      ) +
        '<small>' +
        (p.approved
          ? 'Auf der Bühne'
          : p.ready
            ? 'Vorschau · privat'
            : 'Privat') +
        '</small>'
}
function trace(p) {
  if (!p) return empty('Zuerst ein Foto speichern')
  const connected = db.printers.includes(scope())
  const add = btn(
    'connect',
    world ? '+ Druckzelt' : physical ? 'Drucker einsetzen' : '+ Drucker',
    'primary',
  )
  const destination = connected
    ? btn(
        'print',
        icon('print') + (world ? 'Druckzelt' : 'Drucker'),
        'destination',
      )
    : add
  const origin = btn(
    'detail',
    img(p) + '<span>' + code(p) + '</span>',
    'origin',
  )

  const route = physical
    ? `<div class="cutaway">${origin}<div class="mechanism"><small>SPEICHER</small><b>Album · ${pad(album().length)}</b><div class="rollers"></div>${destination}<div class="slot"></div></div></div>`
    : world
      ? `<div class="trail">${origin}<svg viewBox="0 0 300 200" preserveAspectRatio="none" aria-hidden="true"><path d="M50 65Q80 160 147 119"/><path class="${connected ? 'linked' : ''}" d="M147 119Q211 104 231 45"/></svg>${btn('locate', 'Album', 'place')}${destination}</div>`
      : `<div class="patch">${origin}<div class="channels"><div><small>01</small><b>Album</b><span>● Gespeichert</span></div><div><small>02</small>${destination}<span>${connected ? '● ' + pad(p.prints || 0) + (p.prints === 1 ? ' Druck' : ' Drucke') : 'Offen'}</span></div></div></div>`
  const lessons = [
    'Dein Foto liegt im Album dieses Browsers. Es bleibt nach dem Neuladen erhalten.',
    connected
      ? 'Der Drucker ist bereit. Erst ein Druckauftrag erzeugt Papier.'
      : 'Was passiert, wenn ein Drucker dazukommt?',
    connected
      ? 'Das Album bleibt. Ein neuer Weg führt zur Druckwarteschlange.'
      : 'Das Album genügt für einen Stern auf einer Kopie. Der Infrastrukturplan bleibt leer.',
    'Effect kann eine Druckvorschau gegen einen anderen lokalen Dienst tauschen. Dafür muss nichts bereitgestellt werden.',
    'Alchemy kann eine eigenständige, dauerhafte Warteschlange anlegen und später abgleichen. Die Freigabe bleibt beim Menschen.',
    'Hier gespeichert · ' +
      code(p) +
      ' / ' +
      (connected ? 'Druckweg simuliert' : 'Nur Album') +
      ' / ' +
      (p.prints === 1 ? '1 Druck' : (p.prints || 0) + ' Drucke') +
      ' (simuliert). Keine Ressourcen angelegt.',
  ]
  return `<section class="trace"><h1>${routeLabel}</h1>${route}<div class="lesson" aria-live="polite"><small>${step + 1} / 6 &nbsp; ${['Foto', 'Aktivität', 'Architektur', 'Effect', 'Alchemy', 'Nachweis'][step]}</small><p>${lessons[step]}</p><div class="actions">${step ? btn('prev', 'Zurück') : ''}${step < 5 ? btn('next', 'Weiter', 'primary') : btn('detail', 'Zum Foto')}${connected ? btn('print', 'Drucken') : ''}</div></div></section>`
}
function photoCount(id) {
  const n = db.photos.filter((p) => p.scope === id).length
  return n === 1 ? '1 Foto' : n + ' Fotos'
}
function panel() {
  const p = current(),
    list = album()
  switch (view) {
    case 'map':
      return map()
    case 'camera':
      return booth()
    case 'review':
      return (
        '<h1 class="sr">Aufnahme prüfen</h1><div class="develop">' +
        img(draft) +
        '</div><div class="actions">' +
        btn('retake', 'Noch mal') +
        btn('save', 'Speichern', 'primary') +
        '</div>'
      )
    case 'album':
      return list.length
        ? '<h1>Album · ' +
            (camp ? station[1] : titles[mode]) +
            '</h1>' +
            gallery(list)
        : empty()
    case 'detail':
      return p
        ? '<h1 class="sr">Dein Foto</h1>' +
            paper(p) +
            '<p>' +
            (p.approved ? 'Auf der Bühne' : 'Privat') +
            (fest ? ' · Abholcode ' + code(p) : '') +
            '</p><div class="actions">' +
            btn(
              'fav',
              icon('heart') + (p.fav ? 'Markiert' : 'Merken'),
              '',
              'aria-pressed="' + !!p.fav + '"',
            ) +
            (!p.parent ? btn('copy', '✹ Sternkopie') : '') +
            btn('print', icon('print') + 'Drucken') +
            btn('trace', icon('path') + routeLabel, 'primary') +
            '</div>' +
            camera()
        : empty()
    case 'print':
      return p
        ? '<h1>Druckvorschau</h1><div class="strip">' +
            img(p) +
            img(p) +
            code(p) +
            '</div><div class="actions">' +
            btn('detail', 'Zum Foto') +
            btn(
              'order',
              db.printers.includes(scope())
                ? 'Streifen drucken'
                : 'Drucker verbinden & drucken',
              'primary',
            ) +
            '</div><p>Simulation · ' +
            (p.prints === 1 ? '1 Druck' : (p.prints || 0) + ' Drucke') +
            '</p>'
        : empty()
    case 'trace':
      return trace(p)
    case 'overview':
      if (camp)
        return (
          '<h1>Cola Coca · Zentrale</h1><p>Simulation · getrennte Alben</p><div class="grid">' +
          stations
            .map((s, i) => btn('station' + i, s[1] + ' · ' + photoCount(s[3])))
            .join('') +
          '</div>'
        )
      break
    case 'wall':
      if (fest)
        return (
          '<h1>Regie · fünf Kameras</h1><div class="grid">' +
          stations
            .map((s, i) =>
              btn(
                'station' + i,
                img({ ...lens(), station: s[0], src: s[2] }) +
                  s[0] +
                  ' · ' +
                  s[1],
                'thumb',
              ),
            )
            .join('') +
          '</div>'
        )
      break
    case 'queue':
      if (fest)
        return (
          '<h1>Freigabe · Regie</h1><p>Nur Fotos aus der Artist Lounge dürfen auf die Bühne.</p>' +
          (list.length ? gallery(list, true) : empty())
        )
      break
    case 'stage':
      if (fest)
        return (
          '<h1>Bühne · Publikum</h1><div class="audience">' +
          (list.some((p) => p.approved)
            ? list
                .filter((p) => p.approved)
                .map(paper)
                .join('')
            : '<div class="vacant">Noch keine Freigabe</div>') +
          '</div>'
        )
      break
    case 'pickup':
      if (fest)
        return '<h1>Abholung</h1><form><label>Abholcode <input name="ticket" placeholder="E·0001" maxlength="12" required></label><button class="primary">Foto holen</button></form><div id="claim"></div>'
      break
  }
  return empty('Ansicht nicht verfügbar')
}
function render(focus, transition = '') {
  root.className = transition
  root.innerHTML =
    (view === 'stage' ? '' : header()) +
    '<main tabindex="-1" class="v-' +
    view +
    '">' +
    (!['camera', 'map', 'stage', 'review'].includes(view) ? back() : '') +
    panel() +
    '</main><footer>FRAME &nbsp; 04 <span>Simulation · nur in diesem Browser</span></footer>'
  if (focus)
    (
      root.querySelector('[data-do="' + focus + '"]') ||
      root.querySelector('main')
    ).focus({ preventScroll: true })
}
function go(next, focus = 'main') {
  clearInterval(timer)
  timer = null
  view = next
  render(focus, next === 'trace' ? 'opening' : '')
  if (next !== 'review') {
    if (['detail', 'print', 'trace'].includes(next) && current())
      query.set('photo', current().seq)
    else query.delete('photo')
    query.set('mode', mode)
    query.set('view', next)
    query.set('station', station[0])
    history.replaceState(null, '', '?' + query)
  }
  scrollTo(0, 0)
}
function say(s) {
  clearTimeout(notice)
  status.textContent = s
  notice = setTimeout(() => (status.textContent = ''), 3000)
}
function persist() {
  try {
    localStorage.setItem(key, JSON.stringify(db))
    return true
  } catch {
    db = read()
    say('Speichern fehlgeschlagen')
    return false
  }
}
function shoot() {
  let n = 3
  const out = root.querySelector('output'),
    b = root.querySelector('.shutter')
  out.textContent = n
  b.setAttribute('aria-label', 'Abbrechen')
  b.querySelector('em').textContent = 'Abbrechen'
  timer = setInterval(() => {
    if (--n) out.textContent = n
    else {
      draft = { ...lens(), square: matchMedia('(max-width:620px)').matches }
      go('review', 'save')
    }
  }, 650 * slow)
}
function travel(start, to) {
  if (instant || !start || !to) return
  document.querySelectorAll('.ghost').forEach((el) => el.remove())
  const a = start.getBoundingClientRect(),
    b = to.getBoundingClientRect()
  const ghost = start.cloneNode(true)
  ghost.classList.add('ghost')
  ghost.setAttribute('aria-hidden', 'true')
  Object.assign(ghost.style, {
    position: 'fixed',
    zIndex: 8,
    pointerEvents: 'none',
    top: a.top + 'px',
    left: a.left + 'px',
    width: a.width + 'px',
    height: a.height + 'px',
    transformOrigin: 'top left',
  })
  document.body.append(ghost)
  ghost.animate(
    [
      { transform: 'none' },
      {
        transform:
          'translate(' +
          (b.x - a.x) +
          'px,' +
          (b.y - a.y) +
          'px) scale(' +
          b.width / a.width +
          ',' +
          b.height / a.height +
          ')',
        opacity: 0.15,
      },
    ],
    { duration: 390 * slow, easing: 'cubic-bezier(.2,.65,.25,1)' },
  ).onfinish = () => ghost.remove()
}
root.onchange = (e) => {
  if (e.target.matches('.compact'))
    root.querySelector('[data-do=station' + e.target.value + ']').click()
}
root.onclick = (e) => {
  const button = e.target.closest('button[data-do]')
  if (!button) return
  const id = button.dataset.do,
    index = Number(id.match(/\d+$/)?.[0]),
    p = current()
  if (timer) {
    clearInterval(timer)
    timer = null
    if (id === 'shoot') {
      say('Abgebrochen')
      return go('camera', 'shoot')
    }
  }
  if (id.startsWith('station')) {
    station = stations[index]
    selected = null
    return go('camera', 'shoot')
  }
  if (id.startsWith('look')) {
    look = index
    return render(id)
  }
  if (id.startsWith('open')) {
    selected = index
    return go('detail')
  }
  if (id.startsWith('toggle')) {
    const item = album().find((x) => x.seq === index)
    if (!fest || view !== 'queue' || item?.station !== 'E') return
    if (!item.ready) item.ready = true
    else item.approved = !item.approved
    if (!persist()) return
    const old = button.closest('article').querySelector('.photo')
    if (item.approved) travel(old, root.querySelector('[data-do=stage]'))
    else if (button.textContent === 'Zurückziehen')
      travel(old, root.querySelector('.album'))
    render(id)
    say(
      item.approved
        ? 'Auf der Bühne'
        : button.textContent === 'Zurückziehen'
          ? 'Von der Bühne entfernt · Foto bleibt privat'
          : 'Vorschau bereit',
    )
    return
  }
  switch (id) {
    case 'zoom':
      zoom = (zoom + 1) % 3
      return render(id)
    case 'shoot':
      return shoot()
    case 'retake':
      draft = null
      return go('camera', 'shoot')
    case 'save':
    case 'copy': {
      const copy = id === 'copy'
      const item = {
        ...(copy
          ? {
              src: p.src,
              square: p.square,
              zoom: p.zoom,
              look: p.look,
              station: p.station,
              scope: p.scope,
              parent: code(p),
            }
          : draft),
        seq: ++db.seq,
        approved: false,
      }
      db.photos.unshift(item)
      if (!persist()) return
      selected = item.seq
      travel(root.querySelector('main .photo'), root.querySelector('.album'))
      go('detail')
      say(copy ? 'Kopie gespeichert · Original bleibt' : 'Im Album gespeichert')
      return
    }
    case 'fav':
      p.fav = !p.fav
      if (persist()) render(id)
      return
    case 'order':
      if (!db.printers.includes(scope())) db.printers.push(scope())
      p.prints = (p.prints || 0) + 1
      if (persist()) {
        render(id)
        say('Streifen gedruckt · Simulation')
      }
      return
    case 'trace':
      step = 0
      return go('trace')
    case 'locate':
      step = 1
      return render('locate')
    case 'next':
    case 'prev':
      step += id === 'next' ? 1 : -1
      return render(step === 5 ? 'prev' : step === 0 ? 'next' : id)
    case 'connect':
      db.printers.push(scope())
      if (persist()) {
        step = 1
        render('next', 'connecting')
        say('Druckweg hinzugefügt · Simulation')
      }
      return
    default:
      go(id)
  }
}
root.onsubmit = (e) => {
  e.preventDefault()
  const value = e.target.ticket.value.toUpperCase().replace(/[ ·-]/g, '')
  const item = album().find((p) => code(p).replace('·', '') === value)
  root.querySelector('#claim').innerHTML = item ? paper(item) : 'Code unbekannt'
}
document.onkeydown = (e) => {
  if (e.key === 'Escape' && view !== 'map' && view !== 'stage')
    go(timer || !world ? 'camera' : 'map', 'shoot')
}
window.onstorage = (e) => {
  if (e.key === key) {
    db = read()
    if (!timer && !['pickup', 'review'].includes(view)) {
      const focus = document.activeElement
      render(focus.dataset.do)
      if (focus.dataset.do)
        document.activeElement.scrollIntoView({ block: 'nearest' })
      if (focus.matches('.compact')) root.querySelector('.compact')?.focus()
    }
  }
}
if (view === 'stage' && !fest) view = 'camera'
if (view === 'stage' && fest) document.title = 'FRAME · Bühne · Nur Anzeige'
if (
  view === 'review' ||
  (!world && view === 'map') ||
  ![
    'map',
    'camera',
    'album',
    'detail',
    'trace',
    'overview',
    'wall',
    'queue',
    'stage',
    'pickup',
    'print',
  ].includes(view)
)
  view = 'camera'
render()
