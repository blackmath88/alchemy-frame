// Architectural SVG family for FRAME Explainer 02.
//
// CONSTRUCTION RULES (Technical Field Guide):
// 1. Projection: 3/4 cabinet oblique. Front faces are orthographic in X-Y;
//    every receding depth edge uses the exact vector (+d, -d/2) (2:-1, 26.6 deg).
// 2. Light: Upper-left light source. Front faces #ffffff, top/recessed planes
//    #edf3fe, shaded oblique right sides and draped fabric #c8dbff (mid-tone #dce8ff),
//    solid ink accents currentColor (#164bad). No gradients, shadows or new colours.
// 3. Stroke weights: Primary outline 1.5, secondary interior 1.15, fine detail 0.95
//    in scene units (round caps and joins). Symbols placed at large (>1.35x) or
//    small (<0.72x) scale use stroke-compensated variants so line weight stays even.
// 4. Scale: Canonical booth front is 48x74 at (0,0), depth (+14,-7), sign to -17,
//    doorway 20x68. Canonical adult is 58u tall (feet y=0); child (8 yrs) is 42u tall.

function sharedSymbols() {
  return `<svg width="0" height="0" style="position:absolute;overflow:hidden" aria-hidden="true"><defs>
    <!-- Shared photo strip emerging from print slot -->
    <g id="sym-print-strip">
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.15" d="M0 0H8.5V14H0Z"/>
      <path fill="#dce8ff" d="M1.5 1.7H7V5.4H1.5ZM1.5 6.8H7V10.5H1.5Z"/>
    </g>

    <!-- Shared balloon on string -->
    <g id="sym-balloon">
      <path d="M0 12.5Q3.5 23 -1.2 35" fill="none" stroke="currentColor" stroke-width="1.15"/>
      <path fill="#edf3fe" stroke="currentColor" stroke-width="1.35" d="M0 -11.5C5.8 -11.5 9 -6.8 9 -1C9 5.5 4.4 10.5 0 11.5C-4.4 10.5 -9 5.5 -9 -1C-9 -6.8 -5.8 -11.5 0 -11.5Z"/>
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.1" d="M-1.8 11.3L0 13.5L1.8 11.3Z"/>
      <path d="M-4.2 -5.8Q-5.4 -2.2 -3.6 1" fill="none" stroke="#ffffff" stroke-width="1.4"/>
    </g>

    <!-- Shared pickup ticket -->
    <g id="sym-ticket">
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.15" d="M0 0H11V6.5H0Z"/>
      <path d="M3.4 0V6.5" stroke="currentColor" stroke-width="0.95" stroke-dasharray="1.4 1.2"/>
      <path d="M5.4 3.25H9.2" stroke="currentColor" stroke-width="1.05"/>
    </g>

    <!-- PEOPLE FAMILY (grounded at y=0, calibrated to 74u booth doorway) -->

    <!-- Adult (58u tall, 3/4 stance facing left, casual jacket & trousers) -->
    <g id="sym-person-adult">
      <!-- Shoes planted on ground y=0 -->
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.3" d="M-8.8 0H-2.4V-2.4Q-5.5 -3.4 -8.8 -1.8Z M2.2 0H8.2V-1.8Q5.4 -3.2 2.2 -2.4Z"/>
      <!-- Trousers -->
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.45" d="M-5.8 -22.5L-6.8 -2.2H-2.5L-0.5 -16.5L1.2 -16.5L2.4 -2.2H6.5L5.8 -22.5Z"/>
      <!-- Back arm (right) -->
      <path fill="#edf3fe" stroke="currentColor" stroke-width="1.35" d="M5.2 -42.5L8.8 -32.5L7.6 -23.5L4.8 -24.2L5.6 -32.2L3.5 -38.5Z"/>
      <circle cx="6.2" cy="-22.4" r="1.7" fill="#ffffff" stroke="currentColor" stroke-width="1.15"/>
      <!-- Jacket torso -->
      <path fill="#edf3fe" stroke="currentColor" stroke-width="1.45" d="M-6.4 -41.5Q-5.5 -45.2 0 -45.2Q5.5 -45.2 6.4 -41.5L7.2 -22H-7.2Z"/>
      <path fill="none" stroke="currentColor" stroke-width="1.05" d="M-1.5 -45L-2.4 -22"/>
      <!-- Front arm (left, slight bend) -->
      <path fill="#edf3fe" stroke="currentColor" stroke-width="1.35" d="M-5.8 -42L-9.6 -33L-8.2 -24.5L-5.4 -25.2L-6.4 -32.6L-4.2 -38.2Z"/>
      <circle cx="-6.8" cy="-23.3" r="1.7" fill="#ffffff" stroke="currentColor" stroke-width="1.15"/>
      <!-- Neck & Head (facing 3/4 left) -->
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.2" d="M-1.6 -47.8V-44.8H1.6V-47.8Z"/>
      <ellipse cx="0" cy="-52.6" rx="4.2" ry="4.8" fill="#ffffff" stroke="currentColor" stroke-width="1.45"/>
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.25" d="M-3.5 -54.8Q-1.2 -58 2.6 -56.4Q4.6 -55 4.2 -51.4Q3 -53.2 0.8 -53.4Q-1.4 -53.4 -3.5 -54.8Z"/>
    </g>

    <!-- Child: Leni (42u tall, 8-yr-old proportions, stepping right holding a fresh photo print) -->
    <g id="sym-person-child">
      <!-- Sneakers on ground y=0 -->
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.25" d="M-6.6 0H-1.8V-2Q-4.2 -2.8 -6.6 -1.5Z M2.4 0H7.6V-1.5Q5.2 -2.8 2.4 -2Z"/>
      <!-- Legs -->
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.4" d="M-4.2 -14.5L-5.2 -1.8H-2L-0.5 -10.5L0.8 -10.5L2.6 -1.8H5.8L4.4 -14.5Z"/>
      <!-- Left arm (back) -->
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.3" d="M-4.4 -28.5L-7.6 -21.2L-6.2 -16L-3.8 -16.8L-4.8 -21.2L-3 -26Z"/>
      <circle cx="-5" cy="-15.2" r="1.45" fill="#ffffff" stroke="currentColor" stroke-width="1.1"/>
      <!-- Tunic / sweater -->
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.45" d="M-5 -28Q-4.2 -30.8 0 -30.8Q4.2 -30.8 5 -28L6.6 -14.2H-6.4Z"/>
      <!-- Right arm reaching out to hold photo print -->
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.3" d="M4.2 -28.2L8.4 -22.8L12.6 -25.2L11.6 -27.5L8.2 -25.8L5.4 -29.8Z"/>
      <!-- Photo print held in hand -->
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.2" d="M12 -34.5H19.8V-24.2H12Z"/>
      <path fill="#c8dbff" d="M13.5 -32.8H18.3V-29.4H13.5ZM13.5 -28.2H18.3V-25.8H13.5Z"/>
      <circle cx="12.2" cy="-26" r="1.5" fill="#ffffff" stroke="currentColor" stroke-width="1.1"/>
      <!-- Neck & child head (larger head ratio, bob hair on left facing right) -->
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.15" d="M-1.3 -32.5V-30.5H1.3V-32.5Z"/>
      <ellipse cx="0.2" cy="-36.8" rx="4.3" ry="4.5" fill="#ffffff" stroke="currentColor" stroke-width="1.45"/>
      <path fill="#c8dbff" stroke="currentColor" stroke-width="1.2" d="M3.6 -39Q1.2 -42 -2.6 -40.2Q-4.8 -38.4 -4.6 -34.2Q-3 -35.2 -2.2 -37.2Q0.2 -38 3.6 -39Z"/>
    </g>

    <!-- Child: Leni waiting/looking up (42u tall, no print yet — for Story 0 before capture) -->
    <g id="sym-person-child-waiting">
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.25" d="M-6.6 0H-1.8V-2Q-4.2 -2.8 -6.6 -1.5Z M2.4 0H7.6V-1.5Q5.2 -2.8 2.4 -2Z"/>
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.4" d="M-4.2 -14.5L-5.2 -1.8H-2L-0.5 -10.5L0.8 -10.5L2.6 -1.8H5.8L4.4 -14.5Z"/>
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.3" d="M-4.4 -28.5L-7.6 -21.2L-6.2 -16L-3.8 -16.8L-4.8 -21.2L-3 -26Z"/>
      <circle cx="-5" cy="-15.2" r="1.45" fill="#ffffff" stroke="currentColor" stroke-width="1.1"/>
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.45" d="M-5 -28Q-4.2 -30.8 0 -30.8Q4.2 -30.8 5 -28L6.6 -14.2H-6.4Z"/>
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.3" d="M4.4 -28.2L7.8 -21.4L6.6 -16.2L4.2 -17L5.2 -21.4L3.2 -26Z"/>
      <circle cx="5.4" cy="-15.4" r="1.45" fill="#ffffff" stroke="currentColor" stroke-width="1.1"/>
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.15" d="M-1.3 -32.5V-30.5H1.3V-32.5Z"/>
      <ellipse cx="0.2" cy="-36.8" rx="4.3" ry="4.5" fill="#ffffff" stroke="currentColor" stroke-width="1.45"/>
      <path fill="#c8dbff" stroke="currentColor" stroke-width="1.2" d="M3.6 -39Q1.2 -42 -2.6 -40.2Q-4.8 -38.4 -4.6 -34.2Q-3 -35.2 -2.2 -37.2Q0.2 -38 3.6 -39Z"/>
    </g>

    <!-- Festival guest with pickup ticket (57u tall, 3/4 facing right, crossbody bag, holding ticket) -->
    <g id="sym-person-ticket">
      <!-- Shoes on ground y=0 -->
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.3" d="M-7.4 0H-1.8V-2.2Q-4.6 -3.2 -7.4 -1.6Z M2.4 0H8.8V-1.6Q5.8 -3.2 2.4 -2.2Z"/>
      <!-- Trousers -->
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.45" d="M-5.4 -22L-6 -2H-2L-0.2 -16L1.2 -16L2.6 -2H6.6L5.6 -22Z"/>
      <!-- Left arm (relaxed) -->
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.35" d="M-5.6 -41.5L-8.8 -31.8L-7.4 -23L-4.6 -23.8L-5.6 -31.6L-3.6 -38Z"/>
      <circle cx="-6" cy="-22" r="1.65" fill="#ffffff" stroke="currentColor" stroke-width="1.15"/>
      <!-- Jacket torso + crossbody festival strap -->
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.45" d="M-6 -41Q-5.2 -44.6 0 -44.6Q5.2 -44.6 6 -41L6.8 -21.8H-6.8Z"/>
      <path fill="none" stroke="currentColor" stroke-width="1.15" d="M-4.2 -44L5.6 -23.5"/>
      <!-- Right arm raised holding ticket -->
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.35" d="M5 -41L9.6 -33.2L14.8 -36.5L13.6 -39L9.4 -36.5L6.2 -42.5Z"/>
      <!-- Ticket held cleanly between fingers -->
      <path fill="#edf3fe" stroke="currentColor" stroke-width="1.2" d="M14.2 -42.2H24.2V-35.6H14.2Z"/>
      <path d="M17.4 -42.2V-35.6" stroke="currentColor" stroke-width="0.95" stroke-dasharray="1.4 1.2"/>
      <path d="M19.2 -38.9H22.4" stroke="currentColor" stroke-width="1.1"/>
      <circle cx="14.4" cy="-37.5" r="1.6" fill="#ffffff" stroke="currentColor" stroke-width="1.15"/>
      <!-- Neck & Head (facing 3/4 right) -->
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.2" d="M-1.5 -47.2V-44.3H1.5V-47.2Z"/>
      <ellipse cx="0.2" cy="-51.8" rx="4.1" ry="4.7" fill="#ffffff" stroke="currentColor" stroke-width="1.45"/>
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.25" d="M3.6 -54Q1.4 -57.2 -2.4 -55.6Q-4.4 -54 -4 -50.6Q-2.8 -52.4 -0.6 -52.6Q1.6 -52.6 3.6 -54Z"/>
    </g>

    <!-- Stage / site operator (58u tall, headset + lanyard + review tablet) -->
    <g id="sym-person-operator">
      <!-- Shoes on ground y=0 -->
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.3" d="M-7.2 0H-1.8V-2.2Q-4.5 -3.2 -7.2 -1.6Z M2.2 0H8.4V-1.6Q5.4 -3.2 2.2 -2.2Z"/>
      <!-- Trousers -->
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.45" d="M-5.6 -22.5L-6.2 -2H-2.2L-0.4 -16.5L1 -16.5L2.4 -2H6.4L5.6 -22.5Z"/>
      <!-- Back arm (left) -->
      <path fill="#edf3fe" stroke="currentColor" stroke-width="1.35" d="M-5.6 -42L-8.6 -32.2L-6.8 -24L-4.2 -24.8L-5.4 -32L-3.6 -38.5Z"/>
      <!-- Vest / jacket torso + crew lanyard -->
      <path fill="#edf3fe" stroke="currentColor" stroke-width="1.45" d="M-6.2 -41.5Q-5.4 -45.2 0 -45.2Q5.4 -45.2 6.2 -41.5L7 -22.2H-7Z"/>
      <path fill="none" stroke="currentColor" stroke-width="1.05" d="M-2.2 -45L0.4 -37L2.6 -45"/>
      <rect x="-1.2" y="-37" width="3.4" height="4.4" fill="#ffffff" stroke="currentColor" stroke-width="0.95"/>
      <!-- Right arm holding review tablet/clipboard -->
      <path fill="#edf3fe" stroke="currentColor" stroke-width="1.35" d="M5.2 -41.5L9 -33.2L12.2 -34.2L11.8 -36.8L9.2 -36L6.2 -42.5Z"/>
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.2" d="M12 -42L20.2 -40.4L18.6 -30.4L10.4 -32Z"/>
      <path d="M13.5 -38.4L18 -37.5M12.9 -35.6L17.1 -34.8" stroke="currentColor" stroke-width="0.95"/>
      <circle cx="11.2" cy="-35.4" r="1.5" fill="#ffffff" stroke="currentColor" stroke-width="1.1"/>
      <!-- Neck & Head with operator headset -->
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.2" d="M-1.5 -47.8V-44.8H1.5V-47.8Z"/>
      <ellipse cx="0.2" cy="-52.5" rx="4.2" ry="4.7" fill="#ffffff" stroke="currentColor" stroke-width="1.45"/>
      <path fill="none" stroke="currentColor" stroke-width="1.3" d="M-4.2 -52.8A4.6 4.8 0 0 1 4.4 -53.2"/>
      <rect x="-5.4" y="-54" width="2.2" height="3.8" rx="1" fill="currentColor"/>
      <path fill="none" stroke="currentColor" stroke-width="0.95" d="M-3.5 -51.4Q0 -49.5 3.6 -50.2"/>
    </g>

    <!-- Audience adult seen from behind (56u tall, grounded at y=0, looking toward stage) -->
    <g id="sym-person-back">
      <!-- Heels on ground y=0 -->
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.25" d="M-6.4 0H-2V-2.2H-6.4Z M2 0H6.4V-2.2H2Z"/>
      <!-- Legs from behind -->
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.45" d="M-5.8 -21.5L-6 -2H-2.2L-0.6 -15.5H0.6L2.2 -2H6L5.8 -21.5Z"/>
      <!-- Arms at sides -->
      <path fill="#edf3fe" stroke="currentColor" stroke-width="1.35" d="M-6.4 -40.5L-9.4 -29.5L-8 -21.5L-5.4 -22.2L-6.2 -29.5L-4.8 -37Z M6.4 -40.5L9.4 -29.5L8 -21.5L5.4 -22.2L6.2 -29.5L4.8 -37Z"/>
      <!-- Back of jacket / coat -->
      <path fill="#edf3fe" stroke="currentColor" stroke-width="1.45" d="M-6.8 -40.2Q-5.6 -44 0 -44Q5.6 -44 6.8 -40.2L7.2 -21H-7.2Z"/>
      <path fill="none" stroke="currentColor" stroke-width="1.05" d="M-5.6 -37.2Q0 -36.2 5.6 -37.2"/>
      <!-- Neck & back of head (full hair cap) -->
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.2" d="M-1.8 -46.5V-43.8H1.8V-46.5Z"/>
      <ellipse cx="0" cy="-51" rx="4.2" ry="4.7" fill="#dce8ff" stroke="currentColor" stroke-width="1.45"/>
      <path fill="none" stroke="currentColor" stroke-width="1.05" d="M-3.2 -48.2Q0 -47.2 3.2 -48.2"/>
    </g>

    <!-- Audience child seen from behind (41u tall, grounded at y=0) -->
    <g id="sym-person-child-back">
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.2" d="M-5.2 0H-1.6V-1.8H-5.2Z M1.6 0H5.2V-1.8H1.6Z"/>
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.4" d="M-4.4 -14L-4.8 -1.6H-1.8L-0.5 -10H0.5L1.8 -1.6H4.8L4.4 -14Z"/>
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.3" d="M-5 -27.5L-7.4 -19.5L-6 -14.2L-3.8 -15L-4.8 -19.5L-3.4 -25Z M5 -27.5L7.4 -19.5L6 -14.2L3.8 -15L4.8 -19.5L3.4 -25Z"/>
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.45" d="M-5.2 -27Q-4.2 -30 0 -30Q4.2 -30 5.2 -27L6.2 -13.8H-6.2Z"/>
      <ellipse cx="0" cy="-35.8" rx="4.2" ry="4.4" fill="#c8dbff" stroke="currentColor" stroke-width="1.45"/>
      <path fill="none" stroke="currentColor" stroke-width="1.0" d="M-3 -33Q0 -32.2 3 -33"/>
    </g>

    <!-- ICONIC PHOTO BOOTH UNIT (front 48x74 at 0,0; oblique depth +14,-7; sign crown to -17) -->
    <g id="booth-unit">
      <!-- Cabinet oblique top & shaded right side -->
      <path fill="#edf3fe" stroke="currentColor" stroke-width="1.5" d="M0 0L14 -7H62L48 0Z"/>
      <path fill="#c8dbff" stroke="currentColor" stroke-width="1.5" d="M48 0L62 -7V67L48 74Z"/>
      <!-- Cabinet front face -->
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.55" d="M0 0H48V74H0Z"/>
      <!-- Base plinth seam (front + oblique side) -->
      <path fill="none" stroke="currentColor" stroke-width="1.05" d="M0 70H48L62 63"/>

      <!-- Stepped Header Sign (front 42x11 at 3,-11; oblique depth +12,-6 -> top -17) -->
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.4" d="M3 -11L15 -17H57L45 -11Z"/>
      <path fill="#c8dbff" stroke="currentColor" stroke-width="1.4" d="M45 -11L57 -17V-6L45 0Z"/>
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.5" d="M3 -11H45V0H3Z"/>
      <path fill="currentColor" d="M7 -7.4H28V-3.8H7Z"/>
      <circle cx="37.5" cy="-5.6" r="2.5" fill="#edf3fe" stroke="currentColor" stroke-width="1.15"/>

      <!-- Studio flash bar above lens -->
      <rect x="5" y="6" width="16" height="5.2" rx="1.2" fill="#edf3fe" stroke="currentColor" stroke-width="1.2"/>
      <path d="M8.5 8.6H17.5" stroke="currentColor" stroke-width="1.1"/>

      <!-- Camera lens (prominent on left panel) -->
      <circle cx="13" cy="24" r="7" fill="#edf3fe" stroke="currentColor" stroke-width="1.4"/>
      <circle cx="13" cy="24" r="3.8" fill="currentColor"/>
      <circle cx="11.6" cy="22.6" r="1.15" fill="#ffffff"/>

      <!-- Shutter / status panel below lens -->
      <rect x="7" y="35.5" width="12" height="8" rx="0.8" fill="#edf3fe" stroke="currentColor" stroke-width="1.15"/>
      <circle cx="13" cy="39.5" r="1.5" fill="currentColor"/>

      <!-- Print slot + emerging photo strip (lower-left) -->
      <path fill="currentColor" d="M6.5 50.5H19.5V53.3H6.5Z"/>
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.15" d="M8.8 52.8H17.2V65.8H8.8Z"/>
      <path fill="#c8dbff" d="M10.4 54.6H15.6V58.1H10.4ZM10.4 59.6H15.6V63.1H10.4Z"/>

      <!-- Booth doorway & pleated curtain (right half, 20x68) -->
      <path fill="#edf3fe" stroke="currentColor" stroke-width="1.35" d="M24 6H44V74H24Z"/>
      <!-- Interior bench hint inside open sliver -->
      <path fill="none" stroke="currentColor" stroke-width="1.05" d="M24 53H31M27.5 53V74"/>
      <!-- Curtain rod -->
      <path d="M24 10H44" stroke="currentColor" stroke-width="1.25"/>
      <!-- Pleated curtain draped to right -->
      <path fill="#c8dbff" stroke="currentColor" stroke-width="1.3" d="M31 10H44V71.5Q40 73 36.8 71.5Q33.8 73 30.2 70.8Q31.6 45 31 10Z"/>
      <path fill="none" stroke="currentColor" stroke-width="1.0" d="M35 10Q35.6 42 34.8 71.5M39.5 10Q40 42 39.5 71.5"/>
    </g>

    <!-- ARTIST BOOTH VARIANT (Festival station E: exact same booth on 2:-1 oblique platform, awning & star crest) -->
    <g id="booth-artist">
      <!-- Platform step (oblique depth +14,-7) -->
      <path fill="#edf3fe" stroke="currentColor" stroke-width="1.4" d="M-5 74L9 67H67L53 74Z"/>
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.4" d="M-5 74H53V79H-5Z"/>
      <path fill="#c8dbff" stroke="currentColor" stroke-width="1.4" d="M53 74L67 67V72L53 79Z"/>
      <!-- Core booth -->
      <use href="#booth-unit"/>
      <!-- Striped VIP awning over doorway -->
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.3" d="M23 4H46L50 12H27Z"/>
      <path fill="#c8dbff" d="M30 4H35.5L39 12H33.5ZM41 4H46L50 12H45Z"/>
      <path fill="none" stroke="currentColor" stroke-width="1.3" d="M23 4H46L50 12H27Z"/>
      <!-- Artist star crest mounted cleanly above header sign -->
      <path d="M24 -11V-18" stroke="currentColor" stroke-width="1.5"/>
      <circle cx="24" cy="-24.5" r="6.5" fill="#ffffff" stroke="currentColor" stroke-width="1.45"/>
      <path fill="currentColor" d="M24 -28.8L25.4 -25.8L28.6 -25.4L26.2 -23.2L26.9 -20L24 -21.6L21.1 -20L21.8 -23.2L19.4 -25.4L22.6 -25.8Z"/>
    </g>

    <!-- HOMEMADE BIRTHDAY BOOTH (EXACT same 48x74 box, +14,-7 depth, -17 sign crown as #booth-unit) -->
    <g id="booth-homemade">
      <!-- Homemade wood/cardboard oblique top & shaded right side -->
      <path fill="#edf3fe" stroke="currentColor" stroke-width="1.5" d="M0 0L14 -7H62L48 0Z"/>
      <path fill="#c8dbff" stroke="currentColor" stroke-width="1.5" d="M48 0L62 -7V67L48 74Z"/>
      <!-- Subtle plywood panel seam on right side -->
      <path fill="none" stroke="currentColor" stroke-width="0.95" d="M48 36L62 29"/>
      <!-- Front frame (exact 48x74) -->
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.55" d="M0 0H48V74H0Z"/>

      <!-- Handmade taped header sign (exact same 42x11 at 3,-11, depth +12,-6 -> -17) -->
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.4" d="M3 -11L15 -17H57L45 -11Z"/>
      <path fill="#c8dbff" stroke="currentColor" stroke-width="1.4" d="M45 -11L57 -17V-6L45 0Z"/>
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.5" d="M3 -11H45V0H3Z"/>
      <!-- Corner masking-tape strips (homemade cue) -->
      <path fill="#edf3fe" stroke="currentColor" stroke-width="1.05" d="M1 -8.5L5.5 -13L7 -11.5L2.5 -7Z M42.5 -13L47 -8.5L45.5 -7L41 -11.5Z"/>
      <path fill="currentColor" d="M8 -7.4H28V-3.8H8Z"/>
      <circle cx="37.5" cy="-5.6" r="2.4" fill="#edf3fe" stroke="currentColor" stroke-width="1.15"/>

      <!-- Clip-on desk lamp clamped cleanly on left side (clear of header sign & tape) -->
      <path fill="none" stroke="currentColor" stroke-width="1.35" d="M0 10Q-10 6 -10 -4Q-10 -12 -6 -16"/>
      <path fill="#dce8ff" stroke="currentColor" stroke-width="1.3" d="M-8.5 -19.5L-1.5 -15L-4.5 -10.5L-11.5 -15Z"/>
      <path d="M-0.5 -12.8L2 -11M-3 -9.4L-1.5 -7" stroke="currentColor" stroke-width="0.95"/>

      <!-- Camera window with LAPTOP sitting on shelf as the camera -->
      <rect x="4.5" y="8" width="17.5" height="27.5" fill="#edf3fe" stroke="currentColor" stroke-width="1.3"/>
      <!-- Laptop screen & webcam dot -->
      <rect x="6.5" y="11" width="13.5" height="11" rx="0.8" fill="#ffffff" stroke="currentColor" stroke-width="1.15"/>
      <circle cx="13.25" cy="13" r="1.0" fill="currentColor"/>
      <circle cx="13.25" cy="17.2" r="2.2" fill="#dce8ff" stroke="currentColor" stroke-width="0.95"/>
      <path d="M9.6 21.8Q13.25 18.8 16.9 21.8" fill="currentColor"/>
      <!-- Laptop base resting on wooden shelf -->
      <path fill="#c8dbff" stroke="currentColor" stroke-width="1.1" d="M6.2 22H20.3L21.4 25.4H5.1Z"/>
      <path d="M4.5 25.6H22" stroke="currentColor" stroke-width="1.3"/>

      <!-- Print pass-through slot + photo strip (matching #booth-unit position) -->
      <path fill="currentColor" d="M6.5 50.5H19.5V53.3H6.5Z"/>
      <path fill="#ffffff" stroke="currentColor" stroke-width="1.15" d="M8.8 52.8H17.2V65.8H8.8Z"/>
      <path fill="#c8dbff" d="M10.4 54.6H15.6V58.1H10.4ZM10.4 59.6H15.6V63.1H10.4Z"/>

      <!-- Homemade bedsheet curtain on wooden dowel rod (exact same doorway 24..44, 6..74) -->
      <path fill="#edf3fe" stroke="currentColor" stroke-width="1.35" d="M24 6H44V74H24Z"/>
      <path d="M22.5 10H45.5" stroke="currentColor" stroke-width="1.6"/>
      <path fill="#c8dbff" stroke="currentColor" stroke-width="1.3" d="M31.5 10H44V71Q40 72.8 36.5 71Q33.5 72.6 30.2 70.2Q32 45 31.5 10Z"/>
      <path fill="none" stroke="currentColor" stroke-width="1.0" d="M35.5 10Q36.2 42 35.2 71M39.8 10Q40.4 42 39.8 71"/>
    </g>
  </defs></svg>`;
}

// Generate stroke-compensated symbol variants for large (>=1.4x) and small (<=0.65x) story/scene scales
// so optical line weight remains uniform across every scale.
export function svgDefsMarkup() {
  const markup = sharedSymbols();
  const scaleStrokes = (id, newId, factor) => {
    const match = markup.match(new RegExp(`<g id="${id}">[\\s\\S]*?</g>`));
    if (!match) return '';
    return match[0]
      .replace(`id="${id}"`, `id="${newId}"`)
      .replace(/stroke-width="([\d.]+)"/g, (_, w) => `stroke-width="${(Number(w) * factor).toFixed(2)}"`);
  };

  const variants = [
    scaleStrokes('sym-person-adult', 'large-person-adult', 0.65),
    scaleStrokes('sym-person-child', 'large-person-child', 0.65),
    scaleStrokes('sym-person-child-waiting', 'large-person-child-waiting', 0.65),
    scaleStrokes('sym-person-ticket', 'large-person-ticket', 0.65),
    scaleStrokes('sym-person-operator', 'large-person-operator', 0.65),
    scaleStrokes('sym-person-back', 'large-person-back', 0.65),
    scaleStrokes('booth-homemade', 'large-booth-homemade', 0.68),
    scaleStrokes('booth-unit', 'small-booth-unit', 1.45),
    scaleStrokes('booth-artist', 'small-booth-artist', 1.45).replace('href="#booth-unit"', 'href="#small-booth-unit"'),
  ];

  return markup.replace('</defs>', variants.join('') + '</defs>');
}

const useEl = (id, x, y, scale = 1) =>
  `<use href="#${id}" transform="translate(${x} ${y}) scale(${scale})"/>`;

// Three wide scenes: viewBox 6 0 408 166 (ground line at y=162)
// Designed for entrance hero (1000 px), 1:1 (420 px) AND crisp legibility at 170 px wide.
export const WORLD_SCENES = {
  birthday: `
    <!-- Ground plane -->
    <path d="M10 162H410" stroke-width="1.6"/>
    <!-- Living-room window with sill & garden shrub on left (clear of bunting) -->
    <rect x="20" y="44" width="46" height="52" fill="#edf3fe" stroke-width="1.25"/>
    <path d="M43 44V96M20 70H66M16 96H70" stroke-width="1.2"/>
    <path d="M16 162Q22 138 38 141Q46 130 60 138Q68 144 70 162Z" fill="#edf3fe" stroke-width="1.25"/>
    <!-- Festive bunting across top (clear of window and balloons) -->
    <path d="M16 16Q210 38 404 14" stroke-width="1.25"/>
    <path fill="#c8dbff" stroke-width="1.15" d="M42 20L48 32L57 22M152 26L158 38L167 27M258 26L265 38L273 25M342 20L349 32L357 18"/>
    <!-- Floating balloons (clear of booth and bunting) -->
    ${useEl('sym-balloon', 86, 52, 0.96)}
    ${useEl('sym-balloon', 106, 40, 0.84)}
    ${useEl('sym-balloon', 392, 48, 0.9)}
    <!-- Hero: homemade photo booth (laptop camera inside window, grounded at y=162) -->
    ${useEl('booth-homemade', 132, 84.3, 1.05)}
    <!-- Child (Leni) holding her fresh photo print in open space -->
    ${useEl('sym-person-child', 222, 162, 1.05)}
    <!-- Side table in exact 3/4 oblique (+12,-6) projection -->
    <path fill="#edf3fe" stroke-width="1.35" d="M264 126L276 120H338L326 126Z"/>
    <path fill="#c8dbff" stroke-width="1.35" d="M326 126L338 120V126L326 132Z"/>
    <path fill="#ffffff" stroke-width="1.45" d="M264 126H326V132H264Z"/>
    <path d="M270 132V162M320 132V162M332 129V156" stroke-width="1.4"/>
    <!-- Home printer in exact 3/4 oblique (+10,-5) sitting on table -->
    <path fill="#ffffff" stroke-width="1.3" d="M284 103V90H314V103"/>
    <path d="M289 95H309M289 99H305" stroke-width="1.05"/>
    <path fill="#edf3fe" stroke-width="1.35" d="M274 108L284 103H328L318 108Z"/>
    <path fill="#c8dbff" stroke-width="1.35" d="M318 108L328 103V121L318 126Z"/>
    <path fill="#dce8ff" stroke-width="1.45" d="M274 108H318V126H274Z"/>
    <path fill="currentColor" d="M282 116H310V118.5H282Z"/>
    <!-- Emerging print sheet -->
    <path fill="#ffffff" stroke-width="1.2" d="M287 118L283 135H309L313 118Z"/>
    <circle cx="298" cy="126" r="2.6" fill="#c8dbff" stroke-width="1"/>
    <!-- Parent standing beside the printer table (same 1.05 scale as booth & Leni) -->
    ${useEl('sym-person-adult', 362, 162, 1.05)}
  `,
  festival: `
    <!-- Ground promenade -->
    <path d="M8 162H412" stroke-width="1.6"/>
    <!-- Two canopies stand over the guest booths, their posts on the ground -->
    <path d="M8 101V162M85 101V162M162 101V162" stroke-width="1.3"/>
    <path fill="#edf3fe" stroke-width="1.4" d="M4 101L46 62L85 101Z"/>
    <path fill="#edf3fe" stroke-width="1.4" d="M85 101L124 68L166 101Z"/>
    <path fill="#ffffff" stroke-width="1.15" d="M32 101L46 62L60 101ZM112 101L124 68L138 101Z"/>
    <path fill="#c8dbff" stroke-width="1.2" d="M46 62V48L61 53L46 57M124 68V54L139 59L124 63"/>
    <!-- Four identical visitor booths (A-D) spaced cleanly with no oblique collision -->
    ${[0, 1, 2, 3].map((i) => useEl('small-booth-unit', 12 + i * 37, 120.56, 0.56)).join('')}
    <!-- Guest with pickup ticket standing in open promenade space -->
    ${useEl('sym-person-ticket', 175, 162, 0.66)}
    <!-- Clearly distinct Artist booth (E) on platform with VIP awning & star crest -->
    ${useEl('booth-artist', 208, 100.38, 0.78)}
    <!-- Main stage & LED screen in 3/4 oblique (+12,-6) projection -->
    <path fill="#edf3fe" stroke-width="1.4" d="M282 28L294 22H404L392 28Z"/>
    <path fill="#c8dbff" stroke-width="1.4" d="M392 28L404 22V112L392 118Z"/>
    <path fill="#ffffff" stroke-width="1.5" d="M282 28H392V118H282Z"/>
    <path fill="#dce8ff" stroke-width="1.35" d="M282 28H392V35H282Z"/>
    <!-- Stage truss lights -->
    <circle cx="304" cy="31.5" r="1.9" fill="currentColor"/>
    <circle cx="337" cy="31.5" r="1.9" fill="currentColor"/>
    <circle cx="370" cy="31.5" r="1.9" fill="currentColor"/>
    <!-- Stage legs framing open audience bay -->
    <path d="M288 118V162M386 118V162M398 115V156" stroke-width="1.45"/>
    <!-- LED screen showing the approved artist portrait -->
    <rect x="292" y="42" width="90" height="64" fill="#edf3fe" stroke-width="1.35"/>
    <path d="M300 54V48H308M366 48H374V54M300 94V100H308M366 100H374V94" stroke-width="1.15"/>
    <circle cx="337" cy="65" r="9" fill="#ffffff" stroke-width="1.35"/>
    <path fill="currentColor" d="M319 96Q323 78 337 78T355 96Z"/>
    <!-- Audience seen from behind + ticket holder cleanly inside open bay -->
    ${useEl('sym-person-back', 303, 162, 0.66)}
    ${useEl('sym-person-ticket', 325, 162, 0.66)}
    ${useEl('sym-person-child-back', 356, 162, 0.66)}
    ${useEl('sym-person-back', 375, 162, 0.66)}
  `,
  enterprise: `
    <!-- Ground line -->
    <path d="M8 162H412" stroke-width="1.6"/>

    <!-- 1st <g>: One shared campaign plan (story.css expects venues as 2nd, 3rd, 4th <g>) -->
    <g>
      <path fill="#edf3fe" stroke-width="1.4" d="M124 6L132 2H304L296 6Z"/>
      <path fill="#c8dbff" stroke-width="1.4" d="M296 6L304 2V15L296 19Z"/>
      <path fill="#ffffff" stroke-width="1.5" d="M124 6H296V19H124Z"/>
      <path d="M136 12.5H170M193 12.5H227M250 12.5H284" stroke-width="2"/>
      <path d="M153 19V25H72V30M210 19V30M267 19V25H348V30" stroke-dasharray="4 3" stroke-width="1.35"/>
    </g>

    <!-- 2nd <g>: VENUE 1 (LEFT): MUSIC — 3/4 oblique truss arch, speaker stack & music emblem -->
    <g>
      <path fill="#edf3fe" stroke-width="1.35" d="M14 68L24 63H132L122 68Z"/>
      <path fill="#c8dbff" stroke-width="1.35" d="M122 68L132 63V72L122 77Z"/>
      <path fill="#ffffff" stroke-width="1.45" d="M14 68H122V77H14Z"/>
      <path d="M22 68L30 77M38 68L46 77M54 68L62 77M70 68L78 77M86 68L94 77M102 68L110 77" stroke-width="1.1"/>
      <path d="M20 77V162M116 77V162M126 75V157" stroke-width="1.4"/>
      <!-- Hanging stage spotlights -->
      <path fill="#c8dbff" stroke-width="1.15" d="M32 77L28 85H40L36 77ZM98 77L94 85H106L102 77Z"/>
      <!-- 3/4 oblique speaker stack on left -->
      <path fill="#edf3fe" stroke-width="1.2" d="M24 120L30 117H46L40 120Z"/>
      <path fill="#c8dbff" stroke-width="1.2" d="M40 120L46 117V159L40 162Z"/>
      <rect x="24" y="120" width="16" height="42" fill="#edf3fe" stroke-width="1.3"/>
      <circle cx="32" cy="131" r="4.2" fill="#ffffff" stroke-width="1.2"/>
      <circle cx="32" cy="148" r="5.4" fill="#ffffff" stroke-width="1.2"/>
      <circle cx="32" cy="148" r="1.8" fill="currentColor"/>
      <!-- Same photo booth in Music venue -->
      ${useEl('booth-unit', 52, 104.28, 0.78)}
      <!-- Music emblem crest on short post -->
      <path d="M72 60V63" stroke-width="1.5"/>
      <circle cx="72" cy="44.5" r="15.5" fill="#ffffff" stroke-width="1.65"/>
      <path d="M68 51V38L78.5 35.5V48.5" stroke-width="2.1"/>
      <circle cx="65" cy="51.5" r="3" fill="currentColor"/><circle cx="75.5" cy="49" r="3" fill="currentColor"/>
    </g>

    <!-- 3rd <g>: VENUE 2 (CENTRE): SPORT — 3/4 oblique finish-line gantry, scoreboard & booth -->
    <g>
      <path fill="#edf3fe" stroke-width="1.35" d="M150 66L160 61H268L258 66Z"/>
      <path fill="#c8dbff" stroke-width="1.35" d="M258 66L268 61V77L258 82Z"/>
      <path fill="#ffffff" stroke-width="1.45" d="M150 66H258V82H150Z"/>
      <path fill="#edf3fe" stroke-width="1.2" d="M158 70H210V78H158Z"/>
      <path d="M164 74H180M188 74H204" stroke-width="1.45"/>
      <!-- Checkered finish-flag block -->
      <path fill="currentColor" d="M218 70H224V74H218ZM230 70H236V74H230ZM242 70H248V74H242ZM224 74H230V78H224ZM236 74H242V78H236Z"/>
      <path d="M156 82V162M252 82V162M262 80V157" stroke-width="1.4"/>
      <!-- Same photo booth in Sport venue -->
      ${useEl('booth-unit', 166, 104.28, 0.78)}
      <!-- Grounded visitor beside booth at exact matching scale -->
      ${useEl('sym-person-adult', 236, 162, 0.78)}
      <!-- Sport emblem crest on short post -->
      <path d="M210 60V61" stroke-width="1.5"/>
      <circle cx="210" cy="44.5" r="15.5" fill="#ffffff" stroke-width="1.65"/>
      <path fill="currentColor" d="M203.5 36H216.5V42Q216.5 48.5 210 48.5T203.5 42Z"/>
      <path d="M203.5 38.5H199Q199 44.5 204.5 44.5M216.5 38.5H221Q221 44.5 215.5 44.5M210 48.5V53M205 53.5H215" stroke-width="1.9"/>
    </g>

    <!-- 4th <g>: VENUE 3 (RIGHT): RETAIL — 3/4 oblique boutique storefront, striped awning & counter -->
    <g>
      <path fill="#edf3fe" stroke-width="1.35" d="M286 68L296 63H404L394 68Z"/>
      <path fill="#c8dbff" stroke-width="1.35" d="M394 68L404 63V157L394 162Z"/>
      <path fill="#ffffff" stroke-width="1.45" d="M286 68H394V162H286Z"/>
      <!-- Striped retail awning (flush with 3/4 oblique right edge) -->
      <path fill="#ffffff" stroke-width="1.4" d="M284 68H394L390 82H288Z"/>
      <path fill="#c8dbff" d="M298 68H312L310 82H296ZM325 68H339L338 82H324ZM352 68H366L366 82H352ZM379 68H393L390 82H378Z"/>
      <path fill="none" stroke-width="1.4" d="M284 68H394L390 82H288Z"/>
      <!-- Same photo booth in Retail venue -->
      ${useEl('booth-unit', 296, 104.28, 0.78)}
      <!-- 3/4 oblique boutique counter & shopping bag on right -->
      <path fill="#edf3fe" stroke-width="1.2" d="M358 134L364 131H390L384 134Z"/>
      <path fill="#c8dbff" stroke-width="1.2" d="M384 134L390 131V159L384 162Z"/>
      <path fill="#ffffff" stroke-width="1.3" d="M358 134H384V162H358Z"/>
      <rect x="364" y="117" width="13" height="16" fill="#edf3fe" stroke-width="1.25"/>
      <path d="M367.5 117Q370.5 110 373.5 117" stroke-width="1.25"/>
      <!-- Retail emblem crest on short post -->
      <path d="M348 60V63" stroke-width="1.5"/>
      <circle cx="348" cy="44.5" r="15.5" fill="#ffffff" stroke-width="1.65"/>
      <path fill="currentColor" d="M340.5 41H355.5L357 54H339Z"/>
      <path d="M344.5 43V39.5Q344.5 34.5 348 34.5T351.5 39.5V43" stroke-width="1.9"/>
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

// Consistent 24x24 capability symbols (abstract capability identity; crisp at 20 px)
export const CAPABILITY_ICONS = {
  camera: 'M3 8H7.5L9.5 5H14.5L16.5 8H21V19H3Z M16 13.5A4 4 0 1 0 8 13.5A4 4 0 1 0 16 13.5',
  identity: 'M3 5H21V19H3Z M10.5 10.5A2 2 0 1 0 6.5 10.5A2 2 0 1 0 10.5 10.5 M5.5 16.5Q8.5 13.5 11.5 16.5 M14 10H18.5 M14 14H18.5',
  storage: 'M4 6.5C4 3.5 20 3.5 20 6.5C20 9.5 4 9.5 4 6.5V17.5C4 20.5 20 20.5 20 17.5V6.5 M4 12C4 15 20 15 20 12',
  processing: 'M6 6H18V18H6Z M10 10H14V14H10Z M9 2.5V6 M15 2.5V6 M9 18V21.5 M15 18V21.5 M2.5 9H6 M2.5 15H6 M18 9H21.5 M18 15H21.5',
  printing: 'M7 8V3H17V8 M7 16H3V8H21V16H17 M7 13H17V21H7Z M17.5 10.5H18.5',
  pickup: 'M3 7H21V17H3Z M8.5 7V17 M12 12H18 M15.5 9.5L18 12L15.5 14.5',
  display: 'M3 4H21V16.5H3Z M12 16.5V20.5 M8 20.5H16 M10 8L15 10.5L10 13Z',
  moderation: 'M12 3L20 6.5V12C20 16.5 16.5 19.5 12 21C7.5 19.5 4 16.5 4 12V6.5Z M8.5 12L11 14.5L15.5 9.5',
  coordination: 'M9 3H15V8H9Z M3 16H9V21H3Z M15 16H21V21H15Z M12 8V12 M6 16V12H18V16',
};

// Concrete equipment drawings: 27 bespoke 24x24 icons sharing one stroke and corner language
const CONCRETE_WORLD_ICONS = {
  camera: {
    birthday: 'M4.5 5H19.5V15.5H4.5Z M4.5 15.5L2.5 19.5H21.5L19.5 15.5 M12 7.5H12.1 M14.5 12A2.5 2.5 0 1 0 9.5 12A2.5 2.5 0 1 0 14.5 12',
    festival: 'M3 20V8H8V20 M10 20V8H15V20 M17 20V5H22V20 M19.5 2.5V5 M5.5 12H5.6 M12.5 12H12.6 M19.5 10H19.6 M2 20H22',
    enterprise: 'M3 20V9H7.5V20 M9.75 20V9H14.25V20 M16.5 20V9H21V20 M4 5H20 M12 5V9 M5.25 5V9 M18.75 5V9 M2 20H22',
  },
  identity: {
    birthday: 'M12.5 8A2.5 2.5 0 1 0 7.5 8A2.5 2.5 0 1 0 12.5 8 M5 19Q5 14 10 14Q15 14 15 19 M18 6V12 M16.5 7.5L18 6',
    festival: 'M3 5H8V11H3Z M9.5 5H14.5V11H9.5Z M16 5H21V11H16Z M4 15H20 M7 19H17',
    enterprise: 'M10 10A3.5 3.5 0 1 0 3 10A3.5 3.5 0 1 0 10 10 M10 10H21 M16 10V13.5 M19.5 10V13 M4 18.5H20',
  },
  storage: {
    birthday: 'M3 7.5H21V19.5H3Z M3 7.5V4.5H10L12.5 7.5 M8.5 13.5H15.5',
    festival: 'M4 4H20V20H4Z M4 9.5H20 M4 14.5H20 M10 6.8H14 M10 12H14 M10 17.2H14',
    enterprise: 'M3 5H8.5V19H3Z M9.25 5H14.75V19H9.25Z M15.5 5H21V19H15.5Z M5 9H6.5 M11.25 9H12.75 M17.5 9H19',
  },
  processing: {
    birthday: 'M4 4H20V20H4Z M7.5 7.5H16.5V16.5H7.5Z M9 15L12 11.5L15 15',
    festival: 'M3 4H14.5V15H3Z M12 11.5H21V20H12Z M5.5 12L8.5 8.5L11.5 12',
    enterprise: 'M4 4.5H20V10.5H4Z M4 14H11V20H4Z M13.5 14H20V20H13.5Z M7.5 10.5V14 M16.5 10.5V14',
  },
  printing: {
    birthday: 'M7 7.5V3.5H17V7.5 M4 7.5H20V15H4Z M7.5 13H16.5V20.5H7.5Z M10 16.8H14',
    festival: 'M3 8.5H17.5V15.5H3Z M6 8.5V4.5H14.5V8.5 M6 13.5H12.5V20H6Z M19.5 11H21.5 M19.5 15H21.5 M19.5 19H21.5',
    enterprise: 'M7.5 3.5H16.5V9.5H7.5Z M3 14.5H10V20.5H3Z M14 14.5H21V20.5H14Z M12 9.5V12 M6.5 14.5V12H17.5V14.5',
  },
  pickup: {
    birthday: 'M12 3.5V15 M8.5 11.5L12 15L15.5 11.5 M4.5 17V20H19.5V17',
    festival: 'M3 7H21V17H3Z M8.5 7V17 M15.5 12A1.5 1.5 0 1 0 12.5 12A1.5 1.5 0 1 0 15.5 12 M17.5 12H18.5',
    enterprise: 'M6 14.5A3.5 3.5 0 0 1 6.5 7.5A5 5 0 0 1 16.5 8A3.5 3.5 0 0 1 17.5 14.5H6Z M12 14.5V20.5 M9.5 18L12 20.5L14.5 18',
  },
  display: {
    birthday: 'M3 5H21 M4.5 8H10.5V13.5H4.5Z M13.5 8H19.5V13.5H13.5Z M8.5 15.5H15.5V20.5H8.5Z',
    festival: 'M3 4.5H21V15H3Z M6.5 15V20 M17.5 15V20 M14 9.5A2 2 0 1 0 10 9.5A2 2 0 1 0 14 9.5 M8.5 14.5Q12 11.5 15.5 14.5',
    enterprise: 'M3 4.5H21V17.5H3Z M7.5 14V11 M12 14V8 M16.5 14V9.5 M8 20.5H16',
  },
  moderation: {
    birthday: 'M11.5 8A2.5 2.5 0 1 0 6.5 8A2.5 2.5 0 1 0 11.5 8 M4 19Q4 14 9 14Q14 14 14 19 M15.5 10.5L17.5 12.5L21 8.5',
    festival: 'M3 5.5H14.5V16.5H3Z M6.5 11L9 13.5L12.5 9 M18.5 5.5V19 M16 19H21',
    enterprise: 'M3 6H21V18H3Z M7 12L9.5 14.5L13.5 9.5 M16 10H18.5 M16 14H18.5',
  },
  coordination: {
    birthday: 'M7.5 4H16.5V12.5H7.5Z M12 12.5V19 M5 19H19',
    festival: 'M3 4H7.5V8.5H3Z M9.75 4H14.25V8.5H9.75Z M16.5 4H21V8.5H16.5Z M5.25 8.5V12H18.75V8.5 M12 12V15.5 M8 15.5H16V20.5H8Z',
    enterprise: 'M4 4H20V9H4Z M3 15H8V20H3Z M9.5 15H14.5V20H9.5Z M16 15H21V20H16Z M5.5 9V15 M12 9V15 M18.5 9V15',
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
