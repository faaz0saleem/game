/**
 * Original locations as layered SVG planes in a 480×400 stage space.
 * Each room returns back / mid-behind / mid-front / front plane markup plus
 * named marks (where people stand) and hotspots (camera targets).
 */
import type { LightId, RoomId } from '../../engine/types';

export interface Mark { x: number; y: number; s: number; z: 'behind' | 'front' }
export interface RoomArt {
  back: string;
  midBehind: string;
  midFront: string;
  front: string;
  marks: Record<string, Mark>;
  hotspots: Record<string, { x: number; y: number }>;
  /** Per-room tint over everything for time of day. */
  tint: { color: string; opacity: number; blend: string };
}

export interface RoomState { light: LightId; props: Set<string>; starLit: boolean }

const W = 480, H = 400;

function sky(light: LightId): [string, string] {
  switch (light) {
    case 'morning': return ['#f6d9a8', '#a9c6dc'];
    case 'noon': return ['#dfe9f0', '#9fbfd8'];
    case 'afternoon': return ['#e9dcc4', '#9eb5c9'];
    case 'dusk': return ['#e8a978', '#4f5d8a'];
    case 'evening': return ['#3d4d7a', '#1b2547'];
    case 'night': return ['#25335f', '#0f1733'];
    case 'night2026': return ['#2b3346', '#121722'];
  }
}

function tintFor(light: LightId): RoomArt['tint'] {
  switch (light) {
    case 'morning': return { color: '#ffd9a0', opacity: 0.16, blend: 'soft-light' };
    case 'noon': return { color: '#fff4dc', opacity: 0.06, blend: 'soft-light' };
    case 'afternoon': return { color: '#f3d7a8', opacity: 0.12, blend: 'soft-light' };
    case 'dusk': return { color: '#c9806a', opacity: 0.18, blend: 'multiply' };
    case 'evening': return { color: '#6a5a8a', opacity: 0.22, blend: 'multiply' };
    case 'night': return { color: '#28356a', opacity: 0.34, blend: 'multiply' };
    case 'night2026': return { color: '#22324a', opacity: 0.42, blend: 'multiply' };
  }
}

const isDark = (l: LightId) => l === 'evening' || l === 'night' || l === 'night2026';

function windowPane(x: number, y: number, w: number, h: number, light: LightId, id: string, extra = ''): string {
  const [a, b] = sky(light);
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></linearGradient></defs>` +
    `<rect x="${x - 6}" y="${y - 6}" width="${w + 12}" height="${h + 12}" rx="3" fill="#f4efe4"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id})"/>${extra}` +
    `<path d="M${x + w / 2} ${y} V${y + h} M${x} ${y + h / 2} H${x + w}" stroke="#f4efe4" stroke-width="5"/>` +
    `<rect x="${x - 10}" y="${y + h + 4}" width="${w + 20}" height="7" rx="2" fill="#e6dfd0"/>`;
}

function lightShaft(points: string, light: LightId, id: string): string {
  if (isDark(light)) return '';
  const strength = light === 'morning' ? 0.5 : light === 'noon' ? 0.28 : 0.36;
  const col = light === 'morning' ? '#fff0c8' : '#fff7e6';
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="${col}" stop-opacity="${strength}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>` +
    `<polygon class="shaft" points="${points}" fill="url(#${id})" style="mix-blend-mode:screen"/>`;
}

function lampPool(x: number, y: number, rx: number, ry: number, id: string, light: LightId): string {
  if (!isDark(light)) return '';
  return `<defs><radialGradient id="${id}"><stop offset="0" stop-color="#ffd690" stop-opacity="0.55"/><stop offset="1" stop-color="#ffd690" stop-opacity="0"/></radialGradient></defs>` +
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${id})" style="mix-blend-mode:screen"/>`;
}

const paper = (x: number, y: number, rot = 0, w = 22, h = 28) =>
  `<g transform="translate(${x} ${y}) rotate(${rot})"><rect width="${w}" height="${h}" fill="#f8f4ea" stroke="#d4ccb8" stroke-width="0.8"/><path d="M3 6 H${w - 4} M3 11 H${w - 6} M3 16 H${w - 3} M3 21 H${w - 8}" stroke="#8e9ab3" stroke-width="0.9"/></g>`;

// ---------------------------------------------------------------------------
// Bedroom
// ---------------------------------------------------------------------------
function bedroom(st: RoomState): RoomArt {
  const L = st.light;
  const wallStripe = `<defs><pattern id="stripe" width="22" height="10" patternUnits="userSpaceOnUse"><rect width="22" height="10" fill="#efe2c8"/><rect width="2" height="10" fill="#e6d6b8"/></pattern></defs>`;
  const night = isDark(L);
  const snowflake = `<g stroke="#fff" stroke-width="1.6" opacity="0.85" transform="translate(140 102)"><path d="M0 -9 V9 M-8 -4.5 L8 4.5 M-8 4.5 L8 -4.5"/></g>`;
  const back = wallStripe +
    `<rect width="380" height="282" fill="url(#stripe)"/>` +
    `<polygon points="380,0 480,0 480,400 380,282" fill="#dfcdac"/>` +
    `<polygon points="0,282 380,282 480,400 0,400" fill="#b98a5e"/>` +
    `<g stroke="#a47750" stroke-width="1.4" opacity="0.7">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<path d="M${i * 60} 282 L${i * 75 - 40} 400"/>`).join('')}<path d="M0 320 H418"/><path d="M0 362 H452"/></g>` +
    `<rect y="272" width="380" height="10" fill="#e9dcc2"/><polygon points="380,272 480,388 480,400 380,282" fill="#d8c6a4"/>` +
    `<rect y="282" width="380" height="18" fill="url(#aoDown)"/><rect y="236" width="380" height="36" fill="url(#aoUp)"/><rect x="364" width="16" height="282" fill="url(#aoSide)"/>` +
    `<ellipse cx="326" cy="284" rx="56" ry="7" fill="url(#floorShadow)"/>` +
    windowPane(62, 70, 104, 120, L, 'bedSky', night ? `<g fill="#fff" opacity="0.8"><circle cx="80" cy="90" r="1"/><circle cx="130" cy="84" r="1.2"/><circle cx="150" cy="120" r="0.9"/></g>` : snowflake) +
    `<path d="M50 60 Q60 140 48 200 L36 200 Q44 130 38 60 Z" fill="#5f7fae"/><path d="M178 60 Q168 140 180 200 L192 200 Q184 130 190 60 Z" fill="#5f7fae"/>` +
    `<rect x="34" y="54" width="160" height="8" rx="3" fill="#8a6a4a"/>` +
    // poster: original rocket over a ringed planet
    `<g transform="translate(206 58)"><rect width="58" height="80" fill="#24345e"/><circle cx="36" cy="54" r="14" fill="#d9a35a"/><ellipse cx="36" cy="54" rx="22" ry="5" fill="none" stroke="#f0d7a0" stroke-width="2"/><path d="M16 46 L22 18 L28 46 Z" fill="#e8e3d8"/><path d="M18 46 l-4 8 h16 l-4 -8z" fill="#c4513e"/><circle cx="22" cy="30" r="2.4" fill="#5f7fae"/></g>` +
    // wardrobe with mirror
    `<g><rect x="282" y="96" width="86" height="184" fill="#a4774f"/><rect x="286" y="100" width="78" height="176" fill="#b6875c"/>` +
    `<rect x="296" y="114" width="58" height="140" rx="4" fill="#cfd8de"/><rect x="296" y="114" width="58" height="140" rx="4" fill="url(#mirrorSheen)"/>` +
    `<g class="reflection" opacity="0.75" transform="translate(326 214) scale(0.42)"></g>` +
    `<circle cx="358" cy="190" r="2.6" fill="#e3c17a"/></g>` +
    `<defs><linearGradient id="mirrorSheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.55"/><stop offset="0.4" stop-color="#fff" stop-opacity="0.05"/><stop offset="0.6" stop-color="#fff" stop-opacity="0.25"/><stop offset="1" stop-color="#9fb0bd" stop-opacity="0.3"/></linearGradient></defs>` +
    // door on the right wall
    `<g class="door"><polygon points="412,118 466,96 466,356 412,312" fill="#efe6d4"/><polygon points="418,126 460,108 460,346 418,306" fill="#f7f0e2"/><circle cx="452" cy="232" r="3" fill="#c9a24e"/></g>` +
    lightShaft('70,198 166,198 330,372 150,392', L, 'bedShaft') +
    `<ellipse cx="250" cy="352" rx="112" ry="26" fill="#7c5f8f" opacity="0.55"/>`;

  const desk = `<g><ellipse cx="120" cy="298" rx="88" ry="8" fill="url(#floorShadow)"/><rect x="46" y="232" width="150" height="10" rx="2" fill="#8d6646"/><rect x="52" y="242" width="10" height="56" fill="#76543a"/><rect x="180" y="242" width="10" height="56" fill="#76543a"/><rect x="120" y="242" width="60" height="26" fill="#9a7250"/><circle cx="150" cy="255" r="2" fill="#e3c17a"/>` +
    (st.props.has('worksheet') || st.props.has('cash') ? paper(78, 214, -8) : '') +
    (st.props.has('cash') ? `<g transform="translate(112 222)"><rect width="22" height="10" rx="1" fill="#9fbf8f" stroke="#6f8f63" stroke-width="0.8"/><rect x="6" y="-4" width="22" height="10" rx="1" fill="#a9c79a" stroke="#6f8f63" stroke-width="0.8"/><circle cx="17" cy="1" r="2.4" fill="none" stroke="#5f7f55" stroke-width="0.8"/></g><rect x="150" y="212" width="16" height="20" rx="3" fill="#7a8fa6"/>` : '') +
    (st.props.has('flashlight') ? `<rect x="150" y="222" width="20" height="7" rx="3" fill="#c4513e"/><path d="M170 225 L230 205 L230 245 Z" fill="#fff3c0" opacity="0.4"/>` : '') +
    `<path d="M176 232 l-6 -26 l14 -6" fill="none" stroke="#3b3b44" stroke-width="2.4"/><path d="M178 198 l14 -4 l2 12 z" fill="#d9a35a"/>` +
    `</g>`;
  const midBehindDesk = desk;
  const bedFront = `<g class="bed"><ellipse cx="96" cy="386" rx="130" ry="12" fill="url(#floorShadow)"/><rect x="-30" y="282" width="40" height="70" fill="#6e4d33"/><rect x="-20" y="300" width="220" height="56" rx="10" fill="#f2ead8"/>` +
    `<g>${[0, 1, 2, 3, 4].map((i) => `<rect x="${30 + i * 34}" y="304" width="34" height="50" fill="${['#c4513e', '#d9a35a', '#5f7fae', '#7b9a6a', '#c98f7a'][i]}" opacity="0.9"/>`).join('')}</g>` +
    `<rect x="-20" y="300" width="56" height="28" rx="10" fill="#fbf7ee"/>` +
    `<rect x="-20" y="352" width="220" height="16" fill="#6e4d33"/><rect x="186" y="340" width="14" height="48" fill="#5d4029"/></g>`;
  const midBehind = midBehindDesk + bedFront;
  const midFront = '';
  const front = `<g filter="url(#dof)" opacity="0.92"><rect x="420" y="330" width="80" height="80" rx="6" fill="#3f5a7a"/><rect x="426" y="324" width="70" height="10" rx="3" fill="#4d6a8c"/></g>`;
  return {
    back, midBehind, midFront, front,
    marks: {
      bed: { x: 112, y: 348, s: 1.02, z: 'front' },
      'bed-side': { x: 196, y: 352, s: 0.98, z: 'front' },
      mirror: { x: 262, y: 332, s: 0.95, z: 'behind' },
      doorway: { x: 432, y: 338, s: 0.98, z: 'behind' },
      desk: { x: 214, y: 330, s: 0.95, z: 'behind' },
      center: { x: 262, y: 360, s: 1.03, z: 'behind' },
    },
    hotspots: { mirror: { x: 300, y: 236 }, window: { x: 114, y: 130 }, door: { x: 440, y: 230 } },
    tint: tintFor(L),
  };
}

// ---------------------------------------------------------------------------
// Kitchen with the family PC
// ---------------------------------------------------------------------------
function kitchen(st: RoomState): RoomArt {
  const L = st.light;
  const dark = isDark(L);
  const calendar = `<g transform="translate(326 126)"><rect width="34" height="44" fill="#fbf8f0" stroke="#c8bfa8" stroke-width="0.8"/><rect width="34" height="16" fill="#7b9a6a"/><path d="M4 6 q6 -6 12 0 q6 -6 12 0" stroke="#e8e0c8" stroke-width="1.4" fill="none"/>` +
    `<g fill="#9aa3b5">${Array.from({ length: 20 }, (_, i) => `<rect x="${3 + (i % 5) * 6}" y="${20 + Math.floor(i / 5) * 5.5}" width="4" height="3"/>`).join('')}</g><circle cx="${3 + 2 * 6 + 2}" cy="${20 + 0 * 5.5 + 1.5}" r="3.2" fill="none" stroke="#c4513e" stroke-width="1"/></g>`;
  const back =
    `<rect width="392" height="286" fill="#ecd8a6"/>` +
    `<polygon points="392,0 480,0 480,400 392,286" fill="#dcc48f"/>` +
    `<polygon points="0,286 392,286 480,400 0,400" fill="#c9b591"/>` +
    `<g opacity="0.35" stroke="#a8946f" stroke-width="1">${Array.from({ length: 9 }, (_, i) => `<path d="M${i * 52} 286 L${i * 62 - 20} 400"/>`).join('')}${[310, 340, 372].map((y) => `<path d="M0 ${y} H${392 + (y - 286) * 0.77}"/>`).join('')}</g>` +
    `<rect y="286" width="392" height="16" fill="url(#aoDown)"/><rect y="250" width="392" height="36" fill="url(#aoUp)"/><rect x="376" width="16" height="286" fill="url(#aoSide)"/>` +
    `<ellipse cx="352" cy="290" rx="44" ry="6" fill="url(#floorShadow)"/><ellipse cx="225" cy="291" rx="100" ry="6" fill="url(#floorShadow)"/><ellipse cx="70" cy="291" rx="64" ry="6" fill="url(#floorShadow)"/>` +
    // upper cabinets
    `<g fill="#b98a5e"><rect x="134" y="36" width="44" height="66" rx="2"/><rect x="270" y="36" width="40" height="66" rx="2"/></g><g fill="#e3c17a"><circle cx="172" cy="94" r="2"/><circle cx="276" cy="94" r="2"/></g>` +
    windowPane(188, 70, 70, 74, L, 'kitSky') +
    `<path d="M182 64 h82 v14 q-41 10 -82 0 z" fill="#c4513e" opacity="0.85"/>` +
    // counter + sink
    `<rect x="132" y="216" width="186" height="10" fill="#e8e2d6"/><rect x="134" y="226" width="182" height="62" fill="#a77b52"/>` +
    `<g stroke="#8d6646" stroke-width="1.4"><path d="M196 226 V288 M256 226 V288"/></g><rect x="200" y="212" width="40" height="6" rx="2" fill="#b9c2c9"/><path d="M220 212 v-14 h10" stroke="#9aa5ad" stroke-width="3" fill="none"/>` +
    (st.props.has('radio') ? `<g class="radio" transform="translate(140 196)"><rect width="34" height="20" rx="3" fill="#8a4b32" stroke="#5a2f1f" stroke-width="1"/><circle cx="10" cy="10" r="6.5" fill="#d9c8a4"/><g stroke="#8a7a5c" stroke-width="0.8">${[-4, -2, 0, 2, 4].map((d) => `<path d="M${10 + d} 4 V16"/>`).join('')}</g><rect x="20" y="5" width="10" height="4" rx="1" fill="#f2e2b0"/><circle cx="25" cy="14" r="2.4" fill="#3a2a20"/><path d="M28 0 L36 -14" stroke="#9aa5ad" stroke-width="1.2"/></g>` : '') +
    // fridge
    `<g><rect x="320" y="76" width="64" height="210" rx="6" fill="#efeee9"/><rect x="320" y="150" width="64" height="3" fill="#cfcdc4"/><rect x="374" y="96" width="4" height="40" rx="2" fill="#bdbab1"/><rect x="374" y="164" width="4" height="56" rx="2" fill="#bdbab1"/>${calendar}<circle cx="370" cy="200" r="4" fill="#c4513e"/><rect x="330" y="186" width="22" height="16" fill="#f5e7c4" transform="rotate(-6 340 194)"/></g>` +
    // PC nook (left)
    `<g><rect x="16" y="226" width="112" height="9" rx="2" fill="#8d6646"/><rect x="22" y="235" width="8" height="54" fill="#76543a"/><rect x="114" y="235" width="8" height="54" fill="#76543a"/>` +
    `<g class="monitor"><rect x="34" y="158" width="78" height="58" rx="4" fill="#2b2f38"/><rect x="39" y="163" width="68" height="46" fill="${dark ? '#bcd3f0' : '#d8e6f4'}"/>` +
    `<rect x="39" y="163" width="68" height="7" fill="#3c5a86"/><rect x="43" y="174" width="34" height="3" fill="#7a8796"/><rect x="43" y="180" width="56" height="2" fill="#9aa5b2"/><rect x="43" y="185" width="48" height="2" fill="#9aa5b2"/><polyline points="45,204 58,198 72,200 86,193 100,196" fill="none" stroke="#d9a35a" stroke-width="1.6"/>` +
    `<rect x="66" y="216" width="14" height="8" fill="#3a3f4a"/><rect x="56" y="222" width="34" height="4" rx="1" fill="#3a3f4a"/></g>` +
    `<rect x="98" y="194" width="22" height="32" rx="2" fill="#d4d0c6"/><rect x="40" y="226" width="44" height="4" rx="1" fill="#e6e2d8"/>` +
    `<g class="printer"><rect x="2" y="208" width="34" height="18" rx="3" fill="#cfcbc1"/><rect x="6" y="204" width="26" height="5" fill="#b9b5ab"/>${st.props.has('star-map') ? `<rect class="printout" x="8" y="196" width="22" height="12" fill="#1f2b52"/><g fill="#fff"><circle cx="14" cy="200" r="0.8"/><circle cx="22" cy="202" r="0.8"/><circle cx="26" cy="199" r="0.8"/></g>` : ''}</g></g>` +
    // wall phone on right wall
    `<g class="wallphone"><polygon points="430,180 446,174 446,206 430,212" fill="#e8e4da"/><rect x="433" y="182" width="9" height="20" rx="2" fill="#c9c4b8"/></g>` +
    `<g><polygon points="402,128 462,104 462,360 402,306" fill="#d0b479"/><polygon points="408,136 456,116 456,350 408,302" fill="#a88a58" opacity="0.5"/></g>` +
    lightShaft('190,148 258,148 372,330 230,350', L, 'kitShaft') +
    lampPool(260, 330, 170, 60, 'kitLamp', L);

  // Pendant lamp (front of back wall)
  const pendant = `<path d="M262 0 V48" stroke="#3a3a3a" stroke-width="1.5"/><path d="M244 64 Q262 40 280 64 Z" fill="#3c5a86"/>${dark ? `<ellipse cx="262" cy="66" rx="14" ry="4" fill="#ffe0a0"/>` : ''}`;
  const tableTop = `<g class="table"><ellipse cx="270" cy="394" rx="132" ry="11" fill="url(#floorShadow)"/><polygon points="166,318 372,318 388,346 150,346" fill="#a46e43"/><polygon points="150,346 388,346 388,354 150,354" fill="#7d5233"/>` +
    `<rect x="158" y="354" width="9" height="40" fill="#6b4529"/><rect x="372" y="354" width="9" height="40" fill="#6b4529"/>` +
    (st.props.has('table-wobble') ? `<rect x="372" y="392" width="12" height="4" fill="#c9b18a"/>` : '') +
    (st.props.has('worksheet') ? paper(232, 322, 78, 18, 24) : '') +
    (st.props.has('invoices') || st.props.has('folded-invoice') ? `${paper(318, 322, 82, 16, 22)}${paper(326, 320, 74, 16, 22)}` : '') +
    (st.props.has('mug') ? `<g transform="translate(344 316)"><rect width="12" height="12" rx="2" fill="#c4513e"/><path d="M12 3 q5 1 0 7" stroke="#c4513e" stroke-width="2" fill="none"/></g>` : '') +
    (st.props.has('sandwich') ? `<g transform="translate(276 322)"><ellipse cx="10" cy="8" rx="14" ry="5" fill="#f2efe8"/><path d="M0 6 Q10 -2 20 6 Z" fill="#e3b46a"/></g>` : '') +
    (st.props.has('soup') ? `<g transform="translate(278 320)"><ellipse cx="9" cy="8" rx="12" ry="4.5" fill="#f2efe8"/><ellipse cx="9" cy="7" rx="8" ry="2.5" fill="#c4513e"/></g>` : '') +
    (st.props.has('checkbook') ? `<rect x="250" y="324" width="28" height="14" rx="1" fill="#2f6f6a" transform="rotate(-6 264 330)"/>` : '') +
    (st.props.has('newspaper') ? `<g transform="translate(330 320) rotate(8)"><rect width="30" height="18" fill="#eeeae0"/><path d="M3 4 H27 M3 8 H22 M3 12 H25" stroke="#8e8a80" stroke-width="1.2"/></g>` : '') +
    (st.props.has('cash') ? `<g transform="translate(196 326)"><rect width="20" height="9" rx="1" fill="#9fbf8f" stroke="#6f8f63" stroke-width="0.7"/><rect x="5" y="-3" width="20" height="9" rx="1" fill="#a9c79a" stroke="#6f8f63" stroke-width="0.7"/></g>` : '') +
    (st.props.has('star-map') ? `<g transform="translate(206 322) rotate(-4)"><rect width="34" height="22" fill="#1f2b52"/><g fill="#fff"><circle cx="8" cy="6" r="1"/><circle cx="14" cy="10" r="1"/><circle cx="17" cy="11" r="1"/><circle cx="20" cy="12" r="1"/><circle cx="26" cy="17" r="1"/></g></g>` : '') +
    (st.props.has('markers') ? `<g transform="translate(250 328)"><rect width="16" height="3" rx="1" fill="#c4513e"/><rect y="5" width="16" height="3" rx="1" fill="#5f7fae"/><rect x="2" y="10" width="16" height="3" rx="1" fill="#7b9a6a"/></g>` : '') +
    (st.props.has('brace-sketch') ? paper(296, 322, 60, 18, 24) : '') +
    `</g>`;
  const chairBack = `<g opacity="0.95"><rect x="250" y="276" width="44" height="6" rx="2" fill="#8d6646"/><rect x="254" y="282" width="5" height="34" fill="#7d5a3c"/><rect x="286" y="282" width="5" height="34" fill="#7d5a3c"/></g>`;
  const front = `<g filter="url(#dof)"><ellipse cx="40" cy="410" rx="70" ry="30" fill="#5c7d55"/><path d="M20 400 q-6 -40 14 -60 q4 30 6 60 z M44 400 q4 -50 26 -64 q-6 40 -10 64 z" fill="#4c6f48"/><rect x="10" y="380" width="60" height="30" rx="4" fill="#b55f42"/></g>`;
  return {
    back: back + pendant,
    midBehind: chairBack,
    midFront: tableTop,
    front,
    marks: {
      'table-near': { x: 132, y: 380, s: 1.0, z: 'front' },
      'table-far': { x: 404, y: 376, s: 0.98, z: 'front' },
      'table-side': { x: 292, y: 322, s: 0.86, z: 'behind' },
      counter: { x: 212, y: 296, s: 0.82, z: 'behind' },
      pc: { x: 96, y: 352, s: 0.95, z: 'front' },
      'pc-side': { x: 168, y: 356, s: 0.95, z: 'front' },
      phone: { x: 420, y: 352, s: 0.95, z: 'front' },
      doorway: { x: 432, y: 330, s: 0.9, z: 'behind' },
    },
    hotspots: { monitor: { x: 73, y: 188 }, calendar: { x: 343, y: 150 }, phone: { x: 420, y: 230 }, 'table-far': { x: 370, y: 336 }, window: { x: 223, y: 107 } },
    tint: tintFor(L),
  };
}

// ---------------------------------------------------------------------------
// Front porch (with the porch star) — the neighbor's porch sits behind
// ---------------------------------------------------------------------------
function star(x: number, y: number, r: number, lit: boolean): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    pts.push(`${(x + rr * Math.cos(a)).toFixed(1)},${(y + rr * Math.sin(a)).toFixed(1)}`);
  }
  const bulbs = pts.filter((_, i) => i % 2 === 0).map((p) => { const [bx, by] = p.split(','); return `<circle cx="${bx}" cy="${by}" r="2.2"/>`; }).join('');
  return `<g class="porch-star ${lit ? 'lit' : 'dark'}">` +
    (lit ? `<circle class="star-glow" cx="${x}" cy="${y}" r="${r * 2.2}" fill="url(#starGlow)"/>` : '') +
    `<polygon points="${pts.join(' ')}" fill="${lit ? '#ffe7a6' : '#6d6a62'}" stroke="${lit ? '#fff4cf' : '#4f4c46'}" stroke-width="2"/>` +
    `<g fill="${lit ? '#fffbe8' : '#55524c'}">${bulbs}</g></g>`;
}

function porch(st: RoomState): RoomArt {
  const L = st.light;
  const dark = isDark(L);
  const [s1, s2] = sky(L);
  const stars = dark ? `<g fill="#fff">${[[40, 30], [120, 18], [200, 44], [300, 22], [420, 36], [460, 70], [360, 60], [250, 12]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.1" opacity="0.85"/>`).join('')}</g>` : '';
  const back =
    `<defs><linearGradient id="porchSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s2}"/><stop offset="1" stop-color="${s1}"/></linearGradient>` +
    `<radialGradient id="starGlow"><stop offset="0" stop-color="#ffe7a6" stop-opacity="0.75"/><stop offset="1" stop-color="#ffe7a6" stop-opacity="0"/></radialGradient></defs>` +
    `<rect width="${W}" height="${H}" fill="url(#porchSky)"/>${stars}` +
    // far tree + neighbor house (Mrs. Vega)
    `<path d="M300 300 L300 120 M300 180 L270 140 M300 160 L336 116 M300 210 L340 176" stroke="#3a3530" stroke-width="5" opacity="0.6" fill="none"/>` +
    `<g><polygon points="330,140 410,96 490,140" fill="#6d4b3e"/><rect x="340" y="140" width="150" height="160" fill="#b9a58a"/>` +
    `<rect x="356" y="170" width="34" height="40" fill="${dark ? '#f2c66d' : '#c9d6e0'}"/><rect x="420" y="200" width="28" height="100" fill="#7a5a44"/>` +
    `<rect x="340" y="270" width="150" height="8" fill="#8d7a62"/><path d="M340 266 ${Array.from({ length: 12 }, (_, i) => `Q${346 + i * 12} ${272} ${352 + i * 12} 266`).join(' ')}" stroke="#2f2a26" stroke-width="1" fill="none"/>` +
    `${Array.from({ length: 12 }, (_, i) => `<circle cx="${346 + i * 12}" cy="270" r="1.8" fill="${['#e86a5a', '#f2c66d', '#7fc28a', '#7fa8e0'][i % 4]}" opacity="${dark ? 1 : 0.7}"/>`).join('')}</g>` +
    // lawn with snow
    `<rect y="300" width="${W}" height="100" fill="${dark ? '#2e3a35' : '#6f8a5c'}"/><path d="M0 330 Q80 318 160 334 T330 330 T480 326 V400 H0 Z" fill="${dark ? '#c9d2e6' : '#f1f4f6'}" opacity="0.85"/>` +
    `<rect y="372" width="${W}" height="28" fill="${dark ? '#545a68' : '#b8b4ac'}"/>`;
  const house = `<g><rect x="-10" y="40" width="330" height="262" fill="#9fb3c6"/>` +
    `<g stroke="#8aa0b4" stroke-width="1.2">${Array.from({ length: 22 }, (_, i) => `<path d="M-10 ${52 + i * 12} H320"/>`).join('')}</g>` +
    `<rect x="64" y="168" width="64" height="134" fill="#3f5a7a"/><rect x="70" y="174" width="52" height="128" fill="#4d6a8c"/><circle cx="112" cy="240" r="3" fill="#e3c17a"/>` +
    `<rect x="160" y="150" width="70" height="64" fill="${dark ? '#f2c66d' : '#d8e3ea'}"/><path d="M195 150 V214 M160 182 H230" stroke="#f4efe4" stroke-width="4"/><rect x="154" y="144" width="82" height="76" fill="none" stroke="#f4efe4" stroke-width="6"/>` +
    `<polygon points="-20,120 160,40 340,120 320,128 160,56 0,128" fill="#5c4038"/>` +
    `<rect x="-10" y="120" width="330" height="10" fill="#e9e2d2"/><rect x="40" y="128" width="10" height="176" fill="#f4efe4"/><rect x="280" y="128" width="10" height="176" fill="#f4efe4"/>` +
    (dark ? `<circle cx="140" cy="186" r="5" fill="#ffe2a0"/><ellipse cx="140" cy="250" rx="70" ry="80" fill="url(#starGlow)" opacity="0.35"/>` : `<circle cx="140" cy="186" r="5" fill="#e8e2d2"/>`) +
    `<rect x="-10" y="300" width="330" height="12" fill="#8a6f58"/><rect x="-10" y="312" width="330" height="6" fill="#6e5643"/>` +
    `<g class="planter"><rect x="246" y="286" width="30" height="18" rx="3" fill="#a1563d"/><path d="M250 288 q4 -16 10 -2 q4 -18 10 0" fill="#3f6b48"/>${st.props.has('tape') || st.props.has('porch-star') ? `<rect x="276" y="296" width="8" height="6" rx="1" fill="#e8e4da"/>` : ''}</g>` +
    `</g>`;
  const steps = `<g><rect x="168" y="318" width="80" height="12" fill="#9b8169"/><rect x="160" y="330" width="96" height="12" fill="#8a7059"/><rect x="152" y="342" width="112" height="12" fill="#7a624d"/></g>`;
  const railing = `<g><rect x="0" y="252" width="160" height="8" fill="#f4efe4"/><rect x="256" y="252" width="64" height="8" fill="#f4efe4"/>` +
    `<g fill="#f4efe4">${Array.from({ length: 10 }, (_, i) => `<rect x="${6 + i * 16}" y="260" width="5" height="40"/>`).join('')}${Array.from({ length: 4 }, (_, i) => `<rect x="${262 + i * 16}" y="260" width="5" height="40"/>`).join('')}</g>` +
    `<rect x="300" y="236" width="10" height="66" fill="#f4efe4"/></g>`;
  const starArt = star(305, 214, 22, st.starLit) +
    (st.props.has('lights-tangle') ? `<g transform="translate(200 300)"><ellipse cx="0" cy="0" rx="16" ry="9" fill="#2f5a3a"/><g fill="#e86a5a"><circle cx="-8" cy="-2" r="2"/><circle cx="6" cy="3" r="2"/></g><g fill="#f2c66d"><circle cx="2" cy="-4" r="2"/></g><rect x="-22" y="4" width="20" height="12" fill="#c9a874"/></g>` : '') +
    (st.props.has('rake') ? `<path d="M380 400 L430 300" stroke="#8d6646" stroke-width="3"/><path d="M418 296 h24" stroke="#555" stroke-width="3"/>` : '');
  return {
    back: back + house,
    midBehind: railing + starArt,
    midFront: steps,
    front: `<g filter="url(#dof)" opacity="0.9"><circle cx="20" cy="380" r="40" fill="#2f4a36"/><circle cx="60" cy="400" r="34" fill="#355540"/></g>`,
    marks: {
      door: { x: 96, y: 312, s: 0.86, z: 'behind' },
      rail: { x: 236, y: 312, s: 0.86, z: 'behind' },
      steps: { x: 206, y: 366, s: 0.98, z: 'front' },
      yard: { x: 150, y: 392, s: 1.04, z: 'front' },
      walk: { x: 330, y: 384, s: 1.0, z: 'front' },
      'vega-porch': { x: 408, y: 282, s: 0.55, z: 'behind' },
    },
    hotspots: { star: { x: 300, y: 222 }, door: { x: 96, y: 240 }, house: { x: 410, y: 200 } },
    tint: tintFor(L),
  };
}

// ---------------------------------------------------------------------------
// Street (afternoon walk)
// ---------------------------------------------------------------------------
function street(st: RoomState): RoomArt {
  const L = st.light;
  const [s1, s2] = sky(L);
  const house = (x: number, w: number, c: string, roof: string) =>
    `<g><polygon points="${x - 8},150 ${x + w / 2},96 ${x + w + 8},150" fill="${roof}"/><rect x="${x}" y="150" width="${w}" height="120" fill="${c}"/><rect x="${x + 14}" y="176" width="26" height="30" fill="#d8e3ea"/><rect x="${x + w - 40}" y="206" width="24" height="64" fill="#6e5643"/></g>`;
  const back = `<defs><linearGradient id="stSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s2}"/><stop offset="1" stop-color="${s1}"/></linearGradient></defs>` +
    `<rect width="${W}" height="${H}" fill="url(#stSky)"/>` +
    `<ellipse cx="380" cy="80" rx="80" ry="22" fill="#fff" opacity="0.5"/><ellipse cx="120" cy="60" rx="70" ry="18" fill="#fff" opacity="0.45"/>` +
    house(-20, 130, '#c9b48e', '#6d4b3e') + house(150, 120, '#9fb3c6', '#4f4038') + house(310, 150, '#c99f8a', '#5c4038') +
    `<path d="M140 270 L140 120 M140 170 L110 136 M140 150 L170 110" stroke="#4a403a" stroke-width="6" fill="none"/>` +
    `<rect y="270" width="${W}" height="40" fill="#7f9a68"/><path d="M0 288 Q120 280 240 290 T480 284 V310 H0 Z" fill="#eef2f4" opacity="0.8"/>` +
    `<rect y="310" width="${W}" height="62" fill="#c8c4bc"/><g stroke="#b0aca4" stroke-width="2">${Array.from({ length: 8 }, (_, i) => `<path d="M${i * 66} 310 L${i * 70 - 20} 372"/>`).join('')}</g>` +
    `<rect y="372" width="${W}" height="8" fill="#9e9a92"/><rect y="380" width="${W}" height="20" fill="#5a5f6a"/>` +
    lightShaft('0,0 200,0 380,372 120,372', L, 'stShaft');
  const props = st.props.has('star-map') ? `<g transform="translate(222 268) rotate(-6)"><rect width="40" height="28" fill="#1f2b52" stroke="#f4efe4" stroke-width="1.4"/><g fill="#fff"><circle cx="10" cy="8" r="1.2"/><circle cx="17" cy="13" r="1.2"/><circle cx="21" cy="14" r="1.2"/><circle cx="25" cy="15" r="1.2"/><circle cx="32" cy="22" r="1.2"/></g></g>` : '';
  return {
    back, midBehind: '', midFront: props,
    front: `<g filter="url(#dof)" opacity="0.9"><rect x="430" y="300" width="14" height="110" fill="#3a3f4a"/><circle cx="437" cy="300" r="10" fill="#c4513e"/></g>`,
    marks: { left: { x: 196, y: 366, s: 1.02, z: 'front' }, right: { x: 286, y: 366, s: 1.02, z: 'front' }, center: { x: 240, y: 366, s: 1.02, z: 'front' } },
    hotspots: { sky: { x: 240, y: 120 } },
    tint: tintFor(L),
  };
}

// ---------------------------------------------------------------------------
// Back step under Orion
// ---------------------------------------------------------------------------
function backstep(st: RoomState): RoomArt {
  const L = st.light;
  const [s1, s2] = sky(L);
  const orion = `<g class="orion" fill="#fff">` +
    [[300, 60, 2.4, '#ffcf9a'], [372, 74, 1.8], [324, 112, 1.6], [338, 116, 1.6], [352, 120, 1.6], [312, 160, 1.8], [384, 168, 2.4, '#cfe0ff']]
      .map(([x, y, r, col]) => `<circle cx="${x}" cy="${y}" r="${r}" ${col ? `fill="${col}"` : ''}/>`).join('') +
    `<path d="M300 60 L324 112 L312 160 M372 74 L352 120 L384 168" stroke="#fff" stroke-width="0.5" opacity="0.25" fill="none"/></g>`;
  const field = `<g fill="#fff" opacity="0.7">${[[40, 40], [90, 90], [150, 30], [200, 70], [430, 40], [450, 120], [250, 30], [120, 140], [420, 200]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.9"/>`).join('')}</g>`;
  const back = `<defs><linearGradient id="bsSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s2}"/><stop offset="1" stop-color="${s1}"/></linearGradient></defs>` +
    `<rect width="${W}" height="${H}" fill="url(#bsSky)"/>${field}${orion}` +
    `<g fill="#151b2e"><rect x="20" y="210" width="140" height="80"/><polygon points="10,210 90,170 170,210"/><rect x="330" y="200" width="160" height="90"/><polygon points="320,200 405,160 490,200"/></g>` +
    `<g stroke="#1d2438" stroke-width="4">${Array.from({ length: 24 }, (_, i) => `<path d="M${i * 20} 250 V290"/>`).join('')}<path d="M0 262 H480"/></g>` +
    `<rect y="288" width="${W}" height="112" fill="#1e2a2a"/><path d="M0 300 Q120 292 240 304 T480 298 V330 H0 Z" fill="#9aa7c4" opacity="0.6"/>`;
  const stepArt = `<g><rect x="60" y="330" width="360" height="16" fill="#6e5e52"/><rect x="40" y="346" width="400" height="18" fill="#5e5046"/><rect x="20" y="364" width="440" height="40" fill="#4f433b"/>` +
    `<rect x="0" y="230" width="480" height="104" fill="#3c4560" opacity="0.0"/>` +
    `<ellipse cx="240" cy="330" rx="200" ry="70" fill="url(#porchLamp)"/></g>` +
    `<defs><radialGradient id="porchLamp"><stop offset="0" stop-color="#ffd690" stop-opacity="0.35"/><stop offset="1" stop-color="#ffd690" stop-opacity="0"/></radialGradient></defs>`;
  const props = (st.props.has('cocoa') ? `<g transform="translate(278 352)"><rect width="12" height="12" rx="2" fill="#f4efe4"/><path d="M2 -2 q2 -6 0 -10 M7 -2 q2 -6 0 -10" stroke="#fff" opacity="0.5" fill="none"/></g>` : '') +
    (st.props.has('star-map') ? `<g transform="translate(176 360) rotate(-8)"><rect width="38" height="26" fill="#1f2b52" stroke="#f4efe4" stroke-width="1.2"/><g fill="#fff"><circle cx="9" cy="7" r="1.1"/><circle cx="16" cy="12" r="1.1"/><circle cx="20" cy="13" r="1.1"/><circle cx="24" cy="14" r="1.1"/><circle cx="31" cy="20" r="1.1"/></g></g>` : '') +
    (st.props.has('cookies') ? `<g transform="translate(300 352)"><ellipse cx="10" cy="6" rx="12" ry="5" fill="#c4513e"/><g fill="#f4efe4"><circle cx="5" cy="4" r="2.4"/><circle cx="12" cy="3" r="2.4"/><circle cx="16" cy="6" r="2.4"/></g></g>` : '');
  return {
    back: back + stepArt, midBehind: '', midFront: props,
    front: `<g filter="url(#dof)" opacity="0.85"><rect x="-10" y="230" width="40" height="200" fill="#2a2520"/><rect x="450" y="230" width="40" height="200" fill="#2a2520"/></g>`,
    marks: { 'step-left': { x: 150, y: 372, s: 0.98, z: 'front' }, 'step-mid': { x: 238, y: 378, s: 1.0, z: 'front' }, 'step-right': { x: 330, y: 372, s: 0.98, z: 'front' } },
    hotspots: { sky: { x: 340, y: 112 } },
    tint: tintFor(L),
  };
}

// ---------------------------------------------------------------------------
// Adult apartment, 2026
// ---------------------------------------------------------------------------
function apartment(st: RoomState): RoomArt {
  const L = st.light;
  const back = `<rect width="400" height="280" fill="#46505f"/><polygon points="400,0 480,0 480,400 400,280" fill="#3b4452"/><polygon points="0,280 400,280 480,400 0,400" fill="#4b4540"/>` +
    `<g stroke="#3e3934" stroke-width="1.2" opacity="0.6">${Array.from({ length: 8 }, (_, i) => `<path d="M${i * 56} 280 L${i * 64 - 30} 400"/>`).join('')}</g>` +
    windowPane(262, 56, 110, 120, L, 'aptSky', `<g>${[[280, 150, 12, 26], [300, 132, 16, 44], [330, 140, 14, 36], [352, 126, 18, 50]].map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#1a2030"/>`).join('')}<g fill="#f2b45a">${[[284, 158], [306, 140], [310, 152], [336, 150], [356, 136], [360, 150]].map(([x, y]) => `<rect x="${x}" y="${y}" width="3" height="3"/>`).join('')}</g></g>`) +
    `<defs><radialGradient id="sodium"><stop offset="0" stop-color="#f2a65a" stop-opacity="0.35"/><stop offset="1" stop-color="#f2a65a" stop-opacity="0"/></radialGradient></defs><ellipse cx="318" cy="250" rx="140" ry="90" fill="url(#sodium)"/>` +
    `<g><rect x="268" y="214" width="96" height="36" rx="4" fill="#8a8f98"/>${Array.from({ length: 8 }, (_, i) => `<rect x="${274 + i * 11}" y="214" width="6" height="36" fill="#9aa0a9"/>`).join('')}</g>` +
    // door with rent notice
    `<g class="door"><polygon points="414,100 470,80 470,350 414,300" fill="#5a5048"/><rect x="424" y="150" width="22" height="28" fill="#f1ede4" transform="skewY(-18) translate(0 140)"/><circle cx="460" cy="220" r="3" fill="#b9a46e"/></g>` +
    `<g transform="translate(424 288) skewY(-18)"><rect width="24" height="30" fill="#f1ede4"/><rect x="3" y="4" width="18" height="4" fill="#c4513e"/><path d="M3 12 H21 M3 16 H18 M3 20 H20" stroke="#8e8a80" stroke-width="1"/></g>` +
    // lamp off / on
    `<rect x="60" y="150" width="6" height="130" fill="#2e333c"/><path d="M40 150 L86 150 L76 118 L50 118 Z" fill="#c9c2b2" opacity="0.8"/>`;
  const couch = `<g><rect x="96" y="236" width="252" height="54" rx="14" fill="#55627a"/><rect x="88" y="270" width="268" height="54" rx="12" fill="#606e88"/><rect x="104" y="262" width="236" height="30" rx="10" fill="#6b7a95"/>` +
    `<rect x="84" y="262" width="30" height="62" rx="12" fill="#55627a"/><rect x="330" y="262" width="30" height="62" rx="12" fill="#55627a"/></g>`;
  const table = `<g><polygon points="140,338 330,338 346,360 124,360" fill="#3a332e"/><rect x="132" y="360" width="8" height="34" fill="#2c2622"/><rect x="330" y="360" width="8" height="34" fill="#2c2622"/>` +
    (st.props.has('takeout') ? `<g transform="translate(160 322)"><polygon points="0,0 26,0 22,18 4,18" fill="#e8e2d6"/><path d="M8 0 Q13 -10 18 0" stroke="#c4513e" stroke-width="2" fill="none"/></g>` : '') +
    (st.props.has('pills') ? `<g transform="translate(206 326)"><rect width="9" height="14" rx="2" fill="#e8913a"/><rect y="-3" width="9" height="4" fill="#f4efe4"/><rect x="13" y="2" width="9" height="12" rx="2" fill="#e8913a" opacity="0.85"/><rect x="13" y="-1" width="9" height="4" fill="#f4efe4"/></g>` : '') +
    (st.props.has('phone-missed') ? `<g class="phone-prop" transform="translate(252 340)"><rect width="22" height="10" rx="2" fill="#16181d"/><rect x="2" y="1.5" width="18" height="7" rx="1" fill="#7fb0ff"/><circle cx="11" cy="5" r="7" fill="#7fb0ff" opacity="0.25"/></g>` : '') +
    `</g>`;
  return {
    back, midBehind: couch, midFront: table,
    front: `<g filter="url(#dof)" opacity="0.9"><rect x="-20" y="320" width="70" height="90" rx="8" fill="#2a2f38"/></g>`,
    marks: { couch: { x: 224, y: 356, s: 1.0, z: 'behind' }, door: { x: 430, y: 340, s: 0.92, z: 'behind' } },
    hotspots: { phone: { x: 262, y: 344 }, door: { x: 440, y: 220 }, window: { x: 316, y: 116 } },
    tint: tintFor(L),
  };
}

export function roomArt(room: RoomId, st: RoomState): RoomArt {
  switch (room) {
    case 'bedroom': return bedroom(st);
    case 'kitchen': return kitchen(st);
    case 'porch': return porch(st);
    case 'street': return street(st);
    case 'backstep': return backstep(st);
    case 'apartment': return apartment(st);
  }
}

export const STAGE_W = W;
export const STAGE_H = H;
