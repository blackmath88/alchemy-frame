// Architectural SVG family for FRAME Explainer 01.
// One recognisable photo booth silhouette (header sign, flash light, lens, pleated curtain, print slot)
// drawn in consistent 3/4 oblique perspective across Birthday, Festival and Enterprise,
// plus small shared symbols and 27 world-specific map equipment drawings.

function sharedSymbols() {
  return `<svg width="0" height="0" style="position:absolute;overflow:hidden" aria-hidden="true"><defs>
    <!-- Shared photo strip emerging from print slot -->
    <g id="sym-print-strip">
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.1" d="M0 0H8.5V14H0Z"/>
      <path fill="#d4e3fc" d="M1.6 1.8H6.9V5.4H1.6ZM1.6 6.8H6.9V10.4H1.6Z"/>
    </g>

    <!-- Shared balloon on string -->
    <g id="sym-balloon">
      <path d="M0 14Q4 26 -1 38" fill="none" stroke="currentColor" stroke-width="1.15"/>
      <ellipse cx="0" cy="0" rx="9.5" ry="12.5" fill="#e6eefc" stroke="currentColor" stroke-width="1.35"/>
      <path d="M-2 12.5L0 14.5L2 12.5" fill="none" stroke="currentColor" stroke-width="1.1"/>
      <path d="M-4 -6Q-5 -2 -3 1" fill="none" stroke="#ffffff" stroke-width="1.3"/>
    </g>

    <!-- Shared ticket held by festival guest -->
    <g id="sym-ticket">
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.1" d="M0 0H10V6H0Z"/>
      <path d="M2.5 3H7.5" stroke="currentColor" stroke-width="1"/>
    </g>

    <!-- Believable proportional standing person (adult, ~34 units tall, feet at y=0) -->
    <g id="sym-person-adult">
      <circle cx="0" cy="-30" r="3.6" fill="#ffffff" stroke="currentColor" stroke-width="1.35"/>
      <path fill="#edf3fe" stroke="currentColor" stroke-width="1.35" d="M-5.5 -14L-4.6 -22.5Q-4.2 -25.5 0 -25.5Q4.2 -25.5 4.6 -22.5L5.5 -14Z"/>
      <path fill="none" stroke="currentColor" stroke-width="1.35" d="M-4.6 -22L-7 -13M4.6 -22L7 -13M-2.4 -14L-3 0M2.4 -14L3 0"/>
    </g>

    <!-- Believable child figure (~24 units tall, feet at y=0) -->
    <g id="sym-person-child">
      <circle cx="0" cy="-21.5" r="3.1" fill="#ffffff" stroke="currentColor" stroke-width="1.35"/>
      <path fill="#d4e3fc" stroke="currentColor" stroke-width="1.35" d="M-4.4 -9.5L-3.6 -16Q-3.2 -18 0 -18Q3.2 -18 3.6 -16L4.4 -9.5Z"/>
      <path fill="none" stroke="currentColor" stroke-width="1.35" d="M-3.6 -15.5L-5.8 -10M3.6 -15.5L6.2 -12M-1.8 -9.5L-2.2 0M1.8 -9.5L2.2 0"/>
    </g>

    <!-- Believable person holding a pickup ticket (feet at y=0) -->
    <g id="sym-person-ticket">
      <circle cx="0" cy="-29" r="3.4" fill="#ffffff" stroke="currentColor" stroke-width="1.35"/>
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.35" d="M-5 -13.5L-4.2 -21.5Q-3.8 -24.5 0 -24.5Q3.8 -24.5 4.2 -21.5L5 -13.5Z"/>
      <path fill="none" stroke="currentColor" stroke-width="1.35" d="M-4.2 -21L-6.5 -12.5M4.2 -21L8.5 -17.5M-2.2 -13.5L-2.6 0M2.2 -13.5L2.6 0"/>
      <rect x="8.2" y="-21" width="6.5" height="4.8" fill="#e6eefc" stroke="currentColor" stroke-width="1.1"/>
      <path d="M9.8 -18.6H13.2" stroke="currentColor" stroke-width="0.9"/>
    </g>

    <!-- ICONIC PHOTO BOOTH UNIT (origin at front-top-left of cabinet body: 0,0; front 48x74, oblique side +14,-7) -->
    <!-- Silhouette elements: stepped header sign, flash light bar, circular lens, pleated curtain doorway, lower-left print slot with strip -->
    <g id="booth-unit">
      <!-- Cabinet oblique top & right side -->
      <path fill="#e6eefc" stroke="currentColor" stroke-width="1.5" d="M0 0L14 -7H62L48 0Z"/>
      <path fill="#c8dbff" stroke="currentColor" stroke-width="1.5" d="M48 0L62 -7V67L48 74Z"/>
      <!-- Cabinet front face -->
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.6" d="M0 0H48V74H0Z"/>

      <!-- Stepped Header Sign (iconic silhouette crown) -->
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.4" d="M3 -11L15 -17H57L45 -11Z"/>
      <path fill="#b8d0ff" stroke="currentColor" stroke-width="1.4" d="M45 -11L57 -17V-6L45 0Z"/>
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.55" d="M3 -11H45V0H3Z"/>
      <path fill="#164bad" d="M7 -7.5H27V-3.8H7Z"/>
      <!-- Small status/flash beacon on header right -->
      <circle cx="37.5" cy="-5.5" r="2.6" fill="#edf3fe" stroke="currentColor" stroke-width="1.2"/>

      <!-- Top flash / studio light bar above lens -->
      <rect x="5" y="6" width="16" height="5.5" rx="1.5" fill="#edf3fe" stroke="currentColor" stroke-width="1.25"/>
      <path d="M8.5 8.8H17.5" stroke="currentColor" stroke-width="1.15"/>

      <!-- Camera lens (prominent on left panel) -->
      <circle cx="13" cy="24" r="7" fill="#edf3fe" stroke="currentColor" stroke-width="1.45"/>
      <circle cx="13" cy="24" r="3.6" fill="#164bad"/>
      <circle cx="11.6" cy="22.6" r="1.1" fill="#ffffff"/>

      <!-- Shutter button / screen indicator below lens -->
      <rect x="7" y="36" width="12" height="8" fill="#e6eefc" stroke="currentColor" stroke-width="1.15"/>
      <circle cx="13" cy="40" r="1.6" fill="#164bad"/>

      <!-- Print slot + emerging photo strip (lower-left) -->
      <path fill="#164bad" d="M6.5 52H19.5V54.8H6.5Z"/>
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.2" d="M8.8 54.4H17.2V67H8.8Z"/>
      <path fill="#c8dbff" d="M10.4 56.2H15.6V59.6H10.4ZM10.4 61.1H15.6V64.5H10.4Z"/>

      <!-- Booth doorway & pleated curtain (right half of front face) -->
      <path fill="#e6eefc" stroke="currentColor" stroke-width="1.4" d="M24 6H44V74H24Z"/>
      <!-- Interior bench hint inside open sliver -->
      <path d="M24 54H31M27 54V74" stroke="currentColor" stroke-width="1.1"/>
      <!-- Curtain rod -->
      <path d="M24 10H44" stroke="currentColor" stroke-width="1.3"/>
      <!-- Pleated curtain draped to right -->
      <path fill="#c8dbff" stroke="currentColor" stroke-width="1.35" d="M31 10H44V72Q40 73.5 36.5 72Q33.5 73.5 30 71Q31.8 46 31 10Z"/>
      <path fill="none" stroke="currentColor" stroke-width="1.05" d="M35 10Q35.8 42 34.8 72M39.5 10Q40 42 39.5 72"/>
    </g>

    <!-- ARTIST BOOTH VARIANT (Festival station E: same booth silhouette, clearly elevated with studio light, canopy & star crest) -->
    <g id="booth-artist">
      <!-- Platform step -->
      <path fill="#edf3fe" stroke="currentColor" stroke-width="1.4" d="M-5 74L10 66H68L53 74Z"/>
      <path fill="#c8dbff" stroke="currentColor" stroke-width="1.4" d="M-5 74H53V79H-5Z"/>
      <path fill="#b5cefa" stroke="currentColor" stroke-width="1.4" d="M53 74L68 66V71L53 79Z"/>
      <!-- Core booth -->
      <use href="#booth-unit"/>
      <!-- Striped VIP awning over doorway -->
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.35" d="M22 4L47 4L52 12H26Z"/>
      <path fill="#c8dbff" d="M30 4H36L40 12H34ZM42 4H47L52 12H46Z"/>
      <path fill="none" stroke="currentColor" stroke-width="1.35" d="M22 4H47L52 12H26Z"/>
      <!-- Artist star crest mounted above header sign -->
      <path d="M24 -11V-18" stroke="currentColor" stroke-width="1.5"/>
      <circle cx="24" cy="-24" r="6.5" fill="#ffffff" stroke="currentColor" stroke-width="1.45"/>
      <path fill="#164bad" d="M24 -28.4L25.4 -25.4L28.6 -25L26.2 -22.8L26.9 -19.6L24 -21.2L21.1 -19.6L21.8 -22.8L19.4 -25L22.6 -25.4Z"/>
    </g>

    <!-- HOMEMADE BIRTHDAY BOOTH (same iconic silhouette: cardboard/wood frame, taped header sign, clip-on lamp, laptop inside lens window, bedsheet curtain, side home printer) -->
    <g id="booth-homemade">
      <!-- Homemade frame oblique top & right side -->
      <path fill="#f2f6ff" stroke="currentColor" stroke-width="1.5" d="M0 0L14 -7H66L52 0Z"/>
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.5" d="M52 0L66 -7V73L52 80Z"/>
      <!-- Front frame -->
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.6" d="M0 0H52V80H0Z"/>

      <!-- Handmade taped header sign (exact same stepped crown silhouette, closed 3/4 geometry) -->
      <path fill="#edf3fe" stroke="currentColor" stroke-width="1.4" d="M3 -12L15 -18H61L49 -12Z"/>
      <path fill="#c8dbff" stroke="currentColor" stroke-width="1.4" d="M49 -12L61 -18V-6L49 0Z"/>
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.55" d="M3 -12H49V0H3Z"/>
      <!-- Corner tape strips showing it is homemade -->
      <path stroke="currentColor" stroke-width="1.15" d="M1 -9L6 -14M46 -14L51 -9"/>
      <path fill="#164bad" d="M9 -8H31V-4.2H9Z"/>
      <circle cx="40.5" cy="-6" r="2.5" fill="#edf3fe" stroke="currentColor" stroke-width="1.2"/>

      <!-- Clip-on desk lamp on top-left (same light position) -->
      <path fill="none" stroke="currentColor" stroke-width="1.35" d="M12 -12Q10 -22 18 -22"/>
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.35" d="M16 -24L24 -20L21 -15L14 -19Z"/>
      <path d="M23 -16L27 -13M19 -14L21 -10" stroke="currentColor" stroke-width="1.05"/>

      <!-- Camera window with LAPTOP sitting on shelf as the camera -->
      <rect x="4.5" y="9" width="21" height="29" fill="#edf3fe" stroke="currentColor" stroke-width="1.35"/>
      <!-- Laptop screen & webcam dot inside the booth window -->
      <rect x="7" y="13" width="16" height="12.5" rx="1" fill="#ffffff" stroke="currentColor" stroke-width="1.25"/>
      <circle cx="15" cy="15.2" r="1.1" fill="#164bad"/>
      <circle cx="15" cy="19.8" r="2.6" fill="#c8dbff" stroke="currentColor" stroke-width="1"/>
      <path d="M10.5 25Q15 21.5 19.5 25" fill="#164bad"/>
      <!-- Laptop keyboard base resting on shelf -->
      <path fill="#c8dbff" stroke="currentColor" stroke-width="1.2" d="M6.5 25.5H23.5L25 29H5Z"/>
      <path d="M4.5 29H25.5" stroke="currentColor" stroke-width="1.4"/>

      <!-- Print slot / table shelf pass-through + photo strip (lower-left, matching silhouette) -->
      <path fill="#164bad" d="M7.5 49H21.5V52H7.5Z"/>
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.2" d="M10 51.6H19V66H10Z"/>
      <path fill="#c8dbff" d="M11.6 53.6H17.4V57.2H11.6ZM11.6 58.8H17.4V62.4H11.6Z"/>

      <!-- Homemade bedsheet curtain on wooden dowel rod (right half of front face) -->
      <path fill="#edf3fe" stroke="currentColor" stroke-width="1.35" d="M27.5 6H48.5V80H27.5Z"/>
      <path d="M26 10H50" stroke="currentColor" stroke-width="1.6"/>
      <path fill="#c8dbff" stroke="currentColor" stroke-width="1.35" d="M35 10H48.5V77Q44 79 40 77Q36.5 79 33.5 76Q35.5 46 35 10Z"/>
      <path fill="none" stroke="currentColor" stroke-width="1.05" d="M39 10Q39.8 44 38.8 77M43.8 10Q44.4 44 43.8 77"/>
    </g>
  </defs></svg>`;
}

// People appear about twice as large in the scenes, so their outlines are halved to keep one line weight.
export function svgDefsMarkup() {
  const markup = sharedSymbols();
  const large = ['adult', 'child', 'ticket'].map((name) =>
    markup
      .match(new RegExp(`<g id="sym-person-${name}">[\\s\\S]*?</g>`))[0]
      .replace('sym-person', 'large-person')
      .replace(/stroke-width="([\d.]+)"/g, (_, width) => `stroke-width="${width * 0.55}"`)
  );
  return markup.replace('</defs>', large.join('') + '</defs>');
}

const useEl = (id, x, y, scale = 1) =>
  `<use href="#${id}" transform="translate(${x} ${y}) scale(${scale})"/>`;

// Three wide scenes: viewBox 0 0 420 180
// Designed for entrance hero (full width) AND crisp legibility at 170 px wide in the world switcher.
export const WORLD_SCENES = {
  birthday: `
    <!-- Ground plane & living-room / garden edge -->
    <path d="M10 164H410" stroke-width="1.6"/>
    <!-- Living-room window with sill & garden shrub on left -->
    <rect x="22" y="42" width="54" height="58" fill="#f7faff" stroke-width="1.25"/>
    <path d="M49 42V100M22 71H76M18 100H80" stroke-width="1.2"/>
    <path d="M16 164Q24 134 44 138Q54 124 72 134Q82 142 84 164Z" fill="#edf3fe" stroke-width="1.3"/>
    <!-- Festive bunting across top -->
    <path d="M20 22Q200 54 400 18" stroke-width="1.3"/>
    <path fill="#c8dbff" stroke-width="1.2" d="M62 31L69 45L79 34M114 38L121 52L131 39M286 33L295 46L303 31M338 27L347 39L355 24"/>
    <!-- Floating balloons behind booth -->
    ${useEl('sym-balloon', 98, 52, 1.05)}
    ${useEl('sym-balloon', 120, 40, 0.88)}
    ${useEl('sym-balloon', 384, 52, 0.94)}
    <!-- Hero: homemade photo booth (laptop is its camera inside the window) -->
    ${useEl('booth-homemade', 142, 72, 1.15)}
    <!-- Child (Leni) stepping out of booth holding a fresh print -->
    ${useEl('sym-person-child', 236, 164, 1.55)}
    <rect x="245" y="136" width="8.5" height="12" fill="#ffffff" stroke-width="1.2"/>
    <!-- Side table with home printer -->
    <path fill="#ffffff" stroke-width="1.45" d="M266 124H336V132H266Z"/>
    <path d="M274 132V164M328 132V164" stroke-width="1.45"/>
    <!-- Home printer ejecting a print -->
    <path fill="#ffffff" stroke-width="1.4" d="M282 106V88H320V106"/>
    <path d="M288 94H314M288 99H308" stroke-width="1.15"/>
    <path fill="#d4e3fc" stroke-width="1.45" d="M274 106H328V124H274Z"/>
    <path fill="#164bad" d="M284 115H318V117.5H284Z"/>
    <path fill="#ffffff" stroke-width="1.25" d="M290 117L285 136H316L321 117Z"/>
    <circle cx="303" cy="125" r="3" fill="#c8dbff" stroke-width="1"/>
    <!-- Parent standing right beside the printer/booth (believable adult scale) -->
    <g transform="translate(360 164)">
      <circle cx="0" cy="-58" r="6.5" fill="#ffffff" stroke-width="1.5"/>
      <path fill="#edf3fe" stroke-width="1.5" d="M-10 -27L-8.5 -43Q-7.8 -49 0 -49Q7.8 -49 8.5 -43L10 -27Z"/>
      <!-- Left arm reaching toward the printer, right arm relaxed -->
      <path fill="none" stroke-width="1.5" d="M-8.5 -42L-24 -38M8.5 -42L12 -24M-4.5 -27L-5.5 0M4.5 -27L5.5 0"/>
    </g>
  `,
  festival: `
    <!-- Ground promenade -->
    <path d="M8 164H412" stroke-width="1.6"/>
    <!-- Background festival canopy tents (left & centre-left) -->
    <path fill="#ffffff" stroke-width="1.35" d="M14 68L58 38L102 68Z"/>
    <path d="M58 38V28L72 32.5L58 37M36 68L58 38L80 68M20 68V100M96 68V100" stroke-width="1.2"/>
    <path fill="#edf3fe" stroke-width="1.3" d="M96 72L132 48L168 72Z"/>
    <path d="M132 48V40L143 43.5L132 47M114 72L132 48L150 72" stroke-width="1.15"/>
    <!-- Main stage & large LED screen on right -->
    <path fill="#ffffff" stroke-width="1.5" d="M276 130V38H398V130Z"/>
    <path fill="#e6eefc" stroke-width="1.45" d="M270 38L284 26H390L404 38Z"/>
    <path d="M284 130V164M390 130V164M276 130H398" stroke-width="1.45"/>
    <!-- LED Screen showing the approved artist portrait -->
    <rect x="286" y="46" width="102" height="66" fill="#edf3fe" stroke-width="1.4"/>
    <path d="M294 58V52H302M372 52H380V58M294 100V106H302M372 106H380V100" stroke-width="1.2"/>
    <circle cx="337" cy="70" r="9.5" fill="#ffffff" stroke-width="1.4"/>
    <path fill="#164bad" d="M318 102Q322 83 337 83T356 102Z"/>
    <!-- Stage truss lights -->
    <circle cx="298" cy="41.5" r="2.2" fill="#164bad"/>
    <circle cx="337" cy="41.5" r="2.2" fill="#164bad"/>
    <circle cx="376" cy="41.5" r="2.2" fill="#164bad"/>
    <!-- Four identical visitor booths (A–D) in consistent 3/4 oblique row -->
    ${[0, 1, 2, 3].map((i) => useEl('booth-unit', 14 + i * 43, 98, 0.72)).join('')}
    <!-- Clearly different Artist booth (E) with platform, VIP awning & star crest -->
    ${useEl('booth-artist', 202, 84, 0.9)}
    <!-- Studio key-light stand beside artist booth -->
    <path d="M193 164V116M188 164L193 153L198 164" stroke-width="1.25"/>
    <path fill="#edf3fe" stroke-width="1.25" d="M189 109L198 113L195 119L187 115Z"/>
    <!-- People holding pickup tickets standing cleanly along the foreground promenade -->
    ${useEl('sym-person-ticket', 48, 164, 1.0)}
    ${useEl('sym-person-ticket', 136, 164, 1.02)}
    ${useEl('sym-person-adult', 290, 164, 0.96)}
    ${useEl('sym-person-ticket', 318, 164, 1.0)}
    ${useEl('sym-person-adult', 348, 164, 0.96)}
    ${useEl('sym-person-adult', 376, 164, 0.98)}
  `,
  enterprise: `
    <!-- Ground line -->
    <path d="M8 164H412" stroke-width="1.6"/>

    <!-- One campaign plan, three venues. Each sign is large enough to read in the world switcher. -->
    <g>
      <path fill="#edf3fe" stroke-width="1.5" d="M120 3H300V21H120Z"/>
      <path d="M132 12H168M192 12H228M252 12H288" stroke-width="2"/>
    </g>
    <path d="M150 21V26H72V32M210 21V32M270 21V26H348V32" stroke-dasharray="4 3" stroke-width="1.45"/>

    <!-- VENUE 1 (LEFT): MUSIC — concert lighting truss arch, speaker stack & music note emblem -->
    <g>
      <path fill="#edf3fe" stroke-width="1.45" d="M16 74H128V83H16Z"/>
      <path d="M22 83V164M122 83V164M24 74L32 83M40 74L48 83M56 74L64 83M72 74L80 83M88 74L96 83M104 74L112 83" stroke-width="1.2"/>
      <!-- Hanging stage spotlights -->
      <path fill="#c8dbff" stroke-width="1.2" d="M35 83L31 92H43L39 83ZM105 83L101 92H113L109 83Z"/>
      <!-- Speaker stack on left -->
      <rect x="26" y="122" width="19" height="42" fill="#edf3fe" stroke-width="1.35"/>
      <circle cx="35.5" cy="133" r="4.8" fill="#ffffff" stroke-width="1.25"/>
      <circle cx="35.5" cy="150" r="6" fill="#ffffff" stroke-width="1.25"/>
      <circle cx="35.5" cy="150" r="2" fill="#164bad"/>
      <!-- Same photo booth in Music venue -->
      ${useEl('booth-unit', 52, 102, 0.84)}
      <circle cx="72" cy="52" r="20" fill="#ffffff" stroke-width="1.8"/>
      <path d="M67 60V43L80 40V57" stroke-width="2.4"/>
      <circle cx="63.5" cy="60.5" r="3.8" fill="#164bad"/><circle cx="76.5" cy="57.5" r="3.8" fill="#164bad"/>
    </g>

    <!-- VENUE 2 (CENTRE): SPORT — stadium finish-line arch, scoreboard & track -->
    <g>
      <path fill="#ffffff" stroke-width="1.45" d="M154 70H266V89H154Z"/>
      <path fill="#edf3fe" stroke-width="1.25" d="M162 74H218V85H162Z"/>
      <path d="M168 79.5H186M194 79.5H212" stroke-width="1.55"/>
      <!-- Checkered finish-flag block on right of arch -->
      <path fill="#164bad" d="M225 74H231V79.5H225ZM237 74H243V79.5H237ZM249 74H255V79.5H249ZM231 79.5H237V85H231ZM243 79.5H249V85H243Z"/>
      <path d="M160 89V164M260 89V164" stroke-width="1.45"/>
      <!-- Track lanes on ground -->
      <path d="M146 164L160 151M274 164L260 151" stroke-width="1.2" opacity="0.7"/>
      <!-- Same photo booth in Sport venue -->
      ${useEl('booth-unit', 182, 102, 0.84)}
      <!-- Athlete figure beside booth -->
      ${useEl('sym-person-adult', 248, 164, 0.94)}
      <circle cx="210" cy="52" r="20" fill="#ffffff" stroke-width="1.8"/>
      <path fill="#164bad" d="M202 40H218V48Q218 56 210 56T202 48Z"/>
      <path d="M202 43H196Q196 51 203 51M218 43H224Q224 51 217 51M210 56V62M203 63H217" stroke-width="2.2"/>
    </g>

    <!-- VENUE 3 (RIGHT): RETAIL — boutique storefront awning, display window & shopping bag counter -->
    <g>
      <path fill="#f7faff" stroke-width="1.45" d="M292 74H404V164H292Z"/>
      <!-- Striped retail awning -->
      <path fill="#ffffff" stroke-width="1.45" d="M287 74H409L403 90H293Z"/>
      <path fill="#c8dbff" d="M303 74H318L315 90H301ZM332 74H347L346 90H332ZM361 74H376L377 90H362ZM390 74H405L401 90H389Z"/>
      <path fill="none" stroke-width="1.45" d="M287 74H409L403 90H293Z"/>
      <!-- Boutique print counter & shopping bag on right -->
      <path fill="#ffffff" stroke-width="1.35" d="M368 132H398V164H368Z"/>
      <rect x="376" y="114" width="14" height="18" fill="#edf3fe" stroke-width="1.35"/>
      <path d="M379.5 114Q383 106 386.5 114" stroke-width="1.35"/>
      <!-- Same photo booth in Retail venue -->
      ${useEl('booth-unit', 306, 102, 0.84)}
      <circle cx="348" cy="52" r="20" fill="#ffffff" stroke-width="1.8"/>
      <path fill="#164bad" d="M338 47H358L360 64H336Z"/>
      <path d="M343 50V45Q343 39 348 39T353 45V50" stroke-width="2.2"/>
    </g>
  `,
};

export function worldSceneSvg(worldId) {
  return `<svg viewBox="6 0 408 166" aria-hidden="true" class="world-scene-svg">
    <g stroke="currentColor" stroke-width="1.5" fill="none" stroke-linejoin="round" stroke-linecap="round">
      ${WORLD_SCENES[worldId] || ''}
    </g>
  </svg>`;
}

// Consistent 24x24 capability symbols (abstract capability identity)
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

// Concrete equipment drawings: EVERY capability has its own distinct concrete drawing per world (27 bespoke icons)
const CONCRETE_WORLD_ICONS = {
  camera: {
    birthday: 'M4 5H20V16H4ZM4 16L1.5 20H22.5L20 16M11 8H13M9 13A3 3 0 1 1 15 13',
    festival: 'M2 21V7H7V21M9 21V7H14V21M16 21V4H22V21M19 1V3M4 11H5M11 11H12M18 9H20',
    enterprise: 'M2 20V8H7V20M9 20V5H15V20M17 20V9H22V20M4 4H20M12 2V5',
  },
  identity: {
    birthday: 'M12 7A3 3 0 1 1 12 6.99M6 20Q6 14 12 14T18 20M17 5H21V9H17Z',
    festival: 'M3 4H9V11H3ZM10 4H16V11H10ZM17 4H22V11H17ZM4 15H20M7 19H17',
    enterprise: 'M6 9A3.5 3.5 0 1 1 6 8.99M9.5 9H21M16 9V13M19 9V12M4 18H20',
  },
  storage: {
    birthday: 'M3 7H21V20H3ZM7 7V4H13L16 7M9 14H15',
    festival: 'M3 4H21V20H3ZM3 10H21M3 15H21M6 7H9M6 12.5H9M6 17.5H9',
    enterprise: 'M2 5H8V19H2ZM9 5H15V19H9ZM16 5H22V19H16ZM4 9H6M11 9H13M18 9H20',
  },
  processing: {
    birthday: 'M4 4H20V20H4ZM7 7H17V17H7ZM9 15L12 11L15 15',
    festival: 'M3 4H15V15H3ZM12 11H21V20H12ZM6 11L9 8L12 11',
    enterprise: 'M4 5H20V11H4ZM4 14H11V20H4ZM14 14H20V20H14ZM16 17H18',
  },
  printing: {
    birthday: 'M6 7V3H18V7M4 7H20V15H4ZM7 13H17V21H7ZM10 17H14',
    festival: 'M3 8H21V16H3ZM6 8V4H18V8M6 14H12V21H6ZM15 12H19M15 18H21',
    enterprise: 'M3 4H10V11H3ZM14 4H21V11H14ZM7 14H17V21H7ZM10 8H14M12 11V14',
  },
  pickup: {
    birthday: 'M12 3V15M8 11L12 15L16 11M4 17V20H20V17',
    festival: 'M3 7H21V17H3ZM8 7V17M12 10H18M12 14H16',
    enterprise: 'M4 14A4 4 0 0 1 7 6A5 5 0 0 1 17 7A3.5 3.5 0 0 1 18 14H4ZM12 14V21M9 18L12 21L15 18',
  },
  display: {
    birthday: 'M3 4H11V11H3ZM13 4H21V11H13ZM7 13H17V20H7Z',
    festival: 'M2 4H22V15H2ZM6 19H18M12 15V19M9 12Q12 7 15 12',
    enterprise: 'M3 4H21V18H3ZM7 14V11M12 14V8M17 14V10M6 21H18',
  },
  moderation: {
    birthday: 'M12 7A3 3 0 1 1 12 6.99M6 19Q6 14 12 14T18 19M16 9L18 11L22 7',
    festival: 'M3 5H15V16H3ZM7 11L10 14L14 8M18 7V19M15 19H21',
    enterprise: 'M4 4H10V10H4ZM14 4H20V10H14ZM9 14H15V20H9ZM6 7L7.5 8.5L9.5 6M16 7L17.5 8.5L19.5 6',
  },
  coordination: {
    birthday: 'M8 4H16V12H8ZM12 12V19M8 19H16',
    festival: 'M3 4H7V8H3ZM10 4H14V8H10ZM17 4H21V8H17ZM5 8V12H19V8M12 12V16M8 16H16V20H8Z',
    enterprise: 'M4 4H20V9H4ZM3 15H8V20H3ZM10 15H15V20H10ZM17 15H22V20H17ZM6 9V15M12 9V15M19 9V15',
  },
};

export function iconSvg(pathData, cls = '') {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" class="${cls}"><path d="${pathData}"/></svg>`;
}

export function capabilityIconSvg(capId) {
  return iconSvg(CAPABILITY_ICONS[capId] || '', 'cap-icon');
}

export function concreteIconSvg(capId, worldId) {
  const pathData = CONCRETE_WORLD_ICONS[capId]?.[worldId] || CAPABILITY_ICONS[capId] || '';
  return iconSvg(pathData, 'concrete-icon');
}
