import type { StationId } from '../../../browser/src/frame/model'
import type { World, Tenant } from '../../../browser/src/frame/worlds'
export declare const scenes: Record<
  World,
  readonly (readonly [
    StationId,
    string,
    string,
    ('birthday' | `cola-coca/${Tenant}`)?,
  ])[]
>
