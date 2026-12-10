// Native interactive SVG diagrams & live synthetic studio viewfinder built with
// Foldkit's HtmlBuilder<Message>. Every visual state is derived purely from Model.
import { Array } from 'effect'
import type { Html, HtmlBuilder } from 'foldkit/html'

import { eventUrl } from './eventApp.ts'
import { Message } from './message.ts'
import { Chapter, WorkspaceMode, type Model, type StationId } from './model.ts'
import {
  festivalMapOf,
  graphStateOf,
  type GraphNodeProjection,
  type GraphNodeState,
} from './projection.ts'

function paletteFor(state: GraphNodeState): {
  readonly fill: string
  readonly stroke: string
  readonly badge: string
  readonly tagText: string
} {
  if (state === 'active' || state === 'noop') {
    return {
      fill: '#ffffff',
      stroke: '#0e9f6e',
      badge: '#0e9f6e',
      tagText: 'ACTIVE / NOOP',
    }
  }
  if (state === 'planned-create') {
    return {
      fill: '#ffffff',
      stroke: '#b45309',
      badge: '#b45309',
      tagText: 'PLANNED CREATE',
    }
  }
  if (state === 'planned-update') {
    return {
      fill: '#ffffff',
      stroke: '#ff4d00',
      badge: '#ff4d00',
      tagText: 'PLANNED UPDATE',
    }
  }
  if (state === 'drifted') {
    return {
      fill: '#fef3f2',
      stroke: '#d92d20',
      badge: '#d92d20',
      tagText: 'DRIFT DETECTED',
    }
  }
  if (state === 'missing-binding') {
    return {
      fill: '#fef3f2',
      stroke: '#d92d20',
      badge: '#d92d20',
      tagText: 'WRONG-BINDING 503',
    }
  }
  if (state === 'released') {
    return {
      fill: '#f4f4f2',
      stroke: '#52555a',
      badge: '#52555a',
      tagText: 'RELEASED (RETAINED)',
    }
  }
  if (state === 'preview-only') {
    return {
      fill: '#f0f4ff',
      stroke: '#3b4d8c',
      badge: '#3b4d8c',
      tagText: 'PREVIEW FIXTURE',
    }
  }
  return {
    fill: '#f4f4f2',
    stroke: '#d1d3ce',
    badge: '#73767c',
    tagText: 'INACTIVE',
  }
}

export function frameMarkSvg(h: HtmlBuilder<Message>): Html {
  return h.svg(
    [
      h.ViewBox('0 0 24 24'),
      h.Class('brand-mark'),
      h.AriaHidden(true),
    ],
    [
      h.path([
        h.D('M3 8V4h4M17 4h4v4M21 16v4h-4M7 20H3v-4'),
        h.Fill('none'),
        h.Stroke('currentColor'),
        h.StrokeWidth('2.2'),
        h.StrokeLinecap('square'),
      ]),
      h.circle([
        h.Cx('12'),
        h.Cy('12'),
        h.R('3.2'),
        h.Fill('#ff4d00'),
      ]),
    ],
  )
}

interface StudioSceneTheme {
  readonly bgTop: string
  readonly bgBottom: string
  readonly glowA: string
  readonly glowB: string
  readonly accent: string
  readonly label: string
  readonly silhouette: string
}

function studioThemeFor(chapter: Chapter, station: StationId): StudioSceneTheme {
  if (Chapter.guards.Birthday(chapter)) {
    return {
      bgTop: '#1a2220',
      bgBottom: '#2d3b32',
      glowA: '#ff9a3c',
      glowB: '#ffd166',
      accent: '#ff4d00',
      label: 'GARDEN STUDIO',
      silhouette: '#111614',
    }
  }
  if (station === 'A') {
    return {
      bgTop: '#151926',
      bgBottom: '#292338',
      glowA: '#ff6b35',
      glowB: '#f7b267',
      accent: '#ff4d00',
      label: 'STATION A · MAIN GATE',
      silhouette: '#101218',
    }
  }
  if (station === 'B') {
    return {
      bgTop: '#101a24',
      bgBottom: '#16303d',
      glowA: '#0e9f6e',
      glowB: '#38bdf8',
      accent: '#0e9f6e',
      label: 'STATION B · SOUND MEADOW',
      silhouette: '#0c1218',
    }
  }
  if (station === 'C') {
    return {
      bgTop: '#1f1916',
      bgBottom: '#35271f',
      glowA: '#f59e0b',
      glowB: '#fb7185',
      accent: '#f59e0b',
      label: 'STATION C · CRAFT ALLEY',
      silhouette: '#141110',
    }
  }
  if (station === 'D') {
    return {
      bgTop: '#0f172a',
      bgBottom: '#1e3a5f',
      glowA: '#60a5fa',
      glowB: '#a78bfa',
      accent: '#38bdf8',
      label: 'STATION D · LAKEFRONT',
      silhouette: '#0b101d',
    }
  }
  return {
    bgTop: '#1b1322',
    bgBottom: '#341a33',
    glowA: '#f43f5e',
    glowB: '#fb923c',
    accent: '#ff4d00',
    label: 'STATION E · ARTIST LOUNGE',
    silhouette: '#120d16',
  }
}

export function studioViewfinderSvg(
  model: Model,
  nextSeq: number,
  h: HtmlBuilder<Message>,
): Html {
  const theme = studioThemeFor(model.chapter, model.selectedStation)
  const frameCode = `#${String(nextSeq).padStart(3, '0')}`
  const gradId = `vf-bg-${model.chapter._tag}-${model.selectedStation}`

  return h.svg(
    [
      h.ViewBox('0 0 800 500'),
      h.Class('viewfinder-svg'),
      h.Role('img'),
      h.AriaLabel(`Live studio camera preview for ${theme.label}`),
    ],
    [
      h.defs(
        [],
        [
          h.linearGradient(
            [h.Id(gradId), h.X1('0'), h.Y1('0'), h.X2('1'), h.Y2('1')],
            [
              h.stop([h.Offset('0%'), h.StopColor(theme.bgTop)]),
              h.stop([h.Offset('100%'), h.StopColor(theme.bgBottom)]),
            ],
          ),
        ],
      ),
      h.rect([
        h.X('0'),
        h.Y('0'),
        h.Width('800'),
        h.Height('500'),
        h.Fill(`url(#${gradId})`),
      ]),
      // Ambient studio light discs
      h.circle([
        h.Cx('220'),
        h.Cy('175'),
        h.R('130'),
        h.Fill(theme.glowA),
        h.Opacity('0.24'),
      ]),
      h.circle([
        h.Cx('610'),
        h.Cy('150'),
        h.R('110'),
        h.Fill(theme.glowB),
        h.Opacity('0.2'),
      ]),
      h.circle([
        h.Cx('410'),
        h.Cy('240'),
        h.R('175'),
        h.Fill(theme.glowB),
        h.Opacity('0.1'),
      ]),
      // Crisp studio bokeh highlights
      h.circle([
        h.Cx('148'),
        h.Cy('126'),
        h.R('16'),
        h.Fill('#ffffff'),
        h.Opacity('0.14'),
      ]),
      h.circle([
        h.Cx('668'),
        h.Cy('234'),
        h.R('22'),
        h.Fill(theme.glowB),
        h.Opacity('0.22'),
      ]),
      h.circle([
        h.Cx('545'),
        h.Cy('108'),
        h.R('10'),
        h.Fill('#ffffff'),
        h.Opacity('0.22'),
      ]),
      // Subtle studio horizon & subject framing
      h.rect([
        h.X('0'),
        h.Y('382'),
        h.Width('800'),
        h.Height('118'),
        h.Fill(theme.silhouette),
        h.Opacity('0.45'),
      ]),
      // Playful geometric studio guests in frame
      h.g(
        [h.Opacity('0.72')],
        [
          h.circle([
            h.Cx('346'),
            h.Cy('258'),
            h.R('36'),
            h.Fill(theme.glowB),
            h.Opacity('0.88'),
          ]),
          h.path([
            h.D('M286 410 C286 338 312 314 346 314 C380 314 406 338 406 410 Z'),
            h.Fill(theme.glowA),
            h.Opacity('0.78'),
          ]),
          h.circle([
            h.Cx('454'),
            h.Cy('274'),
            h.R('32'),
            h.Fill('#f4f4f2'),
            h.Opacity('0.82'),
          ]),
          h.path([
            h.D('M402 410 C402 348 424 326 454 326 C484 326 506 348 506 410 Z'),
            h.Fill(theme.glowB),
            h.Opacity('0.68'),
          ]),
        ],
      ),
      // Optical rule-of-thirds hairlines
      h.line([
        h.X1('266'),
        h.Y1('36'),
        h.X2('266'),
        h.Y2('464'),
        h.Stroke('#ffffff'),
        h.StrokeWidth('0.8'),
        h.Opacity('0.12'),
      ]),
      h.line([
        h.X1('534'),
        h.Y1('36'),
        h.X2('534'),
        h.Y2('464'),
        h.Stroke('#ffffff'),
        h.StrokeWidth('0.8'),
        h.Opacity('0.12'),
      ]),
      h.line([
        h.X1('36'),
        h.Y1('176'),
        h.X2('764'),
        h.Y2('176'),
        h.Stroke('#ffffff'),
        h.StrokeWidth('0.8'),
        h.Opacity('0.12'),
      ]),
      h.line([
        h.X1('36'),
        h.Y1('334'),
        h.X2('764'),
        h.Y2('334'),
        h.Stroke('#ffffff'),
        h.StrokeWidth('0.8'),
        h.Opacity('0.12'),
      ]),
      // Center focus reticle
      h.path([
        h.D('M386 250 H396 M404 250 H414 M400 236 V246 M400 254 V264'),
        h.Stroke('#ffffff'),
        h.StrokeWidth('1.2'),
        h.Opacity('0.55'),
      ]),
      // Crisp Leica-style corner brackets
      h.path([
        h.D('M36 74 V36 H74 M726 36 H764 V74 M764 426 V464 H726 M74 464 H36 V426'),
        h.Fill('none'),
        h.Stroke('#ffffff'),
        h.StrokeWidth('2'),
        h.Opacity('0.72'),
      ]),
      // Subtle viewfinder HUD text
      h.circle([
        h.Cx('56'),
        h.Cy('56'),
        h.R('4.5'),
        h.Fill('#0e9f6e'),
      ]),
      h.text(
        [
          h.X('68'),
          h.Y('60'),
          h.FontSize('11.5'),
          h.Fill('#ffffff'),
          h.Opacity('0.86'),
          h.Class('svg-mono'),
        ],
        [theme.label],
      ),
      h.text(
        [
          h.X('744'),
          h.Y('60'),
          h.TextAnchor('end'),
          h.FontSize('11.5'),
          h.Fill('#ffffff'),
          h.Opacity('0.72'),
          h.Class('svg-mono'),
        ],
        [`35MM · F/2.0 · ${frameCode}`],
      ),
      h.text(
        [
          h.X('56'),
          h.Y('448'),
          h.FontSize('11'),
          h.Fill('#ffffff'),
          h.Opacity('0.64'),
          h.Class('svg-mono'),
        ],
        ['SYNTHETIC STUDIO · READY'],
      ),
    ],
  )
}

export function resourceGraphSvg(
  model: Model,
  h: HtmlBuilder<Message>,
): Html {
  const graph = graphStateOf(model)
  const nodeById = new Map(graph.nodes.map(n => [n.id, n]))
  const nodeWidth = 176
  const nodeHeight = 76

  const renderEdge = (edge: (typeof graph.edges)[number]): Html => {
    const from = nodeById.get(edge.from)
    const to = nodeById.get(edge.to)
    if (!from || !to) {
      return h.empty
    }
    const x1 = from.x
    const y1 = from.y - nodeHeight / 2
    const x2 = to.x
    const y2 = to.y + nodeHeight / 2
    return h.line([
      h.X1(String(x1)),
      h.Y1(String(y1)),
      h.X2(String(x2)),
      h.Y2(String(y2)),
      h.Stroke(edge.active ? '#111214' : '#c6c8c3'),
      h.StrokeWidth(edge.active ? '1.8' : '1.2'),
      ...(edge.dashed ? [h.StrokeDasharray('5 4')] : []),
    ])
  }

  const renderNode = (node: GraphNodeProjection): Html => {
    const colors = paletteFor(node.state)
    const left = node.x - nodeWidth / 2
    const top = node.y - nodeHeight / 2
    return h.g(
      [
        h.Class('svg-node'),
        h.Role('button'),
        h.Tabindex(0),
        h.AriaLabel(`${node.label} (${colors.tagText})`),
        h.OnClick(Message.ClickedSelectGraphNode({ nodeId: node.id })),
      ],
      [
        h.rect([
          h.X(String(left)),
          h.Y(String(top)),
          h.Width(String(nodeWidth)),
          h.Height(String(nodeHeight)),
          h.Rx('4'),
          h.Fill(colors.fill),
          h.Stroke(node.selected ? '#111214' : colors.stroke),
          h.StrokeWidth(node.selected ? '2.5' : '1.4'),
        ]),
        h.rect([
          h.X(String(left + 10)),
          h.Y(String(top + 8)),
          h.Width(String(nodeWidth - 20)),
          h.Height('16'),
          h.Rx('2'),
          h.Fill(colors.badge),
        ]),
        h.text(
          [
            h.X(String(node.x)),
            h.Y(String(top + 19)),
            h.TextAnchor('middle'),
            h.FontSize('9.5'),
            h.Fill('#ffffff'),
            h.Class('svg-mono'),
          ],
          [colors.tagText],
        ),
        h.text(
          [
            h.X(String(node.x)),
            h.Y(String(top + 44)),
            h.TextAnchor('middle'),
            h.FontSize('13'),
            h.Fill('#111214'),
            h.Class('svg-label'),
          ],
          [node.label],
        ),
        h.text(
          [
            h.X(String(node.x)),
            h.Y(String(top + 62)),
            h.TextAnchor('middle'),
            h.FontSize('10'),
            h.Fill('#52555a'),
            h.Class('svg-sub'),
          ],
          [node.outputHint.slice(0, 28)],
        ),
      ],
    )
  }

  return h.div(
    [h.Class('diagram-block')],
    [
      h.div(
        [h.Class('diagram-header')],
        [
          h.h3([h.Class('section-heading-sm')], ['Resource & Capability Graph']),
          h.span(
            [
              h.Class(
                model.plan.source === 'native-alchemy-companion'
                  ? 'tag tag-live'
                  : 'tag tag-neutral',
              ),
            ],
            [graph.sourceLabel],
          ),
        ],
      ),
      h.svg(
        [
          h.ViewBox('0 0 680 338'),
          h.Class('diagram-svg'),
          h.Role('img'),
          h.AriaLabel(
            `Interactive resource graph: ${graph.sourceLabel}, ${graph.wiringLabel}`,
          ),
        ],
        [
          h.rect([
            h.X('0'),
            h.Y('0'),
            h.Width('680'),
            h.Height('338'),
            h.Rx('4'),
            h.Fill('#f4f4f2'),
            h.Stroke('#e2e3df'),
          ]),
          ...Array.map(graph.edges, renderEdge),
          ...Array.map(graph.nodes, renderNode),
        ],
      ),
      h.p(
        [h.Class('diagram-caption')],
        [
          `${graph.wiringLabel}. Select any node to inspect resolved outputs, drift, or negative-control bindings.`,
        ],
      ),
    ],
  )
}

export function festivalMapSvg(
  model: Model,
  h: HtmlBuilder<Message>,
): Html {
  const map = festivalMapOf(model)
  if (model.surface === 'overview') {
    return h.figure([h.Class('grounds-map'),h.AriaLabel('Festival grounds map')], [
      h.div([h.Class('grounds-canvas')], [
        h.img([h.Src('./grounds.svg'),h.Alt('')]),
        ...map.stations.map(station => h.keyed('a')(station.id, [
          h.Class('grounds-pin'),h.Href(eventUrl(model,'booth',station.id)),
          h.Style({left: station.x / 680 * 100 + '%', top: station.y / 250 * 100 + '%'}),
          h.AriaLabel('Open ' + station.name + ' on the map'), h.Title(station.name),
        ], [
          h.b([], [station.id]), h.span([], [station.name]),
        ])),
        h.a([h.Class('grounds-stage'),h.Href(eventUrl(model,'stage')),h.AriaLabel('Open stage on the map')], ['Stage']),
      ]),
      h.figcaption([], [
        h.span([], ['Select a booth or the stage.']),
        h.span([], [map.activeStationCount + ' stations configured · ' + map.stageApprovedCount + ' approved for stage']),
      ]),
    ])
  }

  return h.div(
    [h.Class('diagram-block')],
    [
      h.div(
        [h.Class('diagram-header')],
        [
          h.h3([h.Class('section-heading-sm')], ['5-Station Festival Grounds Map']),
          h.span(
            [h.Class('tag tag-neutral')],
            [
              `${map.activeStationCount} active · ${map.stageApprovedCount} on stage · ${map.spoolActiveLabel}`,
            ],
          ),
        ],
      ),
      h.svg(
        [
          h.ViewBox('0 0 680 250'),
          h.Class('diagram-svg'),
          h.Role('img'),
          h.AriaLabel('Interactive five-station Lakeside festival map'),
        ],
        [
          h.rect([
            h.X('0'),
            h.Y('0'),
            h.Width('680'),
            h.Height('250'),
            h.Rx('4'),
            h.Fill('#f4f4f2'),
            h.Stroke('#e2e3df'),
          ]),
          // Cool slate lakefront contour
          h.path([
            h.D('M 12 220 Q 190 192 340 212 T 668 202 L 668 244 L 12 244 Z'),
            h.Fill('#dfe9f2'),
          ]),
          // Connectors from stations to Stage & Operations hub
          ...Array.map(map.stations, station =>
            h.line([
              h.X1(String(station.x)),
              h.Y1(String(station.y)),
              h.X2('565'),
              h.Y2('125'),
              h.Stroke(
                station.selected
                  ? '#ff4d00'
                  : station.enabled && station.registered
                    ? '#111214'
                    : '#b7babf',
              ),
              h.StrokeWidth(station.selected ? '2.2' : '1.2'),
              h.StrokeDasharray(station.registered ? 'none' : '5 4'),
            ]),
          ),
          // Stage & Operations Hub
          h.g(
            [
              h.Class('svg-node'),
              h.Role('button'),
              h.Tabindex(0),
              h.AriaLabel('Stage Display and Operations Hub'),
              h.OnClick(
                Message.SelectedWorkspaceMode({
                  mode: WorkspaceMode.OperatorEvents(),
                }),
              ),
            ],
            [
              h.rect([
                h.X('492'),
                h.Y('76'),
                h.Width('156'),
                h.Height('98'),
                h.Rx('4'),
                h.Fill('#111214'),
                h.Stroke('#111214'),
                h.StrokeWidth('1.5'),
              ]),
              h.text(
                [
                  h.X('570'),
                  h.Y('104'),
                  h.TextAnchor('middle'),
                  h.FontSize('11.5'),
                  h.Fill('#ffffff'),
                  h.Class('svg-mono'),
                ],
                ['STAGE & OPS HUB'],
              ),
              h.text(
                [
                  h.X('570'),
                  h.Y('128'),
                  h.TextAnchor('middle'),
                  h.FontSize('11'),
                  h.Fill('#34d399'),
                  h.Class('svg-mono'),
                ],
                [`Stage approved: ${map.stageApprovedCount}`],
              ),
              h.text(
                [
                  h.X('570'),
                  h.Y('150'),
                  h.TextAnchor('middle'),
                  h.FontSize('10'),
                  h.Fill('#d1d5db'),
                  h.Class('svg-sub'),
                ],
                [map.spoolActiveLabel.slice(0, 24)],
              ),
            ],
          ),
          // Station nodes A..E
          ...Array.map(map.stations, station => {
            const fill = !station.enabled
              ? '#ecece9'
              : !station.registered
                ? '#fffbeb'
                : station.selected
                  ? '#ff4d00'
                  : '#ffffff'
            const stroke = station.selected
              ? '#111214'
              : station.enabled && station.registered
                ? '#0e9f6e'
                : '#b45309'
            const textFill = station.selected ? '#ffffff' : '#111214'
            const subFill = station.selected ? '#fff3ee' : '#52555a'
            return h.g(
              [
                h.Class('svg-node'),
                h.Role('button'),
                h.Tabindex(0),
                h.AriaLabel(
                  `Station ${station.id} ${station.name}: ${station.photoCount} captures`,
                ),
                h.OnClick(Message.SelectedStation({ station: station.id })),
              ],
              [
                h.circle([
                  h.Cx(String(station.x)),
                  h.Cy(String(station.y)),
                  h.R('30'),
                  h.Fill(fill),
                  h.Stroke(stroke),
                  h.StrokeWidth(station.selected ? '2.5' : '1.8'),
                ]),
                h.text(
                  [
                    h.X(String(station.x)),
                    h.Y(String(station.y - 3)),
                    h.TextAnchor('middle'),
                    h.FontSize('13.5'),
                    h.Fill(textFill),
                    h.Class('svg-label'),
                  ],
                  [`St ${station.id}`],
                ),
                h.text(
                  [
                    h.X(String(station.x)),
                    h.Y(String(station.y + 13)),
                    h.TextAnchor('middle'),
                    h.FontSize('9.5'),
                    h.Fill(subFill),
                    h.Class('svg-mono'),
                  ],
                  [
                    !station.registered
                      ? 'LOCKED'
                      : `${station.photoCount} pic${station.photoCount === 1 ? '' : 's'}`,
                  ],
                ),
                h.text(
                  [
                    h.X(String(station.x)),
                    h.Y(String(station.y + 44)),
                    h.TextAnchor('middle'),
                    h.FontSize('10'),
                    h.Fill('#111214'),
                    h.Class('svg-sub'),
                  ],
                  [station.name],
                ),
              ],
            )
          }),
        ],
      ),
      h.p(
        [h.Class('diagram-caption')],
        [
          'Click any station (A–E) to switch the active booth. Station E (Artist Lounge) requires operator registration in browser mode.',
        ],
      ),
    ],
  )
}
