import { capture, WIDTH, HEIGHT } from '/image.js'
let sequence = 0
const [, event, role] = location.pathname.split('/')
const key = location.hash.slice(1) || sessionStorage.getItem(location.pathname)
if (key) sessionStorage.setItem(location.pathname, key)
history.replaceState(null, '', location.pathname)
const el = id => document.getElementById(id)
el('heading').textContent = event + ' / ' + role
el(
  { station: 'capture', operator: 'moderate', display: 'stage' }[role],
).hidden = false
const canvas = document.querySelector('canvas'),
  ctx = canvas.getContext('2d'),
  video = document.querySelector('video')
let stream, original, downloadUrl, savedId, draft
let cameraInterrupted = false
function draw() {
  ctx.fillStyle = '#62374f'
  ctx.fillRect(0, 0, 640, 420)
  if (stream) ctx.drawImage(video, 0, 0, 640, 420)
  else {
    const rgb = capture(300, sequence++),
      small = document.createElement('canvas')
    small.width = WIDTH
    small.height = HEIGHT
    const surface = small.getContext('2d'),
      pixels = surface.createImageData(WIDTH, HEIGHT)
    for (let i = 0; i < WIDTH * HEIGHT; i++)
      pixels.data.set([...rgb.subarray(4 + 3 * i, 7 + 3 * i), 255], 4 * i)
    surface.putImageData(pixels, 0, 0)
    ctx.drawImage(small, 0, 0, 640, 420)
  }
  ctx.fillStyle = '#fff4bc'
  ctx.font = 'bold 42px system-ui'
  ctx.fillText(
    event === 'festival' ? 'FRAME / FESTIVAL' : 'LENI IS 10',
    25,
    355,
  )
  ctx.font = '20px system-ui'
  ctx.fillText(new Date().toLocaleString(), 25, 390)
}
draw()
async function request(path, method = 'GET', body) {
  const r = await fetch('/' + event + '/' + path, {
    method,
    body,
    headers: { Authorization: 'Bearer ' + key },
  })
  if (!r.ok) throw Error('Request failed (' + r.status + ')')
  return r.json()
}
function action(id, fn) {
  el(id).onclick = async () => {
    try {
      await fn()
    } catch (e) {
      el('status').textContent = e.message
    }
  }
}
function stop() {
  stream?.getTracks().forEach(t => t.stop())
  stream = undefined
  video.srcObject = null
}
addEventListener('pagehide', stop)
action('camera', async () => {
  if (cameraInterrupted) {
    cameraInterrupted = false
    el('camera').textContent = 'Enable camera'
    draw()
    return
  }
  if (stream) {
    stop()
    el('camera').textContent = 'Enable camera'
    draw()
    return
  }
  stream = await navigator.mediaDevices.getUserMedia({
    video: true,
    audio: false,
  })
  stream.getVideoTracks()[0].onended = () => {
    stop()
    cameraInterrupted = true
    el('camera').textContent = 'Select synthetic camera'
    el('status').textContent =
      'Camera disconnected. Select synthetic camera to continue.'
  }
  video.srcObject = stream
  await video.play()
  el('camera').textContent = 'Stop camera'
})
action('save', async () => {
  if (!draft) {
    if (cameraInterrupted) throw Error('Camera disconnected')
    if (stream) draw()
    const blob = await new Promise(resolve =>
      canvas.toBlob(resolve, 'image/png'),
    )
    if (!blob) throw Error('Could not encode PNG')
    draft = { id: crypto.randomUUID(), blob }
  }
  const { id, blob } = draft
  await request('photo/' + id, 'PUT', blob)
  const { link, qr } = await request('claim/' + id, 'POST')
  original = blob
  savedId = id
  draft = undefined
  if (downloadUrl) URL.revokeObjectURL(downloadUrl)
  downloadUrl = URL.createObjectURL(original)
  Object.assign(el('download'), {
    href: downloadUrl,
    download: 'frame.png',
    hidden: false,
  })
  el('folder').hidden = !window.showDirectoryPicker
  el('print').hidden = false
  Object.assign(el('claim'), { href: link, textContent: 'Retrieve original' })
  Object.assign(el('qr'), { src: qr, hidden: false })
  el('status').textContent = 'Saved photo ' + id
  if (!stream) draw()
})
action('folder', async () => {
  const directory = await showDirectoryPicker({ mode: 'readwrite' })
  const file = await directory.getFileHandle(
    'frame-' + crypto.randomUUID() + '.png',
    { create: true },
  )
  const out = await file.createWritable()
  await out.write(original)
  await out.close()
  el('status').textContent = 'Copied original to selected folder.'
})
for (const [id, method] of [
  ['approve', 'PUT'],
  ['withdraw', 'DELETE'],
])
  action(id, async () => {
    await request(
      'stage/' +
        encodeURIComponent(el('photo').value) +
        '/' +
        encodeURIComponent(el('station').value),
      method,
    )
    el('status').textContent = id === 'approve' ? 'Approved' : 'Withdrawn'
  })
action('revoke', async () => {
  await request(
    'claim/' +
      encodeURIComponent(
        new URL(el('revokeUrl').value).pathname.split('/').pop(),
      ),
    'DELETE',
  )
  el('status').textContent = 'Revoked'
})
const stageImages = []
action('refresh', async () => {
  const rows = await request('feed')
  stageImages.splice(0).forEach(url => URL.revokeObjectURL(url))
  el('feed').replaceChildren()
  for (const row of rows) {
    const response = await fetch(
      '/' +
        event +
        '/stage/' +
        encodeURIComponent(row.id) +
        '/' +
        encodeURIComponent(row.station),
      { headers: { Authorization: 'Bearer ' + key } },
    )
    if (!response.ok) continue
    const item = document.createElement('li'),
      img = document.createElement('img')
    img.src = URL.createObjectURL(await response.blob())
    stageImages.push(img.src)
    img.width = 240
    img.alt = 'Approved photo from station ' + row.station
    item.append(img)
    el('feed').append(item)
  }
})

action('print', async () => {
  const result = await request('print/' + savedId, 'POST')
  el('status').textContent =
    'File spool ' + result.status + ' job ' + result.job
})
