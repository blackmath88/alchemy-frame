import { Context, Effect, Layer } from 'effect'

// The same synchronous Catalog operations serve the booth, guest inputs and
// both displays. Callers validate their external grant before entering here.
export function withCatalogRole(catalog, event, role, use) {
  const key = Symbol(role)
  catalog.scopes.set(key, { event, role, station: 'A' })
  try {
    return use(key)
  } finally {
    catalog.scopes.delete(key)
  }
}

export class Contributions extends Context.Service()('frame/party/Contributions') {}
export class PhotoWall extends Context.Service()('frame/party/PhotoWall') {}

export function partyLayer(catalog, event, recipe) {
  const guest = recipe.guestCameras
    ? Layer.succeed(Contributions, {
        save: (id, bytes, input, quota) =>
          Effect.sync(() =>
            withCatalogRole(catalog, event, 'station', key =>
              catalog.save(key, event, id, bytes, input, quota),
            ),
          ),
      })
    : Layer.empty
  const wall = recipe.photoWall
    ? Layer.succeed(PhotoWall, {
        list: () =>
          Effect.sync(() => withCatalogRole(catalog, event, 'display', key => catalog.feed(key, event))),
        image: id =>
          Effect.sync(() =>
            withCatalogRole(catalog, event, 'display', key => catalog.stagePhoto(key, event, 'A', id)),
          ),
        moderate: (id, approved) =>
          Effect.sync(() =>
            withCatalogRole(catalog, event, 'operator', key =>
              catalog.moderate(key, event, 'A', id, approved),
            ),
          ),
      })
    : Layer.empty
  return Layer.merge(guest, wall)
}
