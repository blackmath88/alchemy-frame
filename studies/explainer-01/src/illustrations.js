// Cohesive architectural SVG family: the exact same recognisable photo booth
// drawn at three levels of scale (Birthday, Festival, Enterprise), plus
// consistent capability symbols and world-specific concrete equipment drawings.

export function svgDefsMarkup() {
  return `<svg width="0" height="0" style="position:absolute;overflow:hidden" aria-hidden="true"><defs>
    <!-- Recognisable isometric photo booth unit reused across Festival & Enterprise -->
    <g id="booth-unit">
      <path fill="#dce7ff" d="M0 0L14 -8H58L44 0Z"/>
      <path fill="#ffffff" d="M0 0H44V68H0Z"/>
      <path fill="#b8d0ff" d="M44 0L58 -8V60L44 68Z"/>
      <!-- Header sign -->
      <path fill="#eef4ff" d="M5 5H39V13H5Z"/>
      <path d="M11 9H33"/>
      <!-- Booth opening & curtain -->
      <path fill="#164bad" d="M5 17H39V63H5Z"/>
      <path fill="#ffffff" d="M8 19H36V61H8Z"/>
      <path fill="#c8dbff" d="M23 19V61H36V19Z"/>
      <path d="M27 19V61M31 19V61"/>
      <!-- Camera lens + viewfinder frame inside booth -->
      <circle cx="15" cy="31" r="4.2" fill="#eef4ff"/>
      <circle cx="15" cy="31" r="1.6" fill="#164bad"/>
      <path d="M10 41H20M11 46H19M9 54H23"/>
    </g>
    <!-- Artist booth variant with star marker -->
    <g id="booth-artist">
      <use href="#booth-unit"/>
      <circle cx="22" cy="-14" r="6" fill="#ffffff"/>
      <path d="M22 -17.5V-10.5M18.5 -14H25.5" stroke-width="1.5"/>
    </g>
    <!-- Silhouette person -->
    <g id="person-unit">
      <circle fill="#ffffff" cy="-19" r="3.2"/>
      <path d="M-5 -6V-11Q-5 -15 0 -15T5 -11V-6M-2 0V-9M2 0V-9"/>
    </g>
    <!-- Venue building block -->
    <g id="venue-block">
      <path fill="#ffffff" d="M0 0H34V58H0Z"/>
      <path fill="#dce7ff" d="M34 0L46 -7V51L34 58ZM0 0L12 -7H46L34 0Z"/>
      <path d="M6 9H27M6 16H27M6 23H27M6 30H27"/>
    </g>
  </defs></svg>`;
}

const useEl = (id, x, y, scale = 1) =>
  `<use href="#${id}" transform="translate(${x} ${y}) scale(${scale})"/>`;

// Three refined scenes: viewBox 0 0 320 124
export const WORLD_SCENES = {
  birthday: `
    <!-- Ground & table -->
    <path d="M14 110H306M28 96H290M58 96V110M256 96V110"/>
    <!-- House outline & festive bunting -->
    <path d="M24 96V56L62 32L100 56" stroke-dasharray="3 3" opacity="0.55"/>
    <path d="M36 28Q160 66 286 16"/>
    <path d="M74 39L82 52L91 42M116 47L123 59L132 49M194 40L204 50L210 36M236 28L247 36L252 22" fill="#c4d8ff"/>
    <!-- Balloons -->
    <path d="M44 95Q64 74 42 40M46 94Q38 74 58 53"/>
    <ellipse cx="40" cy="30" rx="11" ry="15" fill="#d2e2ff"/>
    <ellipse cx="60" cy="40" rx="10" ry="13" fill="#ffffff"/>
    <!-- Laptop running the recognisable photo booth viewfinder -->
    <rect x="92" y="28" width="110" height="66" rx="3" fill="#ffffff"/>
    <path fill="#e7effe" d="M98 35H196V88H98Z"/>
    <!-- Webcam lens dot -->
    <circle cx="147" cy="31.5" r="1.6" fill="#164bad"/>
    <!-- Viewfinder corner brackets (same booth motif) -->
    <path d="M106 47V40H113M181 40H188V47M106 75V82H113M181 82H188V75"/>
    <!-- Portrait inside booth -->
    <circle cx="147" cy="56" r="9.5" fill="#ffffff"/>
    <path d="M126 84Q130 67 147 68T168 84Z" fill="#164bad"/>
    <!-- Laptop keyboard base -->
    <path fill="#c4d8ff" d="M92 94H202L216 105H78Z"/>
    <path d="M98 98H196M128 101H166"/>
    <!-- Small home printer ejecting one print -->
    <path d="M226 70V48H264V70" fill="#ffffff"/>
    <path d="M232 55H258M232 61H250"/>
    <rect x="218" y="68" width="54" height="24" fill="#d4e3ff"/>
    <path d="M224 80H266"/>
    <path d="M233 81L226 100H256L263 81Z" fill="#ffffff"/>
    <circle cx="245" cy="89" r="3" fill="#dce7ff"/>
  `,
  festival: `
    <!-- Ground line -->
    <path d="M10 110H310M20 98H300"/>
    <!-- Festival canopy tent on left -->
    <path d="M18 42L68 12L118 42Z" fill="#ffffff"/>
    <path d="M26 42V88M108 42V72M68 12V3L82 7L68 11M48 42L68 12L88 42"/>
    <!-- Stage & LED wall on right -->
    <path d="M174 84V20H296V84M168 20L178 10H290L302 20Z" fill="#ffffff"/>
    <path d="M182 26H288V76H182Z" fill="#e2ecff"/>
    <path d="M184 32H286"/>
    <!-- Same portrait motif on stage screen -->
    <circle cx="235" cy="48" r="8" fill="#ffffff"/>
    <path d="M218 70Q235 42 252 70Z" fill="#164bad"/>
    <path d="M190 40L210 62M280 40L260 62" opacity="0.6"/>
    <!-- Four visitor booths (A-D) + one artist booth (E) -->
    ${[0, 1, 2, 3].map((i) => useEl('booth-unit', 16 + 31 * i, 66, 0.56)).join('')}
    ${useEl('booth-artist', 142, 58, 0.68)}
    <!-- Audience silhouettes -->
    ${[196, 212, 228, 246, 264, 280].map((x, i) => useEl('person-unit', x, 107 - (i % 2) * 5, 0.92 + (i % 2) * 0.2)).join('')}
  `,
  enterprise: `
    <!-- Ground & coordination arcs -->
    <path d="M10 110H310"/>
    <path d="M46 56Q160 -24 274 56" stroke-dasharray="4 4"/>
    <path d="M54 60L160 102L266 60" stroke-dasharray="4 4"/>
    <!-- Central campaign globe / coordination hub -->
    <circle cx="160" cy="48" r="38" fill="#eff4ff"/>
    <ellipse cx="160" cy="48" rx="18" ry="38"/>
    <path d="M122 48H198M128 28Q160 38 192 28M128 68Q160 58 192 68M160 10V86"/>
    <!-- Three distinct venues: Music (left), Sport (centre-back), Retail (right) -->
    ${useEl('venue-block', 14, 52, 0.9)}
    ${useEl('venue-block', 46, 28, 1.2)}
    ${useEl('venue-block', 226, 26, 1.24)}
    ${useEl('venue-block', 268, 56, 0.82)}
    <!-- The same recognisable photo booth deployed in all three venues -->
    ${[78, 142, 206].map((x) => useEl('booth-unit', x, 66, 0.56)).join('')}
    <!-- Dashed links from booths to central hub -->
    <path d="M102 52L122 48M198 48L218 52M160 48V64" stroke-dasharray="2 2"/>
  `,
};

export function worldSceneSvg(worldId) {
  return `<svg viewBox="0 0 320 124" aria-hidden="true" class="world-scene-svg">
    <g stroke="currentColor" stroke-width="1.6" fill="none" stroke-linejoin="round" stroke-linecap="round">
      ${WORLD_SCENES[worldId] || ''}
    </g>
  </svg>`;
}

// Consistent 24x24 capability symbols
export const CAPABILITY_ICONS = {
  camera: 'M2 7H7L9 4H15L17 7H22V20H2Z M17 13.5A5 5 0 1 1 7 13.5A5 5 0 1 1 17 13.5',
  identity: 'M2 5H22V19H2Z M11 10.5A2.5 2.5 0 1 1 6 10.5A2.5 2.5 0 1 1 11 10.5M5 16.5Q8.5 13 12 16.5M14.5 10H19M14.5 14H19',
  storage: 'M3 6C3 2.5 21 2.5 21 6S3 9.5 3 6V18C3 21.5 21 21.5 21 18V6M3 12C3 15.5 21 15.5 21 12',
  processing: 'M6 6H18V18H6ZM10 10H14V14H10ZM9 2V6M15 2V6M9 18V22M15 18V22M2 9H6M2 15H6M18 9H22M18 15H22',
  printing: 'M6 8V2H18V8M6 17H2V8H22V17H18M6 13H18V22H6ZM18 10H20',
  pickup: 'M5 2H19V22H5ZM10 19H14M8 6H11V9H8ZM14 7H16M9 12H14V15H16',
  display: 'M2 4H22V18H2ZM12 18V22M7 22H17M10 8L15 11L10 14Z',
  moderation: 'M12 2L21 6V12Q20 18 12 22Q4 18 3 12V6ZM7.5 11.5L11 15L16.5 8.5',
  coordination: 'M2 3H8V9H2ZM16 3H22V9H16ZM9 16H15V22H9ZM5 9V12H19V9M12 12V16',
};

// Concrete equipment drawings so Laptop webcam, 4 booths + 1 artist, and Venue fleet read as different things
const CONCRETE_ICONS = {
  laptop: 'M4 5H20V16H4ZM4 16L1.5 20H22.5L20 16M11 7H13',
  booths5: 'M2 21V6H8V21M10 21V6H16V21M18 21V3H23V21M4 10H6M12 10H14M20 7H21',
  fleet: 'M2 19V7H8V19M9 19V4H15V19M16 19V8H22V19M1 19H23M4 10H6M11 8H13M18 11H20',
  folder: 'M3 7H21V20H3ZM7 7V4H13L16 7',
  rack: 'M3 3H21V21H3ZM3 9H21M3 15H21M6 6H9M6 12H9M6 18H9',
  person: 'M12 8A3.5 3.5 0 1 1 12 7.99M5 20Q5 14 12 14T19 20',
  badge: 'M4 4H20V20H4ZM8 9H16M8 13H16M8 17H13',
  image: 'M4 4H20V20H4ZM4 16L10 10L15 15L17 13L20 16M15 8H17',
  queue: 'M4 4H20V20H4ZM8 4V20M16 4V20M4 9H8M4 15H8M16 9H20M16 15H20',
  screen: 'M3 5H21V17H3ZM6 21H18M12 17V21M8 9H16M8 13H13',
};

export function concreteIconKey(capId, worldId) {
  if (capId === 'camera') {
    return worldId === 'birthday' ? 'laptop' : worldId === 'festival' ? 'booths5' : 'fleet';
  }
  if (capId === 'storage') return worldId === 'birthday' ? 'folder' : 'rack';
  if (capId === 'identity') return worldId === 'birthday' ? 'person' : 'badge';
  if (capId === 'processing') return 'image';
  if (capId === 'coordination') return 'queue';
  if (capId === 'display') return 'screen';
  return 'badge';
}

export function iconSvg(pathData, cls = '') {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" class="${cls}"><path d="${pathData}"/></svg>`;
}

export function capabilityIconSvg(capId) {
  return iconSvg(CAPABILITY_ICONS[capId] || '', 'cap-icon');
}

export function concreteIconSvg(capId, worldId) {
  const key = concreteIconKey(capId, worldId);
  return iconSvg(CONCRETE_ICONS[key] || CONCRETE_ICONS.badge, 'concrete-icon');
}
