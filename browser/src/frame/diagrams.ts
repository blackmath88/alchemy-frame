// Native interactive SVG diagrams built with Foldkit's HtmlBuilder<Message>.
// Every visual state is derived purely from graphStateOf(model) and festivalMapOf(model).
import { Array } from 'effect'
import type { Html, HtmlBuilder } from 'foldkit/html'

import { Message } from './message.ts'
import type { Model } from './model.ts'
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
      fill: '#edf5ef',
      stroke: '#2b6a4b',
      badge: '#2b6a4b',
      tagText: 'ACTIVE / NOOP',
    }
  }
  if (state === 'planned-create') {
    return {
      fill: '#fcf4e3',
      stroke: '#9b6b1c',
      badge: '#9b6b1c',
      tagText: 'PLANNED CREATE',
    }
  }
  if (state === 'planned-update') {
    return {
      fill: '#fdf0df',
      stroke: '#b45d1a',
      badge: '#b45d1a',
      tagText: 'PLANNED UPDATE',
    }
  }
  if (state === 'drifted') {
    return {
      fill: '#fceae8',
      stroke: '#b3261e',
      badge: '#b3261e',
      tagText: 'DRIFT DETECTED',
    }
  }
  if (state === 'missing-binding') {
    return {
      fill: '#fce5e5',
      stroke: '#a61b1b',
      badge: '#a61b1b',
      tagText: 'WRONG-BINDING 503',
    }
  }
  if (state === 'released') {
    return {
      fill: '#f1efe8',
      stroke: '#6c685e',
      badge: '#6c685e',
      tagText: 'RELEASED (RETAINED)',
    }
  }
  if (state === 'preview-only') {
    return {
      fill: '#eef0fa',
      stroke: '#4b558a',
      badge: '#4b558a',
      tagText: 'PREVIEW FIXTURE',
    }
  }
  return {
    fill: '#f4f2ea',
    stroke: '#b7b5a7',
    badge: '#7a786e',
    tagText: 'INACTIVE',
  }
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
      h.Stroke(edge.active ? '#202f29' : '#c0beb0'),
      h.StrokeWidth(edge.active ? '2.2' : '1.4'),
      ...(edge.dashed ? [h.StrokeDasharray('6 4')] : []),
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
          h.Rx('8'),
          h.Fill(colors.fill),
          h.Stroke(node.selected ? '#202f29' : colors.stroke),
          h.StrokeWidth(node.selected ? '3' : '1.8'),
        ]),
        h.rect([
          h.X(String(left + 10)),
          h.Y(String(top + 8)),
          h.Width(String(nodeWidth - 20)),
          h.Height('16'),
          h.Rx('4'),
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
            h.FontSize('13.5'),
            h.Fill('#202f29'),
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
            h.Fill('#4c5a50'),
          ],
          [node.outputHint.slice(0, 28)],
        ),
      ],
    )
  }

  return h.div(
    [h.Class('diagram-frame')],
    [
      h.div(
        [h.Class('diagram-header')],
        [
          h.strong([], ['Resource & Capability Graph']),
          h.span(
            [
              h.Class(
                model.plan.source === 'native-alchemy-companion'
                  ? 'pill pill-live'
                  : 'pill pill-sim',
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
            h.Rx('10'),
            h.Fill('#faf8f1'),
            h.Stroke('#d8d5c6'),
          ]),
          ...Array.map(graph.edges, renderEdge),
          ...Array.map(graph.nodes, renderNode),
        ],
      ),
      h.p(
        [h.Class('diagram-caption')],
        [
          `${graph.wiringLabel}. Click any node to inspect resolved outputs, drift, or negative-control bindings.`,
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

  return h.div(
    [h.Class('diagram-frame')],
    [
      h.div(
        [h.Class('diagram-header')],
        [
          h.strong([], ['5-Station Festival Grounds Map']),
          h.span(
            [h.Class('pill pill-neutral')],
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
            h.Rx('10'),
            h.Fill('#f4f2e6'),
            h.Stroke('#d8d5c6'),
          ]),
          // Grounds contour & lakefront accent
          h.path([
            h.D('M 20 218 Q 180 185 340 210 T 660 198 L 660 242 L 20 242 Z'),
            h.Fill('#dce8e5'),
          ]),
          // Connectors from stations to Stage & Operations hub
          ...Array.map(map.stations, station =>
            h.line([
              h.X1(String(station.x)),
              h.Y1(String(station.y)),
              h.X2('565'),
              h.Y2('125'),
              h.Stroke(
                station.enabled && station.registered ? '#76582a' : '#cbc8b9',
              ),
              h.StrokeWidth(station.selected ? '2.4' : '1.4'),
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
              h.OnClick(Message.SelectedSurface({ surface: { _tag: 'Stage' } })),
            ],
            [
              h.rect([
                h.X('492'),
                h.Y('76'),
                h.Width('156'),
                h.Height('98'),
                h.Rx('10'),
                h.Fill('#202f29'),
                h.Stroke('#76582a'),
                h.StrokeWidth('2'),
              ]),
              h.text(
                [
                  h.X('570'),
                  h.Y('104'),
                  h.TextAnchor('middle'),
                  h.FontSize('12'),
                  h.Fill('#f7f4e9'),
                  h.Class('svg-label'),
                ],
                ['STAGE & OPS HUB'],
              ),
              h.text(
                [
                  h.X('570'),
                  h.Y('128'),
                  h.TextAnchor('middle'),
                  h.FontSize('11'),
                  h.Fill('#d7e6dc'),
                ],
                [`Stage approved: ${map.stageApprovedCount}`],
              ),
              h.text(
                [
                  h.X('570'),
                  h.Y('150'),
                  h.TextAnchor('middle'),
                  h.FontSize('10'),
                  h.Fill('#e7d8b3'),
                ],
                [map.spoolActiveLabel.slice(0, 24)],
              ),
            ],
          ),
          // Station nodes A..E
          ...Array.map(map.stations, station => {
            const fill = !station.enabled
              ? '#eceae0'
              : !station.registered
                ? '#fdf2e0'
                : station.selected
                  ? '#202f29'
                  : '#ffffff'
            const stroke = station.selected
              ? '#76582a'
              : station.enabled && station.registered
                ? '#2b6a4b'
                : '#b5b2a4'
            const textFill = station.selected ? '#f7f4e9' : '#202f29'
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
                  h.StrokeWidth(station.selected ? '3.2' : '2'),
                ]),
                h.text(
                  [
                    h.X(String(station.x)),
                    h.Y(String(station.y - 3)),
                    h.TextAnchor('middle'),
                    h.FontSize('14'),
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
                    h.Fill(station.selected ? '#e7d8b3' : '#4c5a50'),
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
                    h.Fill('#202f29'),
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
          'Click any station circle (A–E) to switch active capture booth. Station E (Artist Lounge) requires operator registration in browser mode.',
        ],
      ),
    ],
  )
}
