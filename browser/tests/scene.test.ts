import { Option } from 'effect'
import {
  Command,
  Mount,
  click,
  expect,
  given,
  role,
  scene,
  text,
} from 'foldkit/scene'
import test from 'node:test'

import { AttachFixturePreview, AccessBrowserAlbum, CaptureDraftPhoto } from '../src/frame/command.ts'
import {
  Message,
  createInitialModel,
  parseInitialRoute,
  update,
  view,
} from '../src/frame/main.ts'
import { emptyAlbum } from '../src/frame/model.ts'

test('Foldkit scene: Guest Photo Booth is the clean default landing screen with countdown, review, retake, save, QR, and Operator navigation', () => {
  const initial = createInitialModel(parseInitialRoute('?mode=birthday'))

  scene(
    { update, view },
    given(initial),
    Mount.resolve(AttachFixturePreview, Message.CompletedAttachWebcamPreview()),
    // Default landing is an uncluttered photo booth — zero engineering admin chrome
    expect(text('FRAME')).toExist(),
    expect(text('Leni’s Birthday')).toExist(),
    expect(role('button', { name: 'Take photo' })).toExist(),
    expect(role('button', { name: 'Instant' })).toExist(),
    expect(role('button', { name: '3s' })).toExist(),
    expect(role('button', { name: 'Open operator workspace' })).toExist(),
    expect(text('Infrastructure Composer')).toBeAbsent(),
    expect(text('BROWSER ONLY · MEMORY')).toBeAbsent(),
    // Trigger 3s countdown and cancel cleanly
    click(role('button', { name: 'Take photo' })),
    expect(text('3')).toExist(),
    click(role('button', { name: 'Cancel' })),
    expect(role('button', { name: 'Take photo' })).toExist(),
    // Switch to Instant, capture draft, review, and Save
    click(role('button', { name: 'Instant' })),
    click(role('button', { name: 'Take photo' })),
    Command.resolve(
      CaptureDraftPhoto,
      Message.CompletedCaptureDraft({
        seq: 1,
        station: 'A',
        imageDataUrl: 'data:image/bmp;base64,Qk0=',
        digest: 'sha256:abcdef012345',
        maybeWebcamPngBase64: Option.none(),
      }),
    ),
    expect(role('button', { name: 'Retake' })).toExist(),
    expect(role('button', { name: 'Save' })).toExist(),
    Mount.expectEnded(AttachFixturePreview),
    // Commit original -> reveals Saved status, Printing is off, Get Photo (QR), and Download
    click(role('button', { name: 'Save' })),
    Command.resolve(
      AccessBrowserAlbum,
      Message.SucceededLoadAlbum({
        attempt: 1,
        album: {
          ...emptyAlbum('booth-epoch'),
          photos: [
            {
              id: 'leni-garden.A.0001',
              station: 'A',
              seq: 1,
              digest: 'sha256:abcdef012345',
              imageDataUrl: 'data:image/bmp;base64,Qk0=',
              maybeThumbDataUrl: Option.none(),
              maybePrintReceipt: Option.none(),
              ticket: 'ticket-1',
              claimUrl: '?mode=birthday&view=claim&ticket=ticket-1',
              qrDataUrl: 'data:image/svg+xml;utf8,<svg></svg>',
              expires: 9999999999999,
              revoked: false,
              approved: false,
              host: 'browser',
            },
          ],
          receipts: ['stored · leni-garden.A.0001 · abcdef01'],
        },
        statusMessage: 'stored · leni-garden.A.0001 · abcdef01',
      }),
    ),
    expect(text('Saved to your album · #1')).toExist(),
    expect(text('Printing is off')).toExist(),
    expect(role('button', { name: 'Get Photo (QR)' })).toExist(),
    expect(role('link', { name: 'Download' })).toExist(),
    // Deliberate Operator button opens Event & Operations with Back to Booth
    click(role('button', { name: 'Open operator workspace' })),
    expect(role('button', { name: '← Back to Booth' })).toExist(),
    expect(role('button', { name: 'Event & Operations' })).toExist(),
    expect(role('button', { name: 'Infrastructure & Research' })).toExist(),
  )
})

test('Foldkit scene: Infrastructure & Research renders interactive SVG Resource Graph, Virtual IPP, Wrong-Binding, Five-Axis table, and Cola Coca concept', () => {
  const initial = createInitialModel(
    parseInitialRoute('?mode=festival&view=composer'),
  )

  scene(
    { update, view },
    given(initial),
    expect(text('BROWSER ONLY · INDEXEDDB')).toExist(),
    expect(text('Resource & Capability Graph')).toExist(),
    expect(text('FRAME.Workspace')).toExist(),
    expect(text('FRAME.Catalog')).toExist(),
    expect(text('FRAME.FileSpool')).toExist(),
    // Select Virtual IPP in composer (previews plan, does NOT auto-apply)
    click(role('button', { name: 'Virtual IPP (RFC 8010)' })),
    expect(text('FRAME.VirtualIpp')).toExist(),
    expect(text('PLANNED CREATE')).toExist(),
    // Apply simulated plan -> becomes ACTIVE / NOOP
    click(role('button', { name: 'Apply Plan (Apply.apply)' })),
    expect(text('ACTIVE / NOOP')).toExist(),
    // Trigger missing spool binding negative control -> SVG updates to WRONG-BINDING 503
    click(role('button', { name: 'Test Missing Spool Binding (503)' })),
    expect(text('WRONG-BINDING 503')).toExist(),
    // Preview-only USB UDisks2 contract fixture shows explicit preview fence
    click(role('button', { name: 'Preview: USB UDisks2 Fixture' })),
    expect(text(/PREVIEW ONLY — USB \/ NAS Contract Fixture/)).toExist(),
    click(role('button', { name: 'Test mismatched identity refusal' })),
    expect(text(/wrong volume/)).toExist(),
    // Five-Axis Comparison & Global Cola Coca concept disclaimer live inside Infrastructure & Research
    expect(
      text('Paired Five-Axis Comparison: Manual Effect vs Native Alchemy'),
    ).toExist(),
    expect(text('structural-capability')).toExist(),
    expect(
      text('CONCEPT ONLY · NOT AN OPERATING GLOBAL SERVICE'),
    ).toExist(),
    expect(text('Music Tour')).toExist(),
    expect(text('Sports Fan Zone')).toExist(),
    expect(text('Retail Pop-Up')).toExist(),
  )
})

test('Foldkit scene: Operator Event & Operations renders 5-Station Festival Map, Moderation Desk, and QR Claim Verification', () => {
  const initial = createInitialModel(
    parseInitialRoute('?mode=festival&view=operator'),
  )

  scene(
    { update, view },
    given(initial),
    expect(text('5-Station Festival Grounds Map')).toExist(),
    expect(text('St A')).toExist(),
    expect(text('St E')).toExist(),
    expect(text('Artist Lounge')).toExist(),
    expect(text('Stage Moderation Desk')).toExist(),
    expect(text('QR Claim Verification')).toExist(),
    // Return to Booth switches seamlessly back to Guest Photo Booth
    click(role('button', { name: '← Back to Booth' })),
    Mount.resolve(AttachFixturePreview, Message.CompletedAttachWebcamPreview()),
    expect(role('button', { name: 'Take photo' })).toExist(),
  )
})
