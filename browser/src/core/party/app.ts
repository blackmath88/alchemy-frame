import { Effect, Schema as S, Stream, Struct } from 'effect'
import { Command, Runtime, Subscription, type Update } from 'foldkit'
import { CaptureInput, captureInputLayer } from '../../frame/cameraSources.ts'
import { startWebcam, stopWebcam } from '../../frame/webcam.ts'
import { companionAvailable } from '../../frame/client.ts'
import { makePartyClient, Recipe } from './client.ts'
import { defaultRecipe } from './recipe.ts'
import { decorate, printImage } from './decoration.ts'
import { Model, Message, Kind, Style, type PartyMessage } from './state.ts'
import { partyView } from './view.ts'
import './party.css'

const perform = <T>(f: () => Promise<T>) =>
  Effect.tryPromise({
    try: f,
    catch: e => Message.Failed({ reason: e instanceof Error ? e.message : String(e) }),
  })
const recover = (failure: ReturnType<typeof Message.Failed>) => Effect.succeed(failure)

export function runParty(role: 'setup' | 'join' | 'wall') {
  const params = new URLSearchParams(location.search)
  const event = params.get('event') || 'birthday'
  const connected = companionAvailable() && (
    role === 'join' ||
    (role === 'wall' ? params.get('local') !== '1' : params.get('host') === 'companion'))
  const client = makePartyClient(role, event, connected)
  const hostUrl = (id: string) =>
    '?party=setup&event=' + encodeURIComponent(id) + (connected ? '&host=companion' : '')
  const loaded = async (notice = '') => Message.Loaded({ ...(await client.load()), notice })
  const Verify = Command.define('VerifyPartyInvitation', {
    messages: [Message.VerifiedInvitation, Message.Failed],
    execute: perform(async () => Message.VerifiedInvitation(await client.verify())).pipe(
      Effect.catch(recover),
    ),
  })
  const Read = Command.define('ReadBirthdayAlbum', {
    messages: [Message.Loaded, Message.Failed],
    execute: perform(() => loaded()).pipe(Effect.catch(recover)),
  })
  const Save = Command.define('SaveBirthdayRecipe', {
    args: { recipe: Recipe },
    messages: [Message.Loaded, Message.Failed],
    execute: ({ recipe }) =>
      perform(async () => {
        await client.save(recipe)
        return loaded('Party settings saved.')
      }).pipe(Effect.catch(recover)),
  })
  const Plan = Command.define('PlanBirthdayRecipe', {
    args: { recipe: Recipe },
    messages: [Message.Planned, Message.Failed],
    execute: ({ recipe }) =>
      perform(async () => Message.Planned({ text: await client.plan(recipe) })).pipe(
        Effect.catch(recover),
      ),
  })
  const Invite = Command.define('IssuePartyLink', {
    args: { kind: Kind },
    messages: [Message.Issued, Message.Failed],
    execute: ({ kind }) =>
      perform(async () => Message.Issued({ link: await client.invite(kind) })).pipe(
        Effect.catch(recover),
      ),
  })
  const Revoke = Command.define('ClosePartyLink', {
    args: { id: S.String },
    messages: [Message.Loaded, Message.Failed],
    execute: ({ id }) =>
      perform(async () => {
        await client.revoke(id)
        return loaded('Link closed.')
      }).pipe(Effect.catch(recover)),
  })
  const Next = Command.define('CreateBirthday', {
    args: { name: S.String },
    messages: [Message.Loaded, Message.Failed],
    execute: ({ name }) =>
      perform(async () => {
        const id = await client.next(name)
        location.assign(hostUrl(id))
        return loaded()
      }).pipe(Effect.catch(recover)),
  })
  const Enable = Command.define('StartPartyCamera', {
    messages: [Message.CameraReady, Message.Failed],
    execute: perform(async () => {
      await startWebcam()
      return Message.CameraReady()
    }).pipe(Effect.catch(recover)),
  })
  const Stop = Command.define('StopPartyCamera', {
    messages: [Message.CameraMounted],
    execute: Effect.sync(() => {
      stopWebcam()
      return Message.CameraMounted()
    }),
  })
  const Capture = Command.define('CapturePartyOriginal', {
    args: { webcam: S.Boolean },
    messages: [Message.DraftReady, Message.Failed],
    execute: ({ webcam }) =>
      Effect.gen(function* () {
        const camera = yield* CaptureInput
        return Message.DraftReady({ png: yield* camera.framePng, id: crypto.randomUUID() })
      }).pipe(
        Effect.provide(
          captureInputLayer(
            webcam ? { kind: 'local-webcam' } : { kind: 'local-replay', source: 'birthday' },
          ),
        ),
        Effect.catch(error => Effect.succeed(Message.Failed({ reason: error.reason }))),
      ),
  })
  const Upload = Command.define('ContributeOriginal', {
    args: { id: S.String, png: S.String, webcam: S.Boolean },
    messages: [Message.Contributed, Message.Failed],
    execute: ({ id, png, webcam }) =>
      perform(async () => {
        await client.contribute(id, png, webcam)
        return Message.Contributed()
      }).pipe(Effect.catch(recover)),
  })
  const OpenPhoto = Command.define('OpenPartyPhoto', {
    args: { id: S.String },
    messages: [Message.ReceivedPhoto, Message.Failed],
    execute: ({ id }) =>
      perform(async () => Message.ReceivedPhoto({ id, original: await client.photo(id) })).pipe(
        Effect.catch(recover),
      ),
  })
  const Edit = Command.define('RenderPartyDecoration', {
    args: { original: S.String, style: Style, x: S.Number, y: S.Number },
    messages: [Message.Decorated, Message.Failed],
    execute: ({ original, style, x, y }) =>
      perform(async () => Message.Decorated({ data: await decorate(original, style, x, y) })).pipe(
        Effect.catch(recover),
      ),
  })
  const Approve = Command.define('ModerateBirthdayPhoto', {
    args: { id: S.String, approved: S.Boolean },
    messages: [Message.Loaded, Message.Failed],
    execute: ({ id, approved }) =>
      perform(async () => {
        await client.approve(id, approved)
        return loaded(approved ? 'Photo approved for the wall.' : 'Photo withdrawn.')
      }).pipe(Effect.catch(recover)),
  })
  const Print = Command.define('PrintPartyOutput', {
    args: { image: S.String },
    messages: [Message.PrintFinished, Message.Failed],
    execute: ({ image }) =>
      perform(async () => {
        await printImage(image)
        return Message.PrintFinished()
      }).pipe(Effect.catch(recover)),
  })
  const Wall = Command.define('ReadBirthdayWall', {
    args: { index: S.Number },
    messages: [Message.WallUpdated, Message.Failed],
    execute: ({ index }) =>
      perform(async () => {
        const feed = await client.wall()
        const i = feed.photos.length ? index % feed.photos.length : 0
        const id = feed.photos[i]?.id ?? ''
        return Message.WallUpdated({
          name: feed.name,
          id,
          image: id ? await client.photo(id) : '',
          index: i + 1,
          count: feed.photos.length,
        })
      }).pipe(Effect.catch(recover)),
  })
  const initial: Model = {
    party: { id: event, name: 'The Birthday', recipe: defaultRecipe, photos: [], links: [] },
    recipe: defaultRecipe,
    events: [],
    busy: true,
    notice: '',
    plan: '',
    newName: '',
    webcam: false,
    cameraOpen: role === 'join',
    draft: '',
    draftId: '',
    photo: '',
    original: '',
    derivative: '',
    style: 'Party hat',
    x: 50,
    y: 35,
    wallIndex: 0,
    wallCount: 0,
    joined: false,
  }
  type Result = Update.Return<Model, PartyMessage>
  const update = (model: Model, message: PartyMessage) => {
    const set = (fields: Partial<Model>): Model => Struct.assign(model, fields) as Model
    const run = (commands: NonNullable<Result['commands']>, fields: Partial<Model> = {}): Result =>
      model.busy ? { model } : { model: set({ ...fields, busy: true, notice: '' }), commands }
    return Message.match<Result>(message, {
      VerifiedInvitation: ({ name }) => ({
        model: set({ joined: true, busy: false, party: { ...model.party, name } }),
      }),
      Toggled: ({ key }) => ({
        model: set({ recipe: { ...model.recipe, [key]: !model.recipe[key] }, plan: '' }),
      }),
      SavedSettings: () => run([Save({ recipe: model.recipe })]),
      Refreshed: () => run([Read()]),
      Loaded: ({ party, events, notice }) => ({
        model: set({
          party,
          events,
          recipe: party.recipe,
          notice,
          busy: false,
          invitation:
            model.invitation && party.links.some(l => l.id === model.invitation?.id)
              ? model.invitation
              : undefined,
          ...(!party.recipe.decorations ? { derivative: '', output: undefined } : {}),
        }),
      }),
      Failed: ({ reason }) => ({
        model: set({
          busy: false,
          notice: reason,
          ...(role === 'wall' ? { original: '', photo: '' } : {}),
        }),
      }),
      RequestedPlan: () => run([Plan({ recipe: model.recipe })]),
      Planned: ({ text }) => ({ model: set({ plan: text, busy: false }) }),
      Named: ({ value }) => ({ model: set({ newName: value }) }),
      CreatedEvent: () => run([Next({ name: model.newName })]),
      RequestedLink: ({ kind }) => run([Invite({ kind })]),
      Issued: ({ link }) => ({
        model: set({
          busy: false,
          invitation: link,
          party: { ...model.party, links: [...model.party.links, link] },
        }),
      }),
      ClosedLink: ({ id }) => run([Revoke({ id })]),
      OpenedCamera: () => ({ model: set({ cameraOpen: true }) }),
      EnabledCamera: () => run([Enable()]),
      CameraReady: () => ({ model: set({ webcam: true, busy: false }) }),
      CameraMounted: () => ({ model }),
      ClosedCamera: () => ({
        model: set({ cameraOpen: role === 'join', webcam: false, draft: '' }),
        commands: [Stop()],
      }),
      Captured: () => run([Capture({ webcam: model.webcam })]),
      DraftReady: ({ png, id }) => ({ model: set({ draft: png, draftId: id, busy: false }) }),
      Retook: () => ({ model: set({ draft: '', notice: '' }) }),
      Submitted: () => run([Upload({ id: model.draftId, png: model.draft, webcam: model.webcam })]),
      Contributed: () =>
        role === 'join'
          ? { model: set({ draft: '', busy: false, notice: 'Added to the party album.' }) }
          : { model: set({ draft: '', cameraOpen: false, webcam: false }), commands: [Stop(), Read()] },
      SelectedPhoto: ({ id }) => run([OpenPhoto({ id })]),
      ReceivedPhoto: ({ id, original }) => ({
        model: set({
          photo: id,
          original,
          derivative: '',
          output: undefined,
          busy: false,
          x: 50,
          y: 35,
        }),
      }),
      Edited: ({ style, x, y }) =>
        run([Edit({ original: model.original, style, x, y })], { style, x, y, output: undefined }),
      Decorated: ({ data }) => ({ model: set({ derivative: data, busy: false }) }),
      ChoseOutput: ({ value }) => ({ model: set({ output: value }) }),
      Printed: () =>
        run([Print({ image: model.output === 'decorated' ? model.derivative : model.original })]),
      PrintFinished: () => ({ model: set({ busy: false }) }),
      Moderated: ({ approved }) => run([Approve({ id: model.photo, approved })]),
      WallTick: ({ advance }) =>
        run([Wall({ index: advance ? model.wallIndex : Math.max(0, model.wallIndex - 1) })]),
      WallUpdated: ({ id, image, name, index, count }) => ({
        model: set({
          photo: id,
          original: image,
          party: { ...model.party, name },
          wallIndex: index,
          wallCount: count,
          notice: '',
          busy: false,
        }),
      }),
    })
  }
  addEventListener('pagehide', stopWebcam, { once: true })
  Runtime.run(
    Runtime.makeApplication({
      Model,
      init: () => ({
        model: initial,
        commands: role === 'setup' ? [Read()] : role === 'wall' ? [Wall({ index: 0 })] : [Verify()],
      }),
      update,
      view: (model, h) => partyView({ role, event, connected, hostUrl }, model, h),
      devTools: false,
      container: document.getElementById('root'),
      subscriptions: Subscription.make<Model, PartyMessage>()(entry => ({
        wall: entry(
          {},
          {
            modelToDependencies: () => ({}),
            dependenciesToStream: () =>
              role === 'wall'
                ? Stream.tick('3 seconds').pipe(
                    Stream.drop(1),
                    Stream.map(() =>
                      Message.WallTick({
                        advance: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
                      }),
                    ),
                  )
                : Stream.empty,
          },
        ),
      })),
    }),
  )
}
