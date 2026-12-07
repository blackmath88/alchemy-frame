export const networkModes = {
  local: {
    label: 'Venue only',
    summary:
      'Guest contributions, review, stage playback and the print desk can use local services while the internet is unavailable.',
  },
  internet: {
    label: 'With internet',
    summary:
      'An optional publisher can copy approved images to the festival website. Losing the uplink pauses external updates. A remote cache may keep a previously published copy.',
  },
  private: {
    label: 'Private administration',
    summary:
      'An authenticated operator can reach a named management service through a VPN or identity gateway. A lost uplink ends remote access. On-site operations continue.',
  },
}
export const links = [
  [
    'Guest Wi-Fi',
    'Contribution and claim gateway',
    'An event-scoped grant permits guest submissions or private retrieval. Guest clients have no route to device or network administration.',
  ],
  [
    'Booths and operations',
    'Shared FRAME companion',
    'Stations send originals to the catalog. The organiser reviews and withdraws photographs using a separate identity.',
  ],
  [
    'Shared companion',
    'Print or merchandise desk',
    'A permitted job reaches a scoped production queue. Printer administration stays on the operations side. Merchandise receipts in FRAME are synthetic.',
  ],
  [
    'AV production network',
    'Approved media gateway',
    'A display reader pulls approved photographs across the firewall. Control interfaces remain inside the dedicated AV network.',
  ],
  [
    'Stage playback computer',
    'Processor and stage displays',
    'The computer renders pixels. HDMI or SDI equipment would carry that signal to the processor and screens. Network video such as NDI is a proposed extension.',
  ],
  [
    'AV operator',
    'Switcher or playback controller',
    'Explicit production commands travel over the control network. The image reaches the screen over a separate media path.',
  ],
] as const
