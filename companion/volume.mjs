import { lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { VolumeUnavailableError } from './errors.mjs'

// Fixture for an already-mounted device. Only the owner's selected directory is inspected.
export function bindVolume({ directory, identity }) {
  function resolve() {
    if (!lstatSync(directory).isDirectory())
      throw new VolumeUnavailableError({ reason: 'disconnected volume' })
    const marker = join(directory, '.frame-volume')
    if (
      !lstatSync(marker).isFile() ||
      readFileSync(marker, 'utf8') !== identity
    )
      throw new VolumeUnavailableError({ reason: 'wrong volume' })
    return directory
  }
  resolve()
  return { resolve }
}
