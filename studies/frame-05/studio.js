import * as engine from './engine.js'
import { scales, places, lessons, nativeRun, labels } from './lessons.js'
const $ = (s) => document.querySelector(s)
const [src, native] = await Promise.all(
  ['source', 'native'].map(async (f) =>
    (await fetch('./' + f + '.json')).json(),
  ),
)
const q = new URLSearchParams(location.search)
const study = ['code', 'world', 'predict'].includes(q.get('study'))
  ? q.get('study')
  : 'main'
document.body.className = study
if (study === 'predict') $('#anchor').after($('#experiment'))
const first = { birthday: 1, festival: 3, campaign: 8 }
let scale = Object.hasOwn(scales, q.get('scale'))
  ? q.get('scale')
  : study === 'predict'
    ? 'festival'
    : 'birthday'
let n = lessons[Number(q.get('lab')) - 1] ? Number(q.get('lab')) : first[scale]
scale = lessons[n - 1][1]
let station = 'A',
  storage =
    q.get('store') === 'memory' || (n === 1 && !q.has('store'))
      ? 'memory'
      : 'device'
let answer = null,
  show = false,
  software = false,
  receipt,
  policy,
  copy,
  known = {},
  busy = false,
  line = 0,
  step = 0,
  play,
  toast,
  openedBy
const ids = () => engine.identity(scale, station)
const stations = () => [
  ...'ABCDE'.slice(0, scale === 'birthday' ? 1 : scale === 'festival' ? 5 : 3),
]
if (stations().includes(q.get('station'))) station = q.get('station')
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
const btn = (id, text, cls = '', extra = '') =>
  `<button data-act="${id}" class="${cls}" ${extra}>${text}</button>`
const toggle = (id, text, on, cls = '') =>
  btn(id, text, cls, 'aria-pressed="' + on + '"')
const photo = '<img src="party.webp" alt="Zwei lachende Gäste im Garten">'
const cam =
  '<svg viewBox="0 0 32 25" aria-hidden="true"><path d="M2 6h7l2-4h10l2 4h7v17H2Z"/><circle cx="16" cy="14" r="6"/></svg>'
const pretty = (o) => '<pre>' + esc(JSON.stringify(o, null, 2)) + '</pre>'
const idName = () =>
  scale === 'campaign' ? places[station.charCodeAt() - 65] : 'Kamera ' + station
const target = () => (storage === 'device' ? 'IndexedDB' : 'Arbeitsspeicher')
const selected = () => known[station]
function url() {
  const p = new URLSearchParams({
    study,
    scale,
    station,
    lab: n,
    store: storage,
  })
  history.replaceState(null, '', '?' + p)
}
function say(msg) {
  clearTimeout(toast)
  $('#notice').textContent = msg
  toast = setTimeout(() => ($('#notice').textContent = ''), 3200)
}
function focus(id) {
  document
    .querySelector('[data-act="' + id + '"]')
    ?.focus({ preventScroll: true })
}
function panel(title, html) {
  const d = $('dialog')
  if (!d.open) openedBy = document.activeElement.dataset.act
  const last = document.activeElement.dataset.act
  $('#sheetTitle').textContent = title
  $('#sheet').innerHTML = html
  if (!d.open) d.showModal()
  else {
    const next =
      d.querySelector('[data-act="' + last + '"]') ||
      d.querySelector('[data-act=close]')
    next.focus({ preventScroll: true })
  }
  if (
    !last?.startsWith('record:') &&
    !['forward', 'play', 'backstep'].includes(last)
  )
    d.scrollTop = 0
}
function stop() {
  clearInterval(play)
  play = null
}
$('dialog').onclose = () => {
  stop()
  if (openedBy) focus(openedBy)
}
const close = () => $('dialog').close()
function syntax(s) {
  return esc(s).replace(
    /(\b(?:const|return|yield|if|new|export|function|throw|await|async)\b)|\b(Effect|PhotoStore|Registry|Layer|JobQueue)\b/g,
    (_, a, b) => (a ? '<b>' + a + '</b>' : '<i>' + b + '</i>'),
  )
}
const git = (file) =>
  'https://github.com/blackmath88/alchemy-frame/blob/' +
  src.revision +
  '/' +
  file
function sourceLink(x) {
  return (
    '<a href="' +
    git(x.file) +
    '#L' +
    x.start +
    '" target="_blank" rel="noopener">' +
    x.file.split('/').pop() +
    ':' +
    x.start +
    ' ↗</a>'
  )
}
function sourceDetail(key) {
  const x = src[key]
  panel(
    x.name,
    `<p>${sourceLink(x)} · ${src.revision.slice(0, 8)}</p><pre class="dark">${syntax(x.text)}</pre><p>${x.caption}</p>${btn('copy', 'Code kopieren', 'border', 'data-key="' + key + '"')}<div class="links">${sources()}</div>`,
  )
}
function sources() {
  return Object.entries(src)
    .filter(([, x]) => x.file)
    .map(([k, x]) => btn('src:' + k, x.name + ' ↗'))
    .join('')
}
function code() {
  const x = src.flow
  $('#code').innerHTML =
    `<div class="codeHead"><span>01 &nbsp; / &nbsp; Gemeinsamer Code</span>${sourceLink(x)}</div>
 <div class="lines">${x.lines.map(([num, str, hint], i) => toggle('line:' + i, '<small>' + num + '</small><code>' + syntax(str) + '</code>', i === line)).join('')}</div>
 <div class="hint">${x.lines[line][2]}</div><div class="codeFoot">${btn('src:flow', 'Ganze Funktion ↗')}${btn('src:contract', 'PhotoStore ↗')}${btn('src:layer', 'Layer ↗') + btn('src:call', 'Aufruf ↗')}</div>`
}
function changes() {
  const scope = ids().eventId
  $('#changes').innerHTML =
    `<div class="diff"><div class="row"><b>02 &nbsp; / &nbsp; Was ändert sich?</b>${btn('compare', 'Vergleichen ↗')}</div>
 <div class="delta"><span>Eingabe</span><code>${scope} · ${station} · #1</code></div><div class="delta"><span>Bindung</span><code>${storage === 'device' ? 'DeviceStore' : 'MemoryStore'} · ${scale === 'campaign' ? '3 Bereiche' : '1 Bereich'}</code></div>
 <div class="delta"><span>Regel</span><span>${scale === 'birthday' ? 'Privates Foto' : scale === 'festival' ? 'Erst prüfen, dann zeigen' : 'Je Ort separat freigeben'}</span></div></div>
 <div class="row proof">${btn('evidence', 'Nachweis ↗')}${btn('native', 'Alchemy · Aufzeichnung ↗')}</div>`
}
function scene() {
  const s = stations(),
    world = study === 'world'
  $('.title p').textContent = scales[scale][2]
  document.body.dataset.scale = scale
  const nodes = s
    .map((a, i) =>
      toggle(
        'station:' + a,
        cam +
          '<span>' +
          (scale === 'campaign' ? places[i] : a) +
          (known[a] ? ' ✓' : '') +
          '</span>',
        a === station,
        'node',
      ),
    )
    .join('')
  const sinks = (scale === 'campaign' ? s : ['A'])
    .map(
      (a, i) =>
        '<span class="sink">' +
        (software
          ? scale === 'campaign'
            ? engine.identity(scale, a).eventId
            : target()
          : 'Album ' + (scale === 'campaign' ? a : '')) +
        '</span>',
    )
    .join('')
  $('#scene').innerHTML =
    `<div class="finder">${photo}<span class="tag">● &nbsp; TESTMOTIV &nbsp; 01</span><div class="brackets"></div>${world ? '<div class="mapback"></div>' : ''}</div>
 <div class="shutter"><div><b>${idName()}</b><small>${esc(ids().photoId)}</small></div>${btn('run', '<i></i><span>Speichern & prüfen</span>', 'shoot')}</div>
 <div class="diagram"><div class="nodes">${nodes}</div><div class="wires">${s.map((a, i) => '<i style="--index:' + i + ';--total:' + s.length + '"></i>').join('')}</div><div class="sinks">${sinks}</div></div>
 <div class="row settings">${toggle('software', software ? 'Orte zeigen' : 'Software zeigen', software)}<label>Speicher <select aria-label="Speicher"><option value="memory" ${storage === 'memory' ? 'selected' : ''}>Flüchtig</option><option value="device" ${storage === 'device' ? 'selected' : ''}>Auf Gerät</option></select></label></div>
 <div class="result" role="status">${receipt ? '✓ Byte für Byte geprüft · ' + (receipt.status === 'duplicate' ? 'bereits vorhanden' : 'gespeichert') : selected() ? 'Im Album vorhanden · erneut prüfbar' : 'Noch kein Foto in diesem Speicher'}</div>`
}
function travel() {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return
  const from = $('.finder img').getBoundingClientRect(),
    dest = document
      .querySelectorAll('.sink')
      [
        scale === 'campaign' ? station.charCodeAt() - 65 : 0
      ].getBoundingClientRect()
  const ghost = $('.finder img').cloneNode()
  ghost.alt = ''
  ghost.className = 'flying'
  document.body.append(ghost)
  const at = (r) =>
    'translate(' +
    (r.x + r.width / 2 - 36) +
    'px,' +
    (r.y + r.height / 2 - 24) +
    'px)'
  ghost.animate(
    [
      { transform: at(from), opacity: 0 },
      { opacity: 1, offset: 0.2 },
      { transform: at(dest) + ' scale(.45)', opacity: 0 },
    ],
    { duration: 520, easing: 'cubic-bezier(.2,.65,.25,1)' },
  ).onfinish = () => ghost.remove()
}
function experiments() {
  const [name, , question, choices, correct, explanation] = lessons[n - 1]
  const options = choices.map((a, i) =>
    toggle('answer:' + i, a, answer === i, 'border'),
  )
  const opts = (n % 2 ? options : options.reverse()).join('')
  const action =
    n === 1
      ? btn('restart', 'Flüchtigen Speicher leeren')
      : n === 2
        ? btn('switch', 'Speicher wechseln')
        : n === 5
          ? btn('sticker', 'Kopie gestalten')
          : nativeRun[n]
            ? btn('native', 'Aufzeichnung ansehen ↗')
            : n === 8
              ? btn('all', 'An allen Orten prüfen')
              : btn('src:policy', 'Regel ansehen ↗')
  $('#experiment').innerHTML =
    `<div class="row"><span class="eyebrow">Versuch ${String(n).padStart(2, '0')} / 10 · ${name}</span><div>${btn('prev', '←', '', 'aria-label="Vorheriger Versuch"')}${btn('next', '→', '', 'aria-label="Nächster Versuch"')}</div></div>
 <h2>${question}</h2><div class="answers">${opts}${btn('reveal', answer === null ? 'Auflösen' : 'Tipp prüfen', 'primary')}</div>
 ${show ? '<div class="outcome" role="status"><p><b>' + (answer === null ? 'Auflösung' : correct === answer ? 'Genau.' : 'Anders als vermutet.') + '</b> ' + explanation + '</p>' + action + (n === 5 ? btn('native', 'Kontrollplan ↗') : '') + '</div>' : ''}
 ${n === 1 || n === 2 ? '<div class="answers">' + btn('trial', 'Foto speichern & prüfen', 'border') + '<span>' + target() + ' · ' + (selected() ? 'Foto vorhanden' : 'leer') + '</span></div>' : ''}
 ${n === 5 && !show ? btn('sticker', 'Rahmenkopie prüfen', 'border') : ''}
 ${copy ? '<figure><img alt="Gestaltete Kopie" src="' + copy.image + '"><figcaption>Original unverändert · ' + esc(copy.originalDigest) + ' → ' + esc(copy.derivativeDigest) + '</figcaption></figure>' : ''}
 ${scale !== 'birthday' ? '<div class="audience">' + (!selected() ? btn('inline', 'Foto speichern & prüfen', 'primary') : '') + '<div><b>Publikum · lokale Rollenprobe</b><p>' + (policy?.approved ? 'Freigegeben' : policy?.prepared ? 'Geprüft · privat' : 'Privat') + '</p></div>' + (policy?.approved ? photo : '') + ['favourite', 'prepare', policy?.approved ? 'withdraw' : 'approve'].map((a, i) => btn('policy:' + a, [policy?.favourite ? '♥ Gemerkt' : '♡ Merken', 'Prüfen', policy?.approved ? 'Zurückziehen' : 'Freigeben'][i], 'border', !selected() || (a === 'approve' && !policy?.prepared) ? 'disabled' : '')).join('') + btn('src:policy', 'Regel ↗') + '</div>' : ''}
 <div class="questions">${labels.map((l, i) => btn('question:' + i, l + ' ↗')).join('')}</div>`
}
async function refresh() {
  known = Object.fromEntries(
    await Promise.all(
      stations().map(async (a) => [a, await engine.exists(scale, a, storage)]),
    ),
  )
  policy = selected()
    ? await engine.moderate(scale, station, storage, 'read')
    : null
  $('#scales').innerHTML = Object.entries(scales)
    .map(([k, [name]]) => toggle('scale:' + k, name, k === scale))
    .join('')
  $('#anchor').innerHTML =
    photo +
    '<div><b>' +
    scales[scale][0] +
    ' · ' +
    idName() +
    '</b><small>' +
    esc(ids().photoId) +
    '</small></div>' +
    btn('jump', 'Code') +
    btn('evidence', 'Beleg')
  scene()
  changes()
  experiments()
  url()
}
function comparison() {
  panel(
    'Was ändert sich?',
    Object.entries(scales)
      .map(
        ([s, [title, , desc]]) =>
          `<section><h3>${title}</h3><p>${desc}</p><code>${engine.identity(s, 'A').photoId}</code></section>`,
      )
      .join('') +
      `<h3>Eingabe · gleicher Aufruf</h3><pre>− Geburtstag  A → 1 Album\n+ Festival    A–E → 1 Album\n+ Kampagne    A–C → 3 Bereiche</pre><p>Jede Station wiederholt Aufnahme 1. Die gleiche Bilddatei bekommt einen eigenen Schlüssel. Kein Album und keine Freigabe wandern mit.</p><h3>Gemeinsamer Aufruf</h3><pre class="dark">${syntax(
        src.call.text
          .split('\n')
          .find((l) => l.includes('saveAndRetrieve('))
          .trim(),
      )}</pre><h3>Bindung · Speicherwahl</h3><pre class="dark">${syntax(
        src.layer.text
          .split('\n')
          .find((l) => l.includes('const store ='))
          .trim(),
      )}</pre><h3>Neue Regel · Publikum</h3><pre class="dark">${syntax(
        src.policy.text
          .split('\n')
          .filter(
            (l) => l.includes("=== 'birthday'") || l.includes("=== 'approve'"),
          )
          .join('\n'),
      )}</pre><p>Ein öffentlicher Bildschirm verlangt eine neue Entscheidung im Programm. Das Speichern allein reicht dafür nicht.</p>${btn('src:identity', 'Eingabe ↗')}${btn('src:policy', 'Neue Logik ↗')}${btn('manual', 'Effect und Alchemy ↗')}`,
  )
}
function evidence() {
  panel(
    'Woher wissen wir das?',
    `<h3>Hier im Browser · ${idName()}</h3><p>Testmotiv 01 · ${target()} · ${ids().photoId}</p>${receipt ? pretty(receipt) : '<p>In dieser Ansicht noch kein Lauf. Mit „Speichern & prüfen“ werden die Bildbytes geschrieben, gelesen und verglichen.</p>'}
 ${policy ? pretty(policy) : ''}<p>Gleiche Funktion mit anderen Eingaben. Die lokale Warteschlange lebt nur während des Aufrufs. Es läuft kein Bildprozessor. Der Aufruf von upload prüft die Station und kann verschiedene Jobs einreihen. Kein Cloud-Test, keine Aussage über Durchsatz.</p>
 <h3>Quellen · ${src.revision.slice(0, 8)}</h3><div class="links">${sources()}</div>
 <h3>Getrennter lokaler Lauf</h3><p>Der native Katalog hat einen eigenen Aufrufpfad. Der Browser ruft ihn nie auf. <a href="workflow.json" target="_blank">Browserprotokoll ↗</a></p>${btn('native', 'Aufzeichnung öffnen ↗', 'border')} <a href="native.json" target="_blank">JSON ↗</a>`,
  )
}
function manual() {
  panel(
    'Effect und Alchemy',
    `<h3>Anwendung</h3><p>Sie bestimmt Bildnummer, Zugriffsregeln und Aufbewahrung. Ein Aufkleber braucht nur eine Kopie.</p><h3>Effect · hier ausgeführt</h3><p>Die Funktion verlangt Dienste. Ein Layer liefert die Implementierung. Ein anderer Speicher genügt für ein Foto, das einen Neustart überlebt.</p>${btn('src:layer', 'Bindung zeigen ↗')}<h3>Alchemy · lokal aufgezeichnet</h3><p>Die Registrierung hat eine eigene Lebensdauer. Provider lesen ihren Zustand und gleichen ihn mit der Deklaration ab. Unser manueller Vergleich repariert dieselbe Registrierung mit eigenem Dateivergleich. Auch eigene Software kann das leisten. Sie muss Vergleich, Zustandsführung und Reparatur dann selbst organisieren.</p>${btn('native', 'Plan bis Nutzung ↗', 'border') + btn('src:manual', 'Manueller Abgleich ↗')}${pretty(native.comparison)}`,
  )
}
let recording = 'five'
const records = {
  one: 'Eine Kamera',
  five: 'Fünf Kameras',
  back: 'Wieder eine',
  printer: 'Drucker',
  sticker: 'Aufkleber',
  repair: 'Reparatur',
  release: 'Abbau',
  festival: 'Festivalende',
  campaign: 'Drei Orte',
}
const interpretation = {
  one: 'Ein Arbeitsbereich liefert das Verzeichnis für den Katalog. Eine Kamera schreibt und liest ein Original.',
  five: 'Zwei Aktualisierungen, keine Neuanlage. Die Ausgaben sind wertgleich. Der Versuch liest die neue Registrierung und verwendet die Ausgaben des zweiten Apply für fünf geprüfte Fotos.',
  back: 'Die Registrierung nennt wieder eine Kamera. Sieben Testaufnahmen bleiben nach dem erneuten Schreiben lesbar.',
  printer:
    'Der virtuelle IPP-Dienst erhält ein separates Test-PNG. Nach dem Auftrag meldet er Status 9 und die gespeicherten Bytes stimmen. Kein Papier.',
  sticker:
    'Ein separates SVG mit Stern enthält das Original. Zwei No-ops, kein Apply. Die Browserkopie verwendet dagegen einen PNG-Rahmen.',
  repair:
    'Der Versuch hat die Registrierung verändert. Der Provider erkennt die Abweichung und stellt die Sollwerte wieder her. Der nächste Plan bleibt ohne Änderungen.',
  release:
    'Die Registrierung verschwindet. Die sieben geprüften Originale sind vor der abschließenden Bereinigung noch lesbar.',
  festival:
    'Das Testprogramm beschränkt den Handler auf A. B bis E erhalten 403. Alle fünf Originale und der Abholschein von E bleiben erhalten, bis der Schein eigens widerrufen wird.',
  campaign:
    'Drei erste Fotos, nur eines freigegeben. Zwei fremde Leseversuche wurden abgelehnt. Ein lokaler Katalog, keine regionalen Server.',
}
function replay() {
  const id = recording,
    r =
      native.runs.find((x) => x.id === id) ||
      (id === 'festival' ? native.festival.close : native[id])
  const rows =
    id === 'sticker' || id === 'campaign'
      ? [
          ['Anwendung', id === 'sticker' ? native.sticker.format : r.storage],
          [
            'Beobachtet',
            id === 'sticker'
              ? { original: r.originalSha256, copy: r.derivativeSha256 }
              : r.states,
          ],
          ['Kontrollplan', r.resources],
          ['Befund', interpretation[id]],
        ]
      : [
          ['Plan', r.resources],
          [
            'Angewendet',
            { resources: r.applied, workspaceCallbacks: r.operations },
          ],
          [
            'Ausgaben und Registrierung',
            { outputs: r.outputs, registration: r.registration ?? r.config },
          ],
          [
            'Beobachtet',
            id === 'printer'
              ? native.print
              : id === 'repair'
                ? native.drift
                : id === 'festival'
                  ? {
                      status: r.status,
                      retained: r.retained,
                      claimSurvived: native.festival.claimSurvivedReduction,
                      revocation: native.festival.explicitRevocation,
                    }
                  : {
                      stations: r.stations,
                      verified: r.verified,
                      retained: r.retained,
                      converged: r.converged,
                    },
          ],
        ]
  panel(
    'Alchemy · Aufzeichnung',
    `<p>Lokaler Versuch · Kein Auftrag an die Cloud.</p><div class="answers">${Object.entries(
      records,
    )
      .map(([k, v]) => toggle('record:' + k, v, k === id, 'border'))
      .join('')}</div>
 <h3>${records[id]}</h3><p>${interpretation[id]}</p>
 ${['one', 'five', 'back'].includes(id) ? '<p>Kontrollversuch im Profil Geburtstag. Nur stationCount wechselt. Der Handler prüft die Stationszahl. Direkte Katalogaufrufe kennen diese Grenze nicht. Keine Lastmessung.</p>' : ''}
 <div class="row">${btn('backstep', '←', '', 'aria-label="Schritt zurück"')}${btn('play', play ? 'Pause' : 'Abspielen')}${btn('forward', '→', '', 'aria-label="Schritt vor"')}</div>
 <div aria-live="polite"><h3>${step + 1} / 4 · ${rows[step][0]}</h3>${pretty(rows[step][1])}</div>
 <details><summary>Vollständiger Befund</summary>${pretty(id === 'festival' ? native.festival : r)}</details>
 <p>Historischer Vergleich · Beide Aufrufe nutzten die ersten Ausgaben. Diese Aufzeichnung dokumentiert einen separaten Versuch.</p>
 ${btn('src:resource', 'Deklaration ↗') + btn('src:exercise', 'Nutzung ↗')}${btn('src:transition', 'Apply ↗')}${btn('src:native', 'Aufruf ↗')} <a href="native.json" target="_blank">JSON ↗</a>`,
  )
}
function menu() {
  panel(
    'Zehn Versuche',
    lessons
      .map(([title, s], i) =>
        btn(
          'lesson:' + (i + 1),
          '<small>' +
            String(i + 1).padStart(2, '0') +
            '</small> ' +
            title +
            ' <span>' +
            scales[s][0] +
            '</span>',
          'menu',
        ),
      )
      .join('') +
      btn('manual', 'Effect und Alchemy ↗') +
      btn('evidence', 'Nachweise ↗'),
  )
}
function choose(num) {
  n = num
  scale = lessons[n - 1][1]
  station = 'A'
  answer = null
  show = false
  if (n === 1) storage = 'memory'
  if (n === 2) storage = 'device'
}
async function act(id, button) {
  const [cmd, arg] = id.split(':')
  if (busy) return
  $('#notice').textContent = ''
  busy = true
  try {
    if (cmd !== 'play') stop()
    switch (cmd) {
      case 'menu':
        return menu()
      case 'close':
        return close()
      case 'copy':
        await navigator.clipboard.writeText(src[button.dataset.key].text)
        button.textContent = 'Kopiert'
        return
      case 'src':
        return sourceDetail(arg)
      case 'jump':
        focus('line:' + line)
        $('#code').scrollIntoView({ block: 'start' })
        return
      case 'evidence':
        return evidence()
      case 'compare':
        return comparison()
      case 'manual':
        return manual()
      case 'question':
        return [
          () => sourceDetail('flow'),
          comparison,
          () => panel(labels[2], '<p>' + scales[scale][2] + '</p>'),
          evidence,
        ][arg]()
      case 'line':
        line = +arg
        code()
        return focus(id)
      case 'answer':
        answer = +arg
        show = false
        experiments()
        return focus(id)
      case 'reveal':
        show = true
        experiments()
        focus(id)
        $('.outcome').scrollIntoView({ block: 'nearest' })
        return
      case 'native':
        recording =
          { 8: 'campaign', 9: 'festival' }[n] || nativeRun[n] || 'five'
        step = 0
        return replay()
      case 'record':
        recording = arg
        step = 0
        return replay()
      case 'backstep':
        step = (step + 3) % 4
        replay()
        return focus(id)
      case 'forward':
        step = (step + 1) % 4
        replay()
        return focus(id)
      case 'play':
        if (play) stop()
        else {
          step = 0
          play = setInterval(() => {
            if (++step === 3) stop()
            replay()
            focus('play')
          }, 1700)
        }
        replay()
        return focus(id)
      case 'software':
        software = !software
        scene()
        return focus(id)
      case 'trial':
      case 'inline':
      case 'run':
      case 'all':
      case 'sticker': {
        button.disabled = true
        for (const a of cmd === 'all' ? stations() : [station]) {
          const result = await engine.run(scale, a, storage)
          if (a === station) receipt = result
        }
        if (cmd === 'sticker')
          copy = await engine.sticker(scale, station, storage)
        await refresh()
        focus(cmd === 'inline' ? 'policy:favourite' : id)
        travel()
        $('#scene').classList.remove('sent')
        void $('#scene').offsetWidth
        $('#scene').classList.add('sent')
        if (cmd === 'all') say('Drei getrennte Originale geprüft')
        return
      }
      case 'policy':
        policy = await engine.moderate(scale, station, storage, arg)
        experiments()
        return focus(
          arg === 'approve'
            ? 'policy:withdraw'
            : arg === 'withdraw'
              ? 'policy:approve'
              : id,
        )
      case 'station':
        station = arg
        break
      case 'scale': {
        if (scale === arg) return
        const old = storage
        choose(first[arg])
        storage = old
        break
      }
      case 'restart':
        engine.resetMemory()
        storage = 'memory'
        say('Arbeitsspeicher geleert · Gerät unverändert')
        break
      case 'switch':
        storage = storage === 'device' ? 'memory' : 'device'
        break
      case 'store':
        storage = arg
        break
      case 'reset':
        await engine.clearStudy()
        choose(first[scale])
        line = 0
        code()
        software = false
        break
      case 'lesson':
      case 'prev':
      case 'next':
        openedBy = null
        close()
        choose(
          cmd === 'lesson'
            ? +arg
            : cmd === 'prev'
              ? n === 1
                ? 10
                : n - 1
              : (n % 10) + 1,
        )
        break
    }
    receipt = copy = null
    await refresh()
    if (cmd === 'store') $('#scene select').focus({ preventScroll: true })
    else focus(cmd === 'lesson' ? 'run' : id)
    if (['lesson', 'next', 'prev'].includes(cmd)) {
      focus('answer:' + (n % 2 ? 0 : lessons[n - 1][3].length - 1))
      $('#experiment').scrollIntoView({ block: 'start' })
    }
  } catch (e) {
    console.error(e)
    say('Fehler · ' + e.message)
    if (button) button.disabled = false
  } finally {
    busy = false
  }
}
document.onclick = (e) => {
  const b = e.target.closest('[data-act]')
  if (b) act(b.dataset.act, b)
}
document.onchange = (e) => {
  if (e.target.matches('select')) act('store:' + e.target.value)
}
code()
await refresh()
if (['native', 'evidence', 'manual', 'compare', 'menu'].includes(q.get('open')))
  act(q.get('open'))
