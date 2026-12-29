import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
const rev = process.argv[2] || 'HEAD'
const source = {
  revision: execFileSync('git', ['rev-parse', rev], {
    encoding: 'utf8',
  }).trim(),
}
function add(k, file, name, match, end, caption) {
  const raw = readFileSync(file, 'utf8')
  assert.equal(
    raw,
    execFileSync('git', ['show', source.revision + ':' + file], {
      encoding: 'utf8',
    }),
  )
  const arr = raw.trimEnd().split('\n'),
    start = arr.findIndex((s) => s.includes(match))
  assert(start >= 0, match)
  const last = end
    ? arr.findIndex((s, i) => i > start && s.startsWith(end))
    : arr.length - 1
  assert(last >= start)
  source[k] = {
    file,
    name,
    start: start + 1,
    text: arr.slice(start, last + 1).join('\n'),
    caption,
  }
}
const base = 'browser/src/study05/'
add(
  'flow',
  base + 'workflow.ts',
  'saveAndRetrieve',
  'export const saveAndRetrieve',
  null,
  'Die Funktion ruft upload auf und liest die Originalbytes zurück. Bei fehlenden oder abweichenden Bytes schlägt sie fehl.',
)
source.flow.lines = [
  [
    'const saved',
    'Prüft die Station, schreibt einmal und meldet noch offene Aufgaben.',
  ],
  [
    'const store',
    'PhotoStore ist die Anforderung. Die Bindung liefert den Speicher.',
  ],
  ['const key', 'Ort und Bildkennung bestimmen gemeinsam den Ablageort.'],
  ['const original', 'Liest das Original mit genau diesem Schlüssel zurück.'],
  [
    'return { ...saved',
    'Nur nach einem vollständigen Bytevergleich gilt das Foto als geprüft.',
  ],
].map(([match, hint]) => {
  const lines = source.flow.text.split('\n'),
    i = lines.findIndex((l) => l.includes(match))
  assert(i >= 0)
  return [source.flow.start + i, lines[i].trim(), hint]
})
add(
  'contract',
  'browser/src/core/services.ts',
  'PhotoStore',
  'export class PhotoStore',
  '>()',
  'Der Vertrag beschreibt Lesen und Schreiben mit typisierten Fehlern.',
)
add(
  'layer',
  base + 'bindings.ts',
  'bindings',
  'export function bindings',
  null,
  'Der Layer liefert Register, Warteschlange und genau einen Speicher.',
)
add(
  'device',
  base + 'bindings.ts',
  'DeviceStore',
  'export const DeviceStore',
  '})',
  'Eine lokale IndexedDB-Transaktion hält die Daten über einen Neustart hinweg.',
)
add(
  'identity',
  base + 'bindings.ts',
  'identity',
  'export function identity',
  '}',
  'Die erlaubten Stationen und der Geltungsbereich sind Anwendungslogik.',
)
add(
  'policy',
  base + 'policy.ts',
  'decide',
  'export function decide',
  null,
  'Am Geburtstag gibt es keine öffentliche Bühne. Vor der Freigabe muss eine Prüfung stattfinden.',
)
add(
  'call',
  base + 'engine.ts',
  'run',
  'export async function run',
  '}',
  'Das Motiv wird anhand seiner Prüfsumme identifiziert. Alle drei Maßstäbe rufen dieselbe Funktion auf.',
)
add(
  'upload',
  'browser/src/core/booth.ts',
  'upload',
  'export const upload',
  '});',
  'Je nach Konfiguration können unterschiedliche Folgeaufgaben entstehen.',
)
add(
  'resource',
  'companion/workspace.mjs',
  'workspaceStack',
  'const workspaceProps',
  '      if (config.printCapability',
  'Der Katalog hängt vom Arbeitsverzeichnis ab.',
)
add(
  'native',
  'companion/native05.mjs',
  'saveRetrieve05',
  'export const saveRetrieve05',
  '})',
  'Der lokale Katalog nutzt einen eigenen Effect-Aufruf mit Zugangsprüfung.',
)
add(
  'transition',
  'companion/native05.mjs',
  'transition',
  'async function transition',
  '  }',
  'Der Versuch liest die Registrierung zurück und übergibt die Ausgaben dieses Apply an den Lauf.',
)
add(
  'manual',
  'companion/native05.mjs',
  'reconcile',
  'function reconcile(',
  '}',
  'Die Vergleichsfunktion prüft die Datei selbst und ersetzt sie bei Abweichungen.',
)
add(
  'exercise',
  'companion/native05.mjs',
  'exerciseStations',
  'export async function exerciseStations',
  '}',
  'Der Lauf öffnet das Verzeichnis aus den Ausgaben und prüft die gespeicherten Bilder.',
)
writeFileSync(
  'studies/frame-05/source.json',
  JSON.stringify(source, null, 2) + '\n',
)
const workflow = readFileSync('docs/studies/frame-05/workflow.json', 'utf8')
const native = JSON.parse(readFileSync('studies/frame-05/native.json', 'utf8'))
assert.equal(JSON.parse(workflow).comparison.fixture, native.pins.inputSha256)
writeFileSync('studies/frame-05/workflow.json', workflow)
