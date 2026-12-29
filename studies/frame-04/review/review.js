const form = document.querySelector('form'),
  compare = document.querySelector('#compare'),
  q = new URLSearchParams(location.search)
const directions = [
  [
    'physical',
    'A · Sofortbild',
    'Der rote Auslöser setzt alles in Gang. Öffne das Gehäuse und verfolge den Weg zum Papier.',
  ],
  [
    'world',
    'B · Gartenfest',
    'Der Park ist die Bedienfläche. Orte werden zu Stationen auf dem Weg deines Fotos.',
  ],
  [
    'instrument',
    'C · Sucher',
    'Bildausschnitt und Film stehen im Mittelpunkt. Der Signalweg zeigt, welche Ausgänge aktiv sind.',
  ],
]
for (const el of form.elements)
  if ([...el.options].some((o) => o.value === q.get(el.name)))
    el.value = q.get(el.name)
const observer = new ResizeObserver((entries) =>
  requestAnimationFrame(() => {
    for (const { target, contentRect } of entries) {
      const f = target.firstChild
      const scale = Math.min(1, contentRect.width / f.width)
      f.style.transform = 'scale(' + scale + ')'
      target.style.height = scale * f.height + 'px'
      target.style.maxWidth = f.width + 'px'
    }
  }),
)
function draw(event) {
  observer.disconnect()
  const { mode, view, width, speed } = form.elements
  const required = ['queue', 'stage', 'pickup', 'wall'].includes(view.value)
    ? 'festival'
    : view.value === 'overview'
      ? 'campaign'
      : null
  if (required && mode.value !== required) {
    if (event?.target === mode) view.value = ''
    else mode.value = required
  }
  const params = new URLSearchParams(new FormData(form))
  history.replaceState(null, '', '?' + params)
  params.delete('width')
  const height = {
    320: 640,
    390: 844,
    768: 1024,
    1024: 768,
    1440: 900,
    1920: 1080,
  }[width.value]
  compare.innerHTML = directions
    .map(([dir, title, reason]) => {
      const url = '../' + dir + '/?' + params
      return `<article><div class="window"><iframe title="${title}" width="${width.value}" height="${height}" src="${url}&demo=1" allowfullscreen></iframe></div><div class="row"><a href="${url}${view.value ? '&demo=1' : ''}">${title} ↗</a><button>Vollbild</button></div><p>${reason}</p></article>`
    })
    .join('')
  for (const box of compare.querySelectorAll('.window')) {
    observer.observe(box)
    const f = box.firstChild
    box.parentElement.querySelector('button').onclick = () =>
      f.requestFullscreen
        ? f.requestFullscreen().catch(() => location.assign(f.src))
        : location.assign(f.src)
  }
}
form.onchange = draw
document.querySelector('#reset').onclick = () => {
  for (const [d] of directions)
    localStorage.removeItem('frame04.' + d + '.demo')
  draw()
}
draw()
