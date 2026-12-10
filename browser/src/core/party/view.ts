import { Effect, Schema as S } from 'effect'
import { Mount } from 'foldkit'
import type { HtmlBuilder } from 'foldkit/html'
import { mountScenicReplay } from '../../frame/cameraSources.ts'
import { attachWebcamToVideo, detachWebcamFromVideo } from '../../frame/webcam.ts'
import { capabilities, resolveRecipe } from './recipe.ts'
import { decorations } from './decoration.ts'
import { Message, type Model, type PartyMessage } from './state.ts'

const Preview = Mount.define('MountPartyCamera', {
  args: { webcam: S.Boolean },
  messages: [Message.CameraMounted],
  execute: ({ element, webcam }) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        if (!webcam) return mountScenicReplay(element, 'birthday')
        attachWebcamToVideo(element)
        return () => detachWebcamFromVideo(element)
      }),
      release => Effect.sync(release),
    ).pipe(Effect.as(Message.CameraMounted())),
})

export function partyView(
  {
    role,
    event,
    connected,
    hostUrl,
  }: {
    role: 'setup' | 'join' | 'wall'
    event: string
    connected: boolean
    hostUrl: (id: string) => string
  },
  m: Model,
  h: HtmlBuilder<PartyMessage>,
) {
  const button = (label: string, msg: PartyMessage, disabled = false, pressed?: boolean) =>
    h.button(
      [
        h.Type('button'),
        h.Disabled(m.busy || disabled),
        ...(pressed === undefined ? [] : [h.AriaPressed(pressed ? 'true' : 'false')]),
        h.OnClick(msg),
      ],
      [label],
    )
  const heading = (t: string) => h.h2([], [t])
  const camera = () =>
    h.section(
      [h.Id('booth-display')],
      [
        heading(role === 'join' ? m.party.name : 'Party camera'),
        m.draft
          ? h.img([
              h.Class('party-preview'),
              h.Src('data:image/png;base64,' + m.draft),
              h.Alt('Captured original'),
            ])
          : m.webcam || role === 'setup'
            ? m.webcam
              ? h.video([
                  h.Class('party-preview'),
                  h.Muted(true),
                  h.Playsinline(true),
                  h.OnMount(Preview({ webcam: true })),
                ])
              : h.video([
                  h.Class('party-preview'),
                  h.Muted(true),
                  h.Playsinline(true),
                  h.OnMount(Preview({ webcam: false })),
                ])
            : h.img([
                h.Class('party-cover'),
                h.Src('./worlds/birthday.svg'),
                h.Alt('Birthday party illustration'),
              ]),
        h.div(
          [h.Class('party-actions')],
          m.draft
            ? [
                button(role === 'join' ? 'Add to party album' : 'Save to album', Message.Submitted()),
                button('Retake', Message.Retook()),
              ]
            : [
                ...(m.webcam || role === 'setup' ? [button('Take photo', Message.Captured())] : []),
                !m.webcam
                  ? button('Enable camera', Message.EnabledCamera())
                  : button('Stop camera', Message.ClosedCamera()),
                role === 'setup' && !m.webcam ? button('Close camera', Message.ClosedCamera()) : h.empty,
              ],
        ),
        !m.webcam && !m.draft
          ? h.p(
              [],
              [role === 'join' ? 'Your camera opens when you give permission.' : 'Local garden replay'],
            )
          : h.empty,
      ],
    )
  const link = m.invitation
  const selected = m.party.photos.find(p => p.id === m.photo)
  const output = m.output === 'decorated' ? m.derivative : m.original
  const options = resolveRecipe(m.recipe, connected)
  const detail = () =>
    h.section(
      [],
      [
        heading('Photo studio'),
        h.img([
          h.Class('party-preview'),
          h.Alt('Output preview'),
          h.Src(m.output === 'original' ? m.original : m.derivative || m.original),
        ]),
        m.party.recipe.decorations
          ? h.div(
              [],
              [
                h.div(
                  [h.Class('party-actions')],
                  decorations.map(style =>
                    button(
                      style,
                      Message.Edited({ style, x: m.x, y: m.y }),
                      false,
                      Boolean(m.derivative) && m.style === style,
                    ),
                  ),
                ),
                m.derivative && !['Birthday frame', 'Monochrome'].includes(m.style)
                  ? h.div(
                      [h.Class('party-actions')],
                      [
                        ...(
                          [
                            ['Left', -10, 0],
                            ['Right', 10, 0],
                            ['Up', 0, -10],
                            ['Down', 0, 10],
                          ] as const
                        ).map(([label, dx, dy]) =>
                          button(
                            label,
                            Message.Edited({
                              style: m.style,
                              x: Math.min(90, Math.max(10, m.x + dx)),
                              y: Math.min(90, Math.max(10, m.y + dy)),
                            }),
                          ),
                        ),
                      ],
                    )
                  : h.empty,
              ],
            )
          : h.empty,
        h.div(
          [h.Class('party-actions')],
          [
            button(
              'Use original',
              Message.ChoseOutput({ value: 'original' }),
              false,
              m.output === 'original',
            ),
            m.derivative
              ? button(
                  'Use decorated copy',
                  Message.ChoseOutput({ value: 'decorated' }),
                  false,
                  m.output === 'decorated',
                )
              : h.empty,
          ],
        ),
        m.output
          ? h.div(
              [h.Class('party-actions')],
              [
                h.a(
                  [
                    h.Href(output),
                    h.Download(
                      m.photo + '-' + m.output + (output.startsWith('data:image/bmp') ? '.bmp' : '.png'),
                    ),
                  ],
                  ['Download ' + m.output],
                ),
                m.party.recipe.printing ? button('Print ' + m.output + '…', Message.Printed()) : h.empty,
              ],
            )
          : h.empty,
        m.party.recipe.photoWall && selected
          ? button(
              selected.approved ? 'Withdraw from wall' : 'Approve for wall',
              Message.Moderated({ approved: !selected.approved }),
            )
          : h.empty,
      ],
    )
  const host = () => [
    h.section(
      [],
      [
        heading('Set up your party'),
        h.fieldset(
          [h.Disabled(m.busy)],
          capabilities.map(({ key, title }) =>
            h.label(
              [h.Class('party-option')],
              [
                h.input([
                  h.Type('checkbox'),
                  h.Checked(m.recipe[key]),
                  h.OnClick(Message.Toggled({ key })),
                ]),
                h.span([], [h.strong([], [title]), h.small([], [options[key]])]),
              ],
            ),
          ),
        ),
        h.div(
          [h.Class('party-actions')],
          [
            button('Save party settings', Message.SavedSettings()),
            connected ? button('Preview resource plan', Message.RequestedPlan()) : h.empty,
          ],
        ),
        m.plan ? h.p([], [m.plan]) : h.empty,
      ],
    ),
    h.section(
      [],
      [
        heading('Party album'),
        h.p(
          [],
          [
            m.party.photos.length +
              ' saved · ' +
              (connected ? 'Local companion' : 'This browser profile'),
          ],
        ),
        h.div(
          [h.Class('party-actions')],
          [
            button('Open party camera', Message.OpenedCamera()),
            button('Refresh album', Message.Refreshed()),
          ],
        ),
        h.div(
          [h.Class('party-actions')],
          m.party.photos.map((p, i) =>
            h.keyed('button')(
              p.id,
              [h.Disabled(m.busy), h.OnClick(Message.SelectedPhoto({ id: p.id }))],
              ['Photo ' + (i + 1) + (p.approved ? ' · On wall' : '')],
            ),
          ),
        ),
      ],
    ),
    m.cameraOpen ? camera() : h.empty,
    m.original ? detail() : h.empty,
    m.party.recipe.guestCameras || m.party.recipe.photoWall || m.party.links.length
      ? h.section(
          [],
          [
            heading('Guests and display'),
            h.div(
              [h.Class('party-actions')],
              [
                connected && m.party.recipe.guestCameras
                  ? button('Create Join the Party QR', Message.RequestedLink({ kind: 'join' }))
                  : h.empty,
                m.party.recipe.photoWall
                  ? connected
                    ? button('Create display link', Message.RequestedLink({ kind: 'wall' }))
                    : h.a(
                        [
                          h.Href('?party=wall&local=1&event=' + encodeURIComponent(event)),
                          h.Target('_blank'),
                          h.Rel('noopener'),
                        ],
                        ['Open local wall'],
                      )
                  : h.empty,
              ],
            ),
            !connected && m.party.recipe.guestCameras
              ? h.p([], ['Open the companion’s private Birthday operator link to invite guests.'])
              : h.empty,
            link
              ? h.div(
                  [h.Class('party-invite')],
                  [
                    h.img([
                      h.Src(link.qr),
                      h.Alt(link.role === 'join' ? 'Join the Party QR' : 'Approved wall QR'),
                    ]),
                    h.div(
                      [],
                      [
                        h.a(
                          [h.Href(link.url), h.Target('_blank'), h.Rel('noreferrer noopener')],
                          [link.role === 'join' ? 'Join the Party' : 'Open photo wall'],
                        ),
                        h.p(
                          [],
                          [
                            link.role === 'join'
                              ? 'Guests may add photos until this invitation expires.'
                              : 'The display may read approved photos.',
                          ],
                        ),
                        h.small([], ['Loopback link · A phone needs a reachable private HTTPS origin.']),
                      ],
                    ),
                  ],
                )
              : h.empty,
            ...m.party.links.map(l =>
              h.keyed('div')(
                l.id,
                [h.Class('party-link-row')],
                [
                  h.span(
                    [],
                    [
                      (l.role === 'join' ? 'Guest invitation' : 'Display link') +
                        ' · expires ' +
                        new Date(l.expires).toLocaleTimeString(),
                    ],
                  ),
                  button('Close link', Message.ClosedLink({ id: l.id })),
                ],
              ),
            ),
          ],
        )
      : h.empty,
    m.party.recipe.recurring || m.events.length > 1
      ? h.section(
          [],
          [
            heading('Family archive'),
            ...m.events.map(e => h.keyed('p')(e.id, [], [h.a([h.Href(hostUrl(e.id))], [e.name])])),
            m.party.recipe.recurring
              ? h.div(
                  [h.Class('party-actions')],
                  [
                    h.input([
                      h.AriaLabel('New birthday name'),
                      h.Placeholder('Name the next birthday'),
                      h.Value(m.newName),
                      h.OnInput(value => Message.Named({ value })),
                    ]),
                    button('Create birthday', Message.CreatedEvent(), !m.newName.trim()),
                  ],
                )
              : h.empty,
          ],
        )
      : h.empty,
  ]
  return {
    title: role === 'join' ? 'Join the Party · FRAME' : m.party.name + ' · FRAME',
    body: h.main(
      [h.Class('birthday-party birthday')],
      [
        h.header(
          [],
          [
            role === 'setup'
              ? h.a(
                  [h.Href('?mode=birthday&view=setup' + (connected ? '&host=companion' : ''))],
                  ['← Event setup'],
                )
              : h.strong([], ['FRAME']),
            h.h1(
              [],
              [
                role === 'join'
                  ? 'Join the Party'
                  : role === 'wall'
                    ? 'Birthday photo wall'
                    : m.party.name,
              ],
            ),
          ],
        ),
        h.p([h.Role('status'), h.Class('party-notice')], [m.notice]),
        ...(role === 'join'
          ? m.joined
            ? [camera()]
            : []
          : role === 'wall'
            ? [
                m.original
                  ? h.img([h.Class('party-wall'), h.Src(m.original), h.Alt('Approved party photograph')])
                  : h.p([], [m.notice ? 'Display unavailable.' : 'Waiting for an approved photograph.']),
                m.wallCount > 1 ? button('Next photo', Message.WallTick({ advance: true })) : h.empty,
              ]
            : m.events.length
              ? host()
              : [button('Retry party setup', Message.Refreshed())]),
      ],
    ),
  }
}
