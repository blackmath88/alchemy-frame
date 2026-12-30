// One drawing per scene, redrawn for each state. Same booth, people and line weights as the three worlds.
const put = (id, x, y, scale = 1, attrs = '') => `<g ${attrs}><use href="#${id}" transform="translate(${x} ${y}) scale(${scale})"/></g>`;
const ground = '<path d="M8 212H392"/>';
const label = (x, y, text, anchor = 'middle') => `<text x="${x}" y="${y}" text-anchor="${anchor}">${text}</text>`;

const photo = (x, y, w, h) => `
  <path d="M${x} ${y}h${w}v${h}h-${w}z" fill="#fff"/>
  <path d="M${x + w * 0.22} ${y + h * 0.92}q${w * 0.05} -${h * 0.36} ${w * 0.28} -${h * 0.36}t${w * 0.28} ${h * 0.36}z" fill="#164bad"/>
  <circle cx="${x + w / 2}" cy="${y + h * 0.36}" r="${h * 0.15}" fill="#dce8ff"/>`;

const album = (x, y, content = '') => `
  <path d="M${x} ${y + 12}h34l9 -12h34l7 12h18v62h-102z" fill="#e6eefc"/>
  <path d="M${x} ${y + 24}h102v50h-102z" fill="#fff"/>${content}`;

const screen = (x, y, w, h, shown) => `
  <path d="M${x} ${y}h${w}v${h}h-${w}z" fill="#edf3fe"/>
  ${shown ? photo(x + w * 0.24, y + h * 0.09, w * 0.52, h * 0.82) : `<path d="M${x + 12} ${y + 22}v-10h10M${x + w - 22} ${y + 12}h10v10M${x + 12} ${y + h - 22}v10h10M${x + w - 22} ${y + h - 12}h10v-10" opacity=".55"/>`}`;

const strike = (x, y, r = 13) => `<path d="M${x - r} ${y - r}l${2 * r} ${2 * r}M${x + r} ${y - r}l-${2 * r} ${2 * r}" stroke="#12161c" stroke-width="2.6"/>`;
const faded = 'opacity=".28"';

const SCENES = [
  (step) => `${ground}
    ${put('booth-homemade', 34, 72, 1.75)}
    ${put('large-person-child', 180, 212, 2.7)}
    ${screen(228, 16, 150, 92, step === 1)}
    <path d="M303 108v10M280 118h46"/>
    ${album(252, 138)}${label(303, 192, 'album: empty')}
    <path d="M228 62h-62" stroke-dasharray="4 4"/>`,

  (step) => `${ground}
    <g ${step ? '' : 'stroke-dasharray="5 5" opacity=".5"'}>${album(28, 118, step === 2 ? photo(62, 148, 30, 38) : '')}</g>
    ${label(79, 104, step === 0 ? 'no spool' : step === 1 ? '0 jobs' : '1 digital job')}
    <path d="M142 172h42" stroke-dasharray="4 4"/>${strike(163, 172, 8)}
    <path d="M196 170h118v9h-118zM208 179v33M302 179v33" fill="#fff"/>
    <path d="M222 126v-26h66v26" fill="#fff"/><path d="M208 126h94v44h-94z" fill="#dce8ff"/>
    <path d="M222 148h66v5h-66z" fill="#164bad"/><path d="M226 158h58" opacity=".5"/>
    ${label(255, 88, 'no paper')}
    ${put('large-person-adult', 352, 212, 2.75)}`,

  (step) => `${ground}${album(149, 18)}${label(200, 74, 'one album')}
    ${'ABCDE'.split('').map((letter, i) => {
      const open = step === 1 || i === 0, x = 14 + i * 76;
      return `${open ? `<path d="M${x + 28} 118V106H200V94"/>` : ''}${put('booth-unit', x, 137, 1, open ? '' : faded)}${label(x + 24, 228, open ? letter : letter + ' refused')}`;
    }).join('')}`,

  (step) => `${ground}
    <path d="M40 92h150v120h-150z" fill="#e6eefc"/><path d="M40 92l20 -16h150l-20 16M190 92l20 -16v120l-20 16" fill="#dce8ff"/>
    ${[0, 1, 2].map((i) => `<path d="M56 ${112 + i * 32}h118v22h-118z" fill="#fff"/><path d="M108 ${123 + i * 32}h14"/>`).join('')}
    ${label(115, 62, 'album: closed')}
    ${step ? `<path d="M176 156h66" />${photo(246, 116, 46, 60)}` : '<path d="M176 156h92" stroke-dasharray="4 4" opacity=".5"/>'}
    ${put('large-person-ticket', 324, 212, 3)}`,

  (step) => `${ground}
    ${album(16, 138, photo(50, 166, 30, 40))}${label(67, 124, 'album')}
    <g ${step ? '' : 'stroke-dasharray="4 4" opacity=".45"'}><path d="M138 150h52v62h-52z" fill="#fff"/>${step ? photo(148, 160, 32, 40) : ''}</g>${label(164, 138, 'preview')}
    <path d="M214 42h164l10 -14h-184zM224 142v70M368 142v70" fill="#e6eefc"/>
    ${screen(220, 42, 152, 100, step === 2)}
    ${put('sym-person-adult', 250, 212, 1.5)}${put('sym-person-adult', 282, 212, 1.4)}${put('sym-person-child', 312, 212, 1.6)}${put('sym-person-adult', 342, 212, 1.5)}`,

  (state) => `${ground}
    ${[0, 1, 2, 3, 4].map((i) => put('booth-unit', 12 + i * 34, 171, 0.55, state.stop && i ? faded : '')).join('')}
    ${label(98, 148, state.stop ? 'only A takes photos' : 'A to E take photos')}
    <path d="M36 44h104v58h-104z" fill="#fff"/><path d="M66 44v58" stroke-dasharray="3 4"/><path d="M78 62h48M78 74h48M78 86h30"/>
    ${state.cancel ? strike(88, 73, 24) : ''}${label(88, 30, state.cancel ? 'ticket cancelled' : 'ticket')}
    <g ${state.erase ? 'stroke-dasharray="4 4" opacity=".3"' : ''}>${[0, 1, 2].map((i) => photo(286 - i * 26, 46 + i * 9, 50, 62)).join('')}</g>${label(282, 30, state.erase ? 'files deleted' : 'originals')}
    <g ${state.release ? 'stroke-dasharray="4 4" opacity=".3"' : ''}><path d="M236 164h92v48h-92z" fill="#dce8ff"/><path d="M250 180h64M250 194h40"/></g>${label(282, 154, state.release ? 'resources removed' : 'resources')}
    ${put('large-person-ticket', 362, 212, 2)}`,
];

export function storyArt(id, state, enterpriseScene) {
  if (id === 6) {
    return `<svg class="story-art" viewBox="6 0 408 170" data-team="${state}" aria-hidden="true"><g>${enterpriseScene}</g></svg>`;
  }
  return `<svg class="story-art" viewBox="0 6 400 228" aria-hidden="true"><g>${SCENES[id](state)}</g></svg>`;
}
