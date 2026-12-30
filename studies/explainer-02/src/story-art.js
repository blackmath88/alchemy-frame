// One drawing per scene, redrawn for each state.
// Shares the exact 3/4 cabinet oblique (+d, -d/2) construction, upper-left light,
// booth family, people family and optical stroke weights of illustrations.js.

const put = (id, x, y, scale = 1, attrs = '') =>
  `<g ${attrs}><use href="#${id}" transform="translate(${x} ${y}) scale(${scale})"/></g>`;
const putFlip = (id, x, y, scale = 1, attrs = '') =>
  `<g ${attrs}><use href="#${id}" transform="translate(${x} ${y}) scale(${-scale} ${scale})"/></g>`;

const ground = '<path d="M8 212H392" stroke-width="1.6"/>';
const label = (x, y, text, anchor = 'middle') =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}">${text}</text>`;

const photo = (x, y, w, h) => `
  <path d="M${x} ${y}h${w}v${h}h-${w}z" fill="#ffffff" stroke-width="1.4"/>
  <path d="M${x + w * 0.22} ${y + h * 0.92}q${w * 0.05} -${h * 0.34} ${w * 0.28} -${h * 0.34}t${w * 0.28} ${h * 0.34}z" fill="currentColor" stroke="none"/>
  <circle cx="${x + w / 2}" cy="${y + h * 0.37}" r="${h * 0.14}" fill="#dce8ff" stroke-width="1.25"/>`;

const album = (x, y, w = 102, h = 74, content = '') => {
  const tabW = Math.round(w * 0.33);
  const slant = 8;
  return `
    <path d="M${x} ${y + 12}h${tabW}l${slant} -12h${tabW}l${slant} 12h${w - tabW * 2 - slant * 2}v${h - 12}h-${w}z" fill="#edf3fe" stroke-width="1.45"/>
    <path d="M${x} ${y + 22}h${w}v${h - 22}h-${w}z" fill="#ffffff" stroke-width="1.5"/>${content}`;
};

const flatScreen = (x, y, w, h, mode = 'empty') => {
  const corners = `<path d="M${x + 10} ${y + 20}v-10h10M${x + w - 20} ${y + 10}h10v10M${x + 10} ${y + h - 20}v10h10M${x + w - 20} ${y + h - 10}h10v-10" stroke-width="1.2" opacity=".6"/>`;
  let body = corners;
  if (mode === 'shown') {
    body = photo(x + w * 0.26, y + h * 0.1, w * 0.48, h * 0.8);
  } else if (mode === 'withdrawn') {
    body = `${corners}
      <path d="M${x + 22} ${y + h * 0.56}h${w - 44}" stroke-dasharray="4 4" stroke-width="1.25" opacity=".55"/>`;
  }
  return `<path d="M${x} ${y}h${w}v${h}h-${w}z" fill="#edf3fe" stroke-width="1.4"/>${body}`;
};

const screen = (x, y, w, h, mode = 'empty') => `
  <path d="M${x} ${y}l10 -5h${w}l-10 5z" fill="#edf3fe" stroke-width="1.35"/>
  <path d="M${x + w} ${y}l10 -5v${h}l-10 5z" fill="#c8dbff" stroke-width="1.35"/>
  ${flatScreen(x, y, w, h, mode)}`;

const strike = (x, y, r = 13) => `
  <path d="M${x - r} ${y - r}l${2 * r} ${2 * r}M${x + r} ${y - r}l-${2 * r} ${2 * r}" stroke="#ffffff" stroke-width="5.2"/>
  <path d="M${x - r} ${y - r}l${2 * r} ${2 * r}M${x + r} ${y - r}l-${2 * r} ${2 * r}" stroke="currentColor" stroke-width="2.4"/>`;

const faded = 'opacity=".26"';

const SCENES = [
  // Story 0: Take a birthday picture (steps: 0 waiting, 1 draft on screen)
  (step) => `${ground}
    ${put('large-booth-homemade', 30, 93.6, 1.6)}
    ${put('large-person-child-waiting', 174, 212, 1.6)}
    <path d="M134 62h96" stroke-dasharray="4 4" stroke-width="1.3"/>
    ${screen(234, 20, 138, 82, step === 1 ? 'shown' : 'empty')}
    <path d="M303 102v10M282 112h42" stroke-width="1.45"/>
    ${step === 1 ? label(303, 128, 'draft on screen') : label(303, 66, 'waiting')}
    ${album(252, 142, 102, 70)}${label(303, 194, 'album: empty')}`,

  // Story 1: Give someone a print (steps: 0 no spool, 1 0 jobs, 2 1 digital job)
  (step) => `${ground}
    <g ${step ? '' : 'stroke-dasharray="5 5" opacity=".48"'}>${album(22, 138, 100, 74, step === 2 ? photo(57, 165, 30, 40) : '')}</g>
    ${label(72, 124, step === 0 ? 'no spool' : step === 1 ? '0 jobs' : '1 digital job')}
    <path d="M132 178h44" stroke-dasharray="4 4" stroke-width="1.35"/>${strike(154, 178, 8)}
    <!-- 3/4 oblique table (+12,-6) -->
    <path d="M186 172l12 -6h110l-12 6z" fill="#edf3fe" stroke-width="1.35"/>
    <path d="M296 172l12 -6v8l-12 6z" fill="#c8dbff" stroke-width="1.35"/>
    <path d="M186 172h110v8h-110z" fill="#ffffff" stroke-width="1.45"/>
    <path d="M196 180v32M286 180v32M302 177v29" stroke-width="1.45"/>
    <!-- 3/4 oblique home printer (+12,-6) with rear paper tray seated at top y=128 -->
    <path d="M222 128v-20h46v20" fill="#ffffff" stroke-width="1.35"/>
    <path d="M204 134l12 -6h74l-12 6z" fill="#edf3fe" stroke-width="1.35"/>
    <path d="M278 134l12 -6v38l-12 6z" fill="#c8dbff" stroke-width="1.35"/>
    <path d="M204 134h74v38h-74z" fill="#dce8ff" stroke-width="1.5"/>
    <path d="M218 152h46v4.5h-46z" fill="currentColor" stroke="none"/>
    <path d="M222 162h38" stroke-width="1.2" opacity=".5"/>
    ${label(241, 94, 'no paper')}
    ${put('large-person-adult', 352, 212, 1.6)}`,

  // Story 2: Open the festival booths (steps: 0 A only, 1 A-E open; E is the artist booth)
  (step) => `${ground}
    ${album(149, 10, 102, 68)}${label(200, 60, 'one album')}
    <path d="M200 78v20" stroke-width="1.45"/>
    ${'ABCDE'.split('').map((letter, i) => {
      const open = step === 1 || i === 0;
      const isArtist = i === 4;
      const x = 14 + i * 74;
      const cx = x + 21;
      const dropY = isArtist ? 110 : 126;
      const boothId = isArtist ? 'booth-artist' : 'booth-unit';
      const boothY = isArtist ? 142.5 : 146.9;
      return `${open ? `<path d="M${cx} ${dropY}V98H200" stroke-width="1.4"/>` : ''}${put(boothId, x, boothY, 0.88, open ? '' : faded)}${label(cx, 228, open ? letter : letter + ' refused')}`;
    }).join('')}`,

  // Story 3: Collect a private picture (steps: 0 album closed, 1 one original out)
  (step) => `${ground}
    <!-- 3/4 oblique archival album cabinet (exact 2:-1 depth +24,-12) -->
    <path d="M32 92l24 -12h140l-24 12z" fill="#edf3fe" stroke-width="1.45"/>
    <path d="M172 92l24 -12v120l-24 12z" fill="#c8dbff" stroke-width="1.45"/>
    <path d="M32 92h140v120h-140z" fill="#ffffff" stroke-width="1.55"/>
    ${[0, 1, 2].map((i) => `<path d="M46 ${108 + i * 33}h112v23h-112z" fill="#edf3fe" stroke-width="1.3"/><path d="M94 ${119.5 + i * 33}h16" stroke-width="1.5"/>`).join('')}
    ${label(102, 66, 'album: closed')}
    ${step
      ? `<path d="M196 156h22" stroke-width="1.5"/>${photo(222, 124, 44, 58)}`
      : '<path d="M196 156h86" stroke-dasharray="4 4" stroke-width="1.35" opacity=".5"/>'}
    ${putFlip('large-person-ticket', 338, 212, 1.6)}`,

  // Story 4: Decide what appears on stage (steps: 0 saved/private, 1 preview ready, 2 on stage, 3 taken down)
  (step) => `${ground}
    ${album(12, 148, 82, 64, photo(39, 173, 26, 34))}${label(53, 134, 'album')}
    <g ${step >= 1 ? '' : 'stroke-dasharray="4 4" opacity=".42"'}>
      <path d="M108 160h44v52h-44z" fill="#ffffff" stroke-width="1.4"/>
      ${step >= 1 ? photo(116, 168, 28, 36) : ''}
    </g>${label(130, 146, 'preview')}
    ${put('sym-person-operator', 178, 212, 1.08)}
    <!-- 3/4 oblique stage & flush LED screen (+12,-6) -->
    <path d="M222 36l12 -6h150l-12 6z" fill="#edf3fe" stroke-width="1.4"/>
    <path d="M372 36l12 -6v98l-12 6z" fill="#c8dbff" stroke-width="1.4"/>
    <path d="M222 36h150v98h-150z" fill="#ffffff" stroke-width="1.5"/>
    <path d="M222 36h150v9h-150z" fill="#dce8ff" stroke-width="1.35"/>
    <circle cx="248" cy="40.5" r="2" fill="currentColor" stroke="none"/>
    <circle cx="297" cy="40.5" r="${step === 2 ? '3' : '2'}" fill="currentColor" stroke="none"/>
    <circle cx="346" cy="40.5" r="2" fill="currentColor" stroke="none"/>
    <path d="M228 134v78M366 134v78M378 131v75" stroke-width="1.45"/>
    ${flatScreen(234, 52, 126, 74, step === 2 ? 'shown' : step === 3 ? 'withdrawn' : 'empty')}
    ${step === 3 ? label(297, 84, 'off stage') : ''}
    <!-- Audience seen from behind inside open stage bay -->
    ${put('sym-person-back', 248, 212, 1.0)}
    ${put('sym-person-child-back', 280, 212, 1.0)}
    ${put('sym-person-back', 312, 212, 1.0)}
    ${put('sym-person-back', 344, 212, 1.0)}`,

  // Story 5: End the festival (4 independent decision switches)
  (state) => `${ground}
    <!-- Top-left: pickup ticket -->
    <path d="M24 42h124v56h-124z" fill="#ffffff" stroke-width="1.5"/>
    <path d="M58 42v56" stroke-dasharray="3 4" stroke-width="1.25"/>
    <path d="M72 60h60M72 72h60M72 84h36" stroke-width="1.4"/>
    ${state.cancel ? strike(86, 70, 22) : ''}
    ${label(86, 28, state.cancel ? 'ticket cancelled' : 'ticket')}
    <!-- Bottom-left: five booths A-E (E is artist booth) -->
    ${[0, 1, 2, 3, 4].map((i) => put(i === 4 ? 'small-booth-artist' : 'small-booth-unit', 12 + i * 34, i === 4 ? 172.5 : 175, 0.5, state.stop && i ? faded : '')).join('')}
    ${label(94, 150, state.stop ? 'only A is let in' : 'A to E are let in')}
    <!-- Top-right: original photos stack -->
    <g ${state.erase ? 'stroke-dasharray="4 4" opacity=".28"' : ''}>
      ${[0, 1, 2].map((i) => photo(272 - i * 24, 42 + i * 8, 46, 58)).join('')}
    </g>
    ${label(268, 28, state.erase ? 'files deleted' : 'originals')}
    <!-- Bottom-right: 3/4 oblique resources box (+10,-5) -->
    <g ${state.release ? 'stroke-dasharray="4 4" opacity=".28"' : ''}>
      <path d="M214 168l10 -5h88l-10 5z" fill="#edf3fe" stroke-width="1.35"/>
      <path d="M302 168l10 -5v44l-10 5z" fill="#c8dbff" stroke-width="1.35"/>
      <path d="M214 168h88v44h-88z" fill="#dce8ff" stroke-width="1.45"/>
      <path d="M228 184h60M228 196h38" stroke-width="1.4"/>
    </g>
    ${label(258, 150, state.release ? 'resources removed' : 'resources')}
    <!-- Far-right: guest with ticket facing left toward the festival -->
    ${putFlip('sym-person-ticket', 368, 212, 1.25)}`,
];

export function storyArt(id, state, enterpriseScene) {
  if (id === 6) {
    return `<svg class="story-art" viewBox="6 0 408 170" data-team="${state}" aria-hidden="true"><g>${enterpriseScene}</g></svg>`;
  }
  return `<svg class="story-art" viewBox="0 6 400 228" aria-hidden="true"><g>${SCENES[id](state)}</g></svg>`;
}
