import type { Schema } from 'effect'

// Each host supplies its own pinned Effect Schema runtime.
export function eventRecipeSchema(S: typeof Schema) {
  return S.Struct({
    guestCameras: S.Boolean,
    sharedAlbum: S.Boolean,
    photoWall: S.Boolean,
    decorations: S.Boolean,
    printing: S.Boolean,
    recurring: S.Boolean,
    accounts: S.Boolean,
  })
}
export const defaultRecipe = {
  guestCameras: false,
  sharedAlbum: false,
  photoWall: false,
  decorations: true,
  printing: true,
  recurring: false,
  accounts: false,
}
export type EventRecipe = typeof defaultRecipe
export type Capability = keyof EventRecipe

export const capabilities: { key: Capability; title: string }[] = [
  { key: 'guestCameras', title: 'Guest phone cameras' },
  { key: 'sharedAlbum', title: 'Shared party album' },
  { key: 'photoWall', title: 'Approved photo wall' },
  { key: 'decorations', title: 'Filters and decorations' },
  { key: 'printing', title: 'Print photographs' },
  { key: 'recurring', title: 'Recurring birthdays' },
  { key: 'accounts', title: 'Family accounts across devices' },
]
export function needsCatalog(r: EventRecipe) {
  return r.sharedAlbum || r.guestCameras || r.photoWall
}
export function resolveRecipe(r: EventRecipe, companion: boolean): Record<Capability, string> {
  return {
    guestCameras: companion
      ? 'Invite guests to contribute to this album.'
      : 'Prepare the local companion and a private camera-accessible origin.',
    sharedAlbum:
      companion && (r.guestCameras || r.photoWall)
        ? 'Guest contributions and the wall reuse this private host album.'
        : companion
          ? 'The host collects originals in the private SQLite catalog.'
          : 'Prepare the companion to collect photos from other devices.',
    photoWall: companion
      ? 'Only approved photos reach the display.'
      : 'Approve photos on this profile for a local wall.',
    decorations: 'Drawn on this device. No infrastructure required.',
    printing: 'Choose an image and open the system print dialog.',
    recurring: 'Create a separate album and return to a previous birthday.',
    accounts:
      'Research only. Shared family access needs persistent accounts, sessions and event membership.',
  }
}

export function partyFailureSchema(S: typeof Schema) {
  return S.Struct({
    code: S.Literals([
      'TooLarge',
      'InvalidRequest',
      'WrongGrant',
      'Revoked',
      'Expired',
      'Disabled',
      'HostRequired',
      'InvalidPhoto',
      'UploadRate',
      'UploadQuota',
      'UnknownEvent',
      'InvalidName',
      'UnknownRoute',
      'Conflict',
      'PhotoUnavailable',
      'PartyUnavailable',
    ]),
    error: S.String,
  })
}
