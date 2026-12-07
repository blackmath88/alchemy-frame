import type { Model, StationId } from './model.ts'

export const activations = {
  music: { title: 'Music', location: 'Port Echo', station: 'A' },
  sports: { title: 'Sports', location: 'Relay Park', station: 'B' },
  retail: { title: 'Retail', location: 'Arcade Square', station: 'C' },
} as const
export type Tenant = keyof typeof activations
export const tenants = Object.keys(activations) as Array<Tenant>
export const tenantOf = (value: string | null): Tenant =>
  tenants.find(tenant => tenant === value) ?? 'music'
export const activationScope = (tenant: Tenant) => 'cola-coca/' + tenant
export const stationNames: Record<StationId, string> = {
  A: 'Main Gate', B: 'Sound Meadow', C: 'Craft Alley', D: 'Lakefront', E: 'Artist Lounge',
}
export const worlds = {
  birthday: { title: 'The Birthday', description: 'A garden party, one camera and a family album.', delta: 'One booth keeps the original in the selected browser store. Camera permission belongs to the guest and the browser.' },
  festival: { title: 'Lakeside Festival', description: 'A lakeshore venue with station booths and a public stage.', delta: 'Station identity, moderation and a digital print queue join the workflow. The connected companion can serve several clients from a shared event catalog.' },
  campaign: { title: 'Cola Coca Global Campaign', description: 'Three regional activations for one fictional campaign.', delta: 'Each activation has its own local album. The central overview reads counts and the latest approved synthetic fixture setting. Regional identity services, distributed queues and retention enforcement are architectural targets.' },
}
export type World = keyof typeof worlds
export function worldOf(model: Model): World {
  return model.sessionScope.startsWith('cola-coca/') ? 'campaign'
    : model.chapter._tag === 'Festival' ? 'festival' : 'birthday'
}
export const tenantFor = (model: Model) => tenantOf(model.sessionScope.split('/')[1] ?? null)
export function worldUrl(world: World, view = 'booth', tenant: Tenant = 'music') {
  const params = new URLSearchParams({ mode: world, view })
  if (world === 'campaign') { params.set('tenant', tenant) }
  if (world === 'birthday') { params.set('store', 'device') }
  return '?' + params
}

export const campaignTenantAt = (scope: string) => tenants.find(tenant => activationScope(tenant) === scope)
