import { Schema as S } from 'effect'
import { defineMessageUnion } from 'foldkit/message'
import { Party, Recipe, Invitation, EventList } from './client.ts'
import { decorations } from './decoration.ts'

const Capability = S.Literals([
  'guestCameras',
  'sharedAlbum',
  'photoWall',
  'decorations',
  'printing',
  'recurring',
  'accounts',
])
export const Kind = S.Literals(['join', 'wall'])
export const Style = S.Literals(decorations)
const Output = S.Literals(['original', 'decorated'])
export const Model = S.Struct({
  party: Party,
  recipe: Recipe,
  events: EventList,
  invitation: S.optional(Invitation),
  busy: S.Boolean,
  notice: S.String,
  plan: S.String,
  newName: S.String,
  webcam: S.Boolean,
  cameraOpen: S.Boolean,
  draft: S.String,
  draftId: S.String,
  photo: S.String,
  original: S.String,
  derivative: S.String,
  output: S.optional(Output),
  style: Style,
  x: S.Number,
  y: S.Number,
  wallIndex: S.Number,
  wallCount: S.Number,
  joined: S.Boolean,
})
export type Model = typeof Model.Type
export const Message = defineMessageUnion({
  VerifiedInvitation: { name: S.String },
  Toggled: { key: Capability },
  SavedSettings: {},
  Refreshed: {},
  Loaded: { party: Party, events: EventList, notice: S.String },
  Failed: { reason: S.String },
  RequestedPlan: {},
  Planned: { text: S.String },
  Named: { value: S.String },
  CreatedEvent: {},
  RequestedLink: { kind: Kind },
  Issued: { link: Invitation },
  ClosedLink: { id: S.String },
  OpenedCamera: {},
  EnabledCamera: {},
  CameraReady: {},
  CameraMounted: {},
  ClosedCamera: {},
  Captured: {},
  DraftReady: { png: S.String, id: S.String },
  Retook: {},
  Submitted: {},
  Contributed: {},
  SelectedPhoto: { id: S.String },
  ReceivedPhoto: { id: S.String, original: S.String },
  Edited: { style: Style, x: S.Number, y: S.Number },
  Decorated: { data: S.String },
  ChoseOutput: { value: Output },
  Printed: {},
  PrintFinished: {},
  Moderated: { approved: S.Boolean },
  WallTick: { advance: S.Boolean },
  WallUpdated: { count: S.Number, name: S.String, id: S.String, image: S.String, index: S.Number },
})
export type PartyMessage = typeof Message.Type
