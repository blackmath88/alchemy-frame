// Owner-supplied snapshots only. These selectors never contact a daemon.
import { VolumeUnavailableError } from './errors.mjs'
import { bindVolume } from './volume.mjs'

export function usbFixture(snapshot, expected) {
  const devices = Object.values(snapshot)
  const matches = devices.filter(
    entry => entry['org.freedesktop.UDisks2.Block']?.IdUUID === expected.uuid,
  )
  if (matches.length !== 1)
    throw new VolumeUnavailableError({ reason: 'wrong volume' })
  const mountPoints =
    matches[0]['org.freedesktop.UDisks2.Filesystem']?.MountPoints || []
  const paths = mountPoints.map(bytes =>
    Buffer.from(bytes).toString().replace(/\0$/, ''),
  )
  if (!paths.includes(expected.directory))
    throw new VolumeUnavailableError({ reason: 'disconnected volume' })
  return bindVolume({ directory: expected.directory, identity: expected.uuid })
}

export function nasFixture(response, expected) {
  if (response.error || !Array.isArray(response.result))
    throw new VolumeUnavailableError({ reason: 'share lookup failed' })
  const selected = response.result.filter(
    share =>
      share.name === expected.share &&
      share.enabled &&
      share.path === expected.remotePath,
  )
  if (selected.length !== 1)
    throw new VolumeUnavailableError({ reason: 'wrong share' })
  return bindVolume({ directory: expected.directory, identity: expected.share })
}
