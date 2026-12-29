import * as Data from 'effect/Data'
import type { Scale } from './bindings.ts'

export type Action = 'read' | 'favourite' | 'prepare' | 'approve' | 'withdraw'
export type Review = { favourite: boolean, prepared: boolean, approved: boolean }
export class ReviewDenied extends Data.TaggedError('ReviewDenied')<{action: Action}> {}

export function decide(scale: Scale, state: Review, action: Action): Review {
  if (action === 'read') { return state }
  if (action === 'favourite') { return { ...state, favourite: !state.favourite } }
  if (scale === 'birthday') { throw new ReviewDenied({action}) }
  if (action === 'prepare') { return { ...state, prepared: true } }
  if (action === 'approve' && state.prepared) { return { ...state, approved: true } }
  if (action === 'withdraw') { return { ...state, approved: false } }
  throw new ReviewDenied({action})
}
