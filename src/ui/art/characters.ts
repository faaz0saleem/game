/**
 * Original recurring characters as layered SVG: legs, arms (pose-driven),
 * torso with costume, and a head built from separate layers — ear, skin,
 * hair back/front, eyes (sclera, iris, highlights, lash line, lids), brows,
 * nose, mouth and blush — so expressions and blinks animate independently.
 * Coordinates: origin at the feet, +y down, figure faces right by default.
 */
import type { CastCue, Expression, PersonId, Pose } from '../../engine/types';

interface Palette {
  skin: string; skinShade: string; hair: string; top: string; topShade: string; accent: string;
  legs: string; shoes: string; brow: string; lips: string; iris: string; line: string;
}

const PAL: Record<string, Palette> = {
  miles: { skin: '#f0bf98', skinShade: '#d69a76', hair: '#5b3820', top: '#3e5d8c', topShade: '#2f4870', accent: '#f1e8d6', legs: '#46597e', shoes: '#c4513e', brow: '#4a2e1a', lips: '#b9675a', iris: '#6a4426', line: '#3d271b' },
  milesAdult: { skin: '#e6af8a', skinShade: '#c68f6c', hair: '#4e321e', top: '#737a88', topShade: '#5b616e', accent: '#8f95a1', legs: '#3d4250', shoes: '#2c2f37', brow: '#3f2918', lips: '#a8665a', iris: '#5e3d24', line: '#33241a' },
  mom: { skin: '#f4caa6', skinShade: '#dba884', hair: '#a14d2b', top: '#2f6f6a', topShade: '#245955', accent: '#d9a54b', legs: '#3c3a49', shoes: '#5a3b2e', brow: '#7d3a20', lips: '#c25f57', iris: '#4f7a4a', line: '#4a2a1c' },
  dad: { skin: '#dca47c', skinShade: '#bf8761', hair: '#3e2c20', top: '#a8452f', topShade: '#86351f', accent: '#e2c49c', legs: '#45506a', shoes: '#4b3527', brow: '#33231a', lips: '#a3604f', iris: '#4a3324', line: '#34241a' },
  tess: { skin: '#94603f', skinShade: '#784b30', hair: '#1f1a17', top: '#eab53c', topShade: '#c9952a', accent: '#f6e2a6', legs: '#5b4a7c', shoes: '#3f7a50', brow: '#1a1411', lips: '#6b3828', iris: '#2b1b12', line: '#2a1a12' },
  vega: { skin: '#cc9168', skinShade: '#ad744e', hair: '#d2cec8', top: '#3e6b50', topShade: '#30573f', accent: '#b5452f', legs: '#4a4450', shoes: '#3a2d26', brow: '#9a958e', lips: '#9a5a4a', iris: '#4a3324', line: '#3a2a20' },
};

interface Build {
  headR: number; headY: number; shoulderY: number; hipY: number;
  shoulderW: number; hipW: number; belly: number; limb: number; leg: number; kid: boolean;
}

const KID: Build = { headR: 24, headY: -118, shoulderY: -88, hipY: -50, shoulderW: 17, hipW: 14, belly: 0, limb: 9.5, leg: 10.5, kid: true };
const ADULT: Build = { headR: 20.5, headY: -206, shoulderY: -180, hipY: -104, shoulderW: 25, hipW: 20, belly: 2, limb: 11.5, leg: 13, kid: false };
const HEAVY: Build = { ...ADULT, shoulderW: 30, hipW: 29, belly: 14, limb: 13.5, leg: 16 };
const OLDER: Build = { ...ADULT, headY: -193, shoulderY: -168, hipY: -98, shoulderW: 23 };

function buildFor(who: PersonId, adult?: boolean): Build {
  if (who === 'miles') return adult ? HEAVY : KID;
  if (who === 'tess') return KID;
  if (who === 'vega') return OLDER;
  return ADULT;
}

let uid = 0;
const f1 = (n: number) => Math.round(n * 10) / 10;

// ---------------------------------------------------------------------------
// Expressions
// ---------------------------------------------------------------------------
type EyeKind = 'open' | 'wide' | 'happy' | 'lidded' | 'sad' | 'narrow' | 'smiling';
type MouthKind = 'soft' | 'smile' | 'laugh' | 'flat' | 'frown' | 'o' | 'smallO' | 'smirk' | 'wobble';
interface ExprSpec { browIn: number; browOut: number; browY: number; eye: EyeKind; look: [number, number]; mouth: MouthKind; blush: number }

function exprSpec(e: Expression): ExprSpec {
  switch (e) {
    case 'smile': return { browIn: 0.6, browOut: 0.4, browY: 0.5, eye: 'smiling', look: [0.8, 0], mouth: 'smile', blush: 0.45 };
    case 'laugh': return { browIn: 1.6, browOut: 1, browY: 1.4, eye: 'happy', look: [0, 0], mouth: 'laugh', blush: 0.6 };
    case 'worried': return { browIn: 3, browOut: -0.6, browY: 0.6, eye: 'open', look: [0.4, 0.8], mouth: 'wobble', blush: 0.12 };
    case 'scared': return { browIn: 3.8, browOut: 0.6, browY: 2.4, eye: 'wide', look: [1.4, 0], mouth: 'smallO', blush: 0 };
    case 'surprised': return { browIn: 2.6, browOut: 2.6, browY: 2.8, eye: 'wide', look: [0.8, 0], mouth: 'o', blush: 0.15 };
    case 'sad': return { browIn: 3, browOut: -1.4, browY: 0, eye: 'sad', look: [0, 1.4], mouth: 'frown', blush: 0.15 };
    case 'thinking': return { browIn: -0.4, browOut: 2.2, browY: 0.6, eye: 'open', look: [1.4, -1.4], mouth: 'smirk', blush: 0.12 };
    case 'soft': return { browIn: 1.2, browOut: 0, browY: 0, eye: 'lidded', look: [0.6, 0.6], mouth: 'smile', blush: 0.4 };
    case 'stern': return { browIn: -2.6, browOut: 0.6, browY: -0.6, eye: 'narrow', look: [1, 0], mouth: 'flat', blush: 0 };
    default: return { browIn: 0, browOut: 0, browY: 0, eye: 'open', look: [0.8, 0], mouth: 'soft', blush: 0.2 };
  }
}

// ---------------------------------------------------------------------------
// Head geometry (three-quarter view facing right). r = head radius.
// ---------------------------------------------------------------------------
function headPath(r: number, kid: boolean): string {
  const c = kid ? 0.95 : 1.0; // kids: rounder chin
  return `M${f1(-r * 0.97)} ${f1(-r * 0.12)}` +
    ` C${f1(-r * 1.0)} ${f1(-r * 0.88)} ${f1(-r * 0.42)} ${f1(-r * 1.12)} ${f1(r * 0.12)} ${f1(-r * 1.1)}` +
    ` C${f1(r * 0.78)} ${f1(-r * 1.07)} ${f1(r * 1.04)} ${f1(-r * 0.58)} ${f1(r * 1.02)} ${f1(-r * 0.04)}` +
    ` C${f1(r * 1.0)} ${f1(r * 0.48)} ${f1(r * (kid ? 0.86 : 0.76))} ${f1(r * 0.88 * c)} ${f1(r * 0.32)} ${f1(r * 1.03 * c)}` +
    ` C${f1(r * 0.02)} ${f1(r * 1.12 * c)} ${f1(-r * 0.56)} ${f1(r * 1.0 * c)} ${f1(-r * 0.84)} ${f1(r * 0.58)}` +
    ` C${f1(-r * 0.96)} ${f1(r * 0.36)} ${f1(-r * 0.98)} ${f1(r * 0.14)} ${f1(-r * 0.97)} ${f1(-r * 0.12)} Z`;
}

function eyeSvg(cx: number, cy: number, rx: number, ry: number, far: boolean, sp: ExprSpec, p: Palette, lashes: boolean, idBase: string): string {
  const k = far ? 0.84 : 1;
  rx *= k;
  const lineW = far ? 1.5 : 1.9;
  if (sp.eye === 'happy') {
    return `<path d="M${f1(cx - rx)} ${f1(cy + 0.6)} Q${f1(cx)} ${f1(cy - ry * 1.15)} ${f1(cx + rx)} ${f1(cy + 0.2)}" fill="none" stroke="${p.line}" stroke-width="${lineW + 0.4}" stroke-linecap="round"/>`;
  }
  let ryUse = ry;
  if (sp.eye === 'wide') ryUse = ry * 1.18;
  if (sp.eye === 'narrow') ryUse = ry * 0.72;
  const top = cy - ryUse * 1.22, bot = cy + ryUse * 1.0;
  const sclera = `M${f1(cx - rx)} ${f1(cy + 0.4)} Q${f1(cx - rx * 0.2)} ${f1(top)} ${f1(cx + rx)} ${f1(cy - ryUse * 0.15)} Q${f1(cx + rx * 0.15)} ${f1(bot)} ${f1(cx - rx)} ${f1(cy + 0.4)} Z`;
  const clip = `${idBase}${far ? 'f' : 'n'}`;
  const ir = Math.min(rx, ryUse) * (sp.eye === 'wide' ? 0.62 : 0.8);
  const ix = cx + sp.look[0] * 0.7, iy = cy + sp.look[1] * 0.6 + 0.3;
  let s = `<clipPath id="${clip}"><path d="${sclera}"/></clipPath>`;
  s += `<path d="${sclera}" fill="#fbf8f2"/>`;
  s += `<g clip-path="url(#${clip})">`;
  s += `<circle cx="${f1(ix)}" cy="${f1(iy)}" r="${f1(ir)}" fill="${p.iris}"/>`;
  s += `<circle cx="${f1(ix)}" cy="${f1(iy)}" r="${f1(ir)}" fill="url(#irisShade)"/>`;
  s += `<circle cx="${f1(ix)}" cy="${f1(iy)}" r="${f1(ir * 0.48)}" fill="#120c09"/>`;
  s += `<circle cx="${f1(ix - ir * 0.36)}" cy="${f1(iy - ir * 0.4)}" r="${f1(ir * 0.34)}" fill="#fff"/>`;
  s += `<circle cx="${f1(ix + ir * 0.34)}" cy="${f1(iy + ir * 0.32)}" r="${f1(ir * 0.14)}" fill="#fff" opacity="0.85"/>`;
  // upper-lid shadow on the eyeball
  s += `<path d="M${f1(cx - rx)} ${f1(cy)} Q${f1(cx - rx * 0.2)} ${f1(top)} ${f1(cx + rx)} ${f1(cy - ryUse * 0.15)} L${f1(cx + rx)} ${f1(top)} L${f1(cx - rx)} ${f1(top)} Z" fill="#000" opacity="0.08" transform="translate(0 1.2)"/>`;
  if (sp.eye === 'lidded' || sp.eye === 'sad') {
    const lidY = sp.eye === 'lidded' ? cy - ryUse * 0.05 : cy - ryUse * 0.35;
    s += `<path d="M${f1(cx - rx - 1)} ${f1(top - 2)} H${f1(cx + rx + 1)} V${f1(lidY - (sp.eye === 'sad' ? 0 : 0.6))} Q${f1(cx)} ${f1(lidY + (sp.eye === 'sad' ? -1.2 : 1.4))} ${f1(cx - rx - 1)} ${f1(lidY + (sp.eye === 'sad' ? 1 : 0))} Z" fill="${p.skin}"/>`;
    s += `<path d="M${f1(cx - rx)} ${f1(lidY + (sp.eye === 'sad' ? 1 : 0.3))} Q${f1(cx)} ${f1(lidY + (sp.eye === 'sad' ? -1.2 : 1.4))} ${f1(cx + rx)} ${f1(lidY - 0.4)}" fill="none" stroke="${p.line}" stroke-width="${lineW}" stroke-linecap="round"/>`;
  }
  if (sp.eye === 'smiling') {
    s += `<path d="M${f1(cx - rx - 1)} ${f1(bot + 2)} Q${f1(cx)} ${f1(cy + ryUse * 0.25)} ${f1(cx + rx + 1)} ${f1(bot + 2)} Z" fill="${p.skin}"/>`;
  }
  // Blink lid (CSS animates scaleY from the top).
  s += `<rect class="lid" x="${f1(cx - rx - 1)}" y="${f1(top - 1)}" width="${f1(rx * 2 + 2)}" height="${f1(bot - top + 2)}" fill="${p.skin}"/>`;
  s += `</g>`;
  if (sp.eye !== 'lidded' && sp.eye !== 'sad') {
    // lash line along the upper lid, thicker at the outer corner
    s += `<path d="M${f1(cx - rx - 0.4)} ${f1(cy + 0.6)} Q${f1(cx - rx * 0.2)} ${f1(top)} ${f1(cx + rx + 0.4)} ${f1(cy - ryUse * 0.2)}" fill="none" stroke="${p.line}" stroke-width="${lineW}" stroke-linecap="round"/>`;
  }
  if (lashes && !far) s += `<path d="M${f1(cx + rx - 0.2)} ${f1(cy - ryUse * 0.25)} q1.6 -0.3 2.4 -2" fill="none" stroke="${p.line}" stroke-width="1.3" stroke-linecap="round"/>`;
  if (lashes && far) s += `<path d="M${f1(cx - rx + 0.2)} ${f1(cy + 0.2)} q-1.2 -0.2 -1.8 -1.6" fill="none" stroke="${p.line}" stroke-width="1.1" stroke-linecap="round"/>`;
  // lower lid hint (adults only; kids read cleaner without it)
  if (ry < 4.5) s += `<path d="M${f1(cx - rx * 0.6)} ${f1(bot + 0.8)} Q${f1(cx)} ${f1(bot + 1.8)} ${f1(cx + rx * 0.7)} ${f1(bot + 0.4)}" fill="none" stroke="${p.skinShade}" stroke-width="0.8" opacity="0.5"/>`;
  return s;
}

function browPath(cx: number, cy: number, w: number, inner: 'left' | 'right', sp: ExprSpec): string {
  const yIn = cy - sp.browIn - sp.browY, yOut = cy - sp.browOut - sp.browY;
  const xIn = inner === 'left' ? cx - w / 2 : cx + w / 2;
  const xOut = inner === 'left' ? cx + w / 2 : cx - w / 2;
  const mid = (yIn + yOut) / 2 - 1.6;
  return `M${f1(xIn)} ${f1(yIn)} Q${f1(cx)} ${f1(mid)} ${f1(xOut)} ${f1(yOut + 0.8)}`;
}

function mouthSvg(mx: number, my: number, mw: number, sp: ExprSpec, p: Palette): string {
  const L = mx - mw / 2, R = mx + mw / 2;
  const line = (d: string, w = 1.8) => `<path d="${d}" fill="none" stroke="${p.lips}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  switch (sp.mouth) {
    case 'smile':
      return line(`M${f1(L)} ${f1(my - 1)} Q${f1(mx)} ${f1(my + mw * 0.42)} ${f1(R)} ${f1(my - 2.2)}`, 2) +
        `<path d="M${f1(R - 0.6)} ${f1(my - 2.6)} q1.4 -0.4 1.8 0.6" fill="none" stroke="${p.lips}" stroke-width="1.2" stroke-linecap="round"/>`;
    case 'laugh': {
      const d = `M${f1(L)} ${f1(my - 1.4)} Q${f1(mx)} ${f1(my + 0.4)} ${f1(R)} ${f1(my - 2.4)} Q${f1(R - mw * 0.12)} ${f1(my + mw * 0.78)} ${f1(mx)} ${f1(my + mw * 0.72)} Q${f1(L + mw * 0.12)} ${f1(my + mw * 0.58)} ${f1(L)} ${f1(my - 1.4)} Z`;
      const cid = `m${uid++}`;
      return `<clipPath id="${cid}"><path d="${d}"/></clipPath><path d="${d}" fill="#5c2220"/>` +
        `<g clip-path="url(#${cid})"><rect x="${f1(L)}" y="${f1(my - 4)}" width="${f1(mw)}" height="${f1(4.6)}" fill="#fbf7f0"/><ellipse cx="${f1(mx + 1)}" cy="${f1(my + mw * 0.7)}" rx="${f1(mw * 0.3)}" ry="${f1(mw * 0.22)}" fill="#d9676a"/></g>` +
        `<path d="${d}" fill="none" stroke="${p.lips}" stroke-width="1.4" stroke-linejoin="round"/>`;
    }
    case 'flat': return line(`M${f1(L + 1)} ${f1(my)} Q${f1(mx)} ${f1(my + 0.4)} ${f1(R - 1)} ${f1(my - 0.6)}`, 2);
    case 'frown': return line(`M${f1(L + 0.5)} ${f1(my + 1.6)} Q${f1(mx)} ${f1(my - 2.6)} ${f1(R - 0.5)} ${f1(my + 1)}`, 1.9);
    case 'o': return `<ellipse cx="${f1(mx)}" cy="${f1(my + 1.2)}" rx="2.8" ry="3.6" fill="#5c2220" stroke="${p.lips}" stroke-width="1.2"/><ellipse cx="${f1(mx + 0.3)}" cy="${f1(my + 3.4)}" rx="1.6" ry="0.9" fill="#d9676a"/>`;
    case 'smallO': return `<ellipse cx="${f1(mx)}" cy="${f1(my + 1)}" rx="2" ry="2.6" fill="#5c2220" stroke="${p.lips}" stroke-width="1.1"/>`;
    case 'smirk': return line(`M${f1(L + 1)} ${f1(my + 0.6)} Q${f1(mx)} ${f1(my + 1.6)} ${f1(R)} ${f1(my - 2.4)}`, 1.9);
    case 'wobble': return line(`M${f1(L + 1)} ${f1(my + 1)} q${f1(mw * 0.22)} -1.8 ${f1(mw * 0.42)} 0 q${f1(mw * 0.2)} 1.6 ${f1(mw * 0.42)} -0.6`, 1.7);
    default: return line(`M${f1(L + 0.5)} ${f1(my)} Q${f1(mx)} ${f1(my + 2.4)} ${f1(R - 0.5)} ${f1(my - 1)}`, 1.8);
  }
}

function faceSvg(who: PersonId, e: Expression, p: Palette, b: Build, adult: boolean): string {
  const r = b.headR, kid = b.kid;
  const sp = exprSpec(e);
  const id = `e${uid++}`;
  const eyeY = kid ? r * 0.2 : r * 0.1;
  const rx = kid ? 4.9 : 3.9, ry = kid ? 5.2 : 3.7;
  const nearX = r * 0.5, farX = -r * 0.14;
  const lashes = who === 'mom' || who === 'tess' || who === 'vega';
  let s = `<g class="face">`;
  // blush
  if (sp.blush) s += `<g class="blush" opacity="${sp.blush}"><ellipse cx="${f1(nearX + 2)}" cy="${f1(eyeY + ry + 6)}" rx="${kid ? 5.5 : 4.5}" ry="${kid ? 3.4 : 2.6}" fill="url(#blush)"/><ellipse cx="${f1(farX - 5)}" cy="${f1(eyeY + ry + 5.5)}" rx="${kid ? 4 : 3.2}" ry="${kid ? 3 : 2.2}" fill="url(#blush)"/></g>`;
  // adult Miles: eye bags + stubble
  if (adult) {
    s += `<path d="M${f1(nearX - 4)} ${f1(eyeY + ry + 2.4)} q4 2 8 -0.4 M${f1(farX - 3)} ${f1(eyeY + ry + 2.2)} q3 1.6 6 -0.2" stroke="${p.skinShade}" stroke-width="1.1" fill="none" opacity="0.9"/>`;
    s += `<path d="M${f1(-r * 0.8)} ${f1(r * 0.5)} C${f1(-r * 0.5)} ${f1(r * 1.02)} ${f1(r * 0.2)} ${f1(r * 1.1)} ${f1(r * 0.7)} ${f1(r * 0.62)} C${f1(r * 0.5)} ${f1(r * 0.66)} ${f1(r * 0.18)} ${f1(r * 0.58)} ${f1(-r * 0.1)} ${f1(r * 0.7)} C${f1(-r * 0.4)} ${f1(r * 0.6)} ${f1(-r * 0.6)} ${f1(r * 0.45)} ${f1(-r * 0.8)} ${f1(r * 0.5)} Z" fill="url(#stubble)"/>`;
  }
  // older lines (Mrs. Vega)
  if (who === 'vega') s += `<path d="M${f1(nearX + 5)} ${f1(eyeY + 1)} l3 -1 M${f1(nearX + 5)} ${f1(eyeY + 3)} l3 0.6 M${f1(r * 0.62)} ${f1(r * 0.55)} q2 3 0 6" stroke="${p.skinShade}" stroke-width="0.9" fill="none"/>`;
  s += `<g class="eyes">${eyeSvg(farX, eyeY, rx, ry, true, sp, p, lashes, id)}${eyeSvg(nearX, eyeY, rx, ry, false, sp, p, lashes, id)}</g>`;
  const bw = kid ? 9.5 : 8.6;
  const browW = who === 'dad' ? 3.2 : who === 'vega' ? 2 : kid ? 2.3 : 2.4;
  s += `<g class="brows" fill="none" stroke="${p.brow}" stroke-width="${browW}" stroke-linecap="round">` +
    `<path d="${browPath(farX - 0.5, eyeY - ry - 4.2, bw * 0.84, 'right', sp)}"/>` +
    `<path d="${browPath(nearX + 0.5, eyeY - ry - 4.6, bw, 'left', sp)}"/></g>`;
  // nose
  if (kid) {
    s += `<path class="nose" d="M${f1(r * 0.3)} ${f1(eyeY + ry + 3.6)} q2.6 1.4 1.4 3.4" fill="none" stroke="${p.skinShade}" stroke-width="1.6" stroke-linecap="round"/>`;
  } else {
    s += `<path class="nose" d="M${f1(r * 0.3)} ${f1(eyeY + 4)} Q${f1(r * 0.4)} ${f1(eyeY + 7.5)} ${f1(r * 0.46)} ${f1(eyeY + 9.4)} Q${f1(r * 0.4)} ${f1(eyeY + 11.4)} ${f1(r * 0.25)} ${f1(eyeY + 10.8)}" fill="none" stroke="${p.skinShade}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  const mouthY = kid ? r * 0.7 : r * 0.72;
  s += `<g class="mouth">${mouthSvg(r * 0.2, mouthY, kid ? 10 : 9, sp, p)}</g>`;
  // Open-mouth shape shown only while this character's clip is actually playing.
  const mw = kid ? 10 : 9;
  s += `<g class="talk"><ellipse cx="${f1(r * 0.2)}" cy="${f1(mouthY + 1.2)}" rx="${f1(mw * 0.3)}" ry="${f1(mw * 0.27)}" fill="#5c2220" stroke="${p.lips}" stroke-width="1.1"/><ellipse cx="${f1(r * 0.2 + 0.4)}" cy="${f1(mouthY + 2.6)}" rx="${f1(mw * 0.17)}" ry="${f1(mw * 0.09)}" fill="#d9676a"/></g>`;
  s += `</g>`;
  return s;
}

// ---------------------------------------------------------------------------
// Hair (back + front) — with shading and highlight strands
// ---------------------------------------------------------------------------
function hairSvg(who: PersonId, p: Palette, r: number, adult?: boolean): { back: string; front: string } {
  const H = p.hair, ln = p.line;
  const hl = (d: string, o = 0.35) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity="${o}"/>`;
  const stroke = `stroke="${ln}" stroke-width="1.2" stroke-opacity="0.55"`;
  switch (who) {
    case 'miles': {
      if (adult) {
        return {
          back: `<path d="M${-r} ${f1(-r * 0.1)} C${f1(-r * 1.1)} ${f1(-r * 1.0)} ${f1(-r * 0.2)} ${f1(-r * 1.32)} ${f1(r * 0.4)} ${f1(-r * 1.12)} C${f1(r * 0.9)} ${f1(-r * 0.95)} ${f1(r * 0.8)} ${f1(-r * 0.4)} ${f1(r * 0.4)} ${f1(-r * 0.5)} Z" fill="${H}"/>`,
          front: `<path d="M${f1(-r * 0.98)} ${f1(-r * 0.05)} C${f1(-r * 1.08)} ${f1(-r * 0.95)} ${f1(-r * 0.3)} ${f1(-r * 1.3)} ${f1(r * 0.5)} ${f1(-r * 1.08)} C${f1(r * 1.0)} ${f1(-r * 0.92)} ${f1(r * 1.08)} ${f1(-r * 0.5)} ${f1(r * 0.98)} ${f1(-r * 0.32)} C${f1(r * 0.7)} ${f1(-r * 0.62)} ${f1(r * 0.3)} ${f1(-r * 0.5)} ${f1(r * 0.05)} ${f1(-r * 0.64)} C${f1(-r * 0.3)} ${f1(-r * 0.5)} ${f1(-r * 0.66)} ${f1(-r * 0.46)} ${f1(-r * 0.7)} ${f1(-r * 0.1)} Z" fill="${H}" ${stroke}/>` +
            hl(`M${f1(-r * 0.4)} ${f1(-r * 0.95)} q${f1(r * 0.4)} -${f1(r * 0.18)} ${f1(r * 0.8)} 0`, 0.18),
        };
      }
      return {
        back: `<path d="M${f1(-r * 1.02)} ${f1(r * 0.05)} C${f1(-r * 1.15)} ${f1(-r * 1.0)} ${f1(-r * 0.2)} ${f1(-r * 1.35)} ${f1(r * 0.5)} ${f1(-r * 1.14)} C${f1(r * 0.9)} ${f1(-r * 1.0)} ${f1(r * 0.9)} ${f1(-r * 0.5)} ${f1(r * 0.5)} ${f1(-r * 0.5)} Z" fill="${H}"/>`,
        front: `<path d="M${f1(-r * 1.0)} ${f1(r * 0.08)} C${f1(-r * 1.12)} ${f1(-r * 0.95)} ${f1(-r * 0.25)} ${f1(-r * 1.34)} ${f1(r * 0.55)} ${f1(-r * 1.1)} C${f1(r * 1.02)} ${f1(-r * 0.96)} ${f1(r * 1.12)} ${f1(-r * 0.5)} ${f1(r * 1.02)} ${f1(-r * 0.2)}` +
          ` L${f1(r * 0.82)} ${f1(-r * 0.42)} L${f1(r * 0.7)} ${f1(-r * 0.22)} L${f1(r * 0.5)} ${f1(-r * 0.52)} L${f1(r * 0.3)} ${f1(-r * 0.3)} L${f1(r * 0.12)} ${f1(-r * 0.58)} L${f1(-r * 0.12)} ${f1(-r * 0.36)} L${f1(-r * 0.3)} ${f1(-r * 0.6)}` +
          ` C${f1(-r * 0.6)} ${f1(-r * 0.45)} ${f1(-r * 0.74)} ${f1(-r * 0.2)} ${f1(-r * 0.72)} ${f1(r * 0.1)} Z" fill="${H}" ${stroke}/>` +
          `<path d="M${f1(r * 0.05)} ${f1(-r * 1.2)} q${f1(r * 0.12)} -${f1(r * 0.42)} ${f1(r * 0.46)} -${f1(r * 0.36)} q-${f1(r * 0.24)} ${f1(r * 0.1)} -${f1(r * 0.28)} ${f1(r * 0.4)}" fill="${H}" ${stroke}/>` +
          hl(`M${f1(-r * 0.5)} ${f1(-r * 0.92)} q${f1(r * 0.45)} -${f1(r * 0.25)} ${f1(r * 0.9)} -${f1(r * 0.05)}`) + hl(`M${f1(-r * 0.2)} ${f1(-r * 0.75)} q${f1(r * 0.3)} -${f1(r * 0.12)} ${f1(r * 0.55)} 0`, 0.2),
      };
    }
    case 'mom':
      return {
        back: `<path d="M${f1(-r * 1.08)} ${f1(-r * 0.2)} C${f1(-r * 1.2)} ${f1(r * 0.6)} ${f1(-r * 1.15)} ${f1(r * 1.3)} ${f1(-r * 0.7)} ${f1(r * 1.55)} C${f1(-r * 0.2)} ${f1(r * 1.62)} ${f1(r * 0.3)} ${f1(r * 1.4)} ${f1(r * 0.62)} ${f1(r * 1.25)} C${f1(r * 1.1)} ${f1(r * 0.8)} ${f1(r * 1.14)} ${f1(r * 0.1)} ${f1(r * 1.05)} ${f1(-r * 0.3)} C${f1(r * 0.9)} ${f1(-r * 1.2)} ${f1(-r * 0.9)} ${f1(-r * 1.3)} ${f1(-r * 1.08)} ${f1(-r * 0.2)} Z" fill="${H}" ${stroke}/>` +
          `<path d="M${f1(-r * 0.9)} ${f1(r * 0.6)} q${f1(r * 0.2)} ${f1(r * 0.5)} ${f1(r * 0.1)} ${f1(r * 0.85)}" stroke="#000" stroke-opacity="0.15" stroke-width="2" fill="none"/>`,
        front: `<path d="M${f1(-r * 1.02)} ${f1(r * 0.3)} C${f1(-r * 1.16)} ${f1(-r * 0.7)} ${f1(-r * 0.4)} ${f1(-r * 1.26)} ${f1(r * 0.3)} ${f1(-r * 1.14)} C${f1(r * 0.95)} ${f1(-r * 1.02)} ${f1(r * 1.16)} ${f1(-r * 0.4)} ${f1(r * 1.06)} ${f1(r * 0.25)}` +
          ` C${f1(r * 0.94)} ${f1(-r * 0.25)} ${f1(r * 0.6)} ${f1(-r * 0.66)} ${f1(-r * 0.05)} ${f1(-r * 0.72)} C${f1(-r * 0.4)} ${f1(-r * 0.6)} ${f1(-r * 0.66)} ${f1(-r * 0.3)} ${f1(-r * 0.72)} ${f1(r * 0.3)} Z" fill="${H}" ${stroke}/>` +
          hl(`M${f1(-r * 0.6)} ${f1(-r * 0.9)} q${f1(r * 0.5)} -${f1(r * 0.3)} ${f1(r * 1.1)} -${f1(r * 0.05)}`, 0.3) + hl(`M${f1(r * 0.8)} ${f1(-r * 0.5)} q${f1(r * 0.2)} ${f1(r * 0.3)} ${f1(r * 0.18)} ${f1(r * 0.7)}`, 0.2) +
          `<circle cx="${f1(-r * 0.86)}" cy="${f1(r * 0.48)}" r="1.8" fill="#e8c25a" stroke="${ln}" stroke-width="0.5"/>`,
      };
    case 'dad':
      return {
        back: `<path d="M${f1(-r * 1.02)} ${f1(-r * 0.05)} C${f1(-r * 1.1)} ${f1(-r * 0.95)} ${f1(-r * 0.2)} ${f1(-r * 1.25)} ${f1(r * 0.45)} ${f1(-r * 1.1)} C${f1(r * 0.85)} ${f1(-r * 0.95)} ${f1(r * 0.7)} ${f1(-r * 0.6)} 0 ${f1(-r * 0.5)} Z" fill="${H}"/>`,
        front: `<path d="M${f1(-r * 1.0)} ${f1(-r * 0.02)} C${f1(-r * 1.06)} ${f1(-r * 0.92)} ${f1(-r * 0.3)} ${f1(-r * 1.24)} ${f1(r * 0.4)} ${f1(-r * 1.12)} C${f1(r * 0.98)} ${f1(-r * 1.0)} ${f1(r * 1.08)} ${f1(-r * 0.55)} ${f1(r * 1.0)} ${f1(-r * 0.35)} C${f1(r * 0.6)} ${f1(-r * 0.62)} ${f1(r * 0.1)} ${f1(-r * 0.66)} ${f1(-r * 0.3)} ${f1(-r * 0.72)} C${f1(-r * 0.55)} ${f1(-r * 0.5)} ${f1(-r * 0.7)} ${f1(-r * 0.3)} ${f1(-r * 0.72)} ${f1(-r * 0.02)} Z" fill="${H}" ${stroke}/>` +
          // full beard following the jaw, with a moustache
          `<path d="M${f1(-r * 0.86)} ${f1(r * 0.22)} C${f1(-r * 0.8)} ${f1(r * 1.0)} ${f1(-r * 0.2)} ${f1(r * 1.32)} ${f1(r * 0.34)} ${f1(r * 1.18)} C${f1(r * 0.78)} ${f1(r * 1.02)} ${f1(r * 0.98)} ${f1(r * 0.62)} ${f1(r * 0.98)} ${f1(r * 0.3)}` +
          ` C${f1(r * 0.86)} ${f1(r * 0.5)} ${f1(r * 0.66)} ${f1(r * 0.58)} ${f1(r * 0.5)} ${f1(r * 0.56)} C${f1(r * 0.36)} ${f1(r * 0.5)} ${f1(r * 0.02)} ${f1(r * 0.5)} ${f1(-r * 0.12)} ${f1(r * 0.6)} C${f1(-r * 0.4)} ${f1(r * 0.66)} ${f1(-r * 0.66)} ${f1(r * 0.5)} ${f1(-r * 0.86)} ${f1(r * 0.22)} Z" fill="${H}" ${stroke}/>` +
          `<path d="M${f1(-r * 0.02)} ${f1(r * 0.66)} Q${f1(r * 0.24)} ${f1(r * 0.56)} ${f1(r * 0.5)} ${f1(r * 0.64)}" stroke="${H}" stroke-width="4" fill="none" stroke-linecap="round"/>` +
          hl(`M${f1(-r * 0.4)} ${f1(r * 0.95)} q${f1(r * 0.3)} ${f1(r * 0.18)} ${f1(r * 0.6)} 0`, 0.15) + hl(`M${f1(-r * 0.5)} ${f1(-r * 0.92)} q${f1(r * 0.5)} -${f1(r * 0.22)} ${f1(r * 1.0)} 0`, 0.2),
      };
    case 'tess': {
      const puff = (cx: number, cy: number, rr: number) => {
        let d = '';
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2;
          d += `<circle cx="${f1(cx + Math.cos(a) * rr * 0.72)}" cy="${f1(cy + Math.sin(a) * rr * 0.72)}" r="${f1(rr * 0.42)}"/>`;
        }
        return `<g fill="${H}">${d}<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(rr * 0.8)}"/></g>`;
      };
      return {
        back: puff(-r * 0.9, -r * 0.82, r * 0.62) + puff(r * 0.65, -r * 0.98, r * 0.58) +
          `<path d="M${f1(-r * 1.02)} ${f1(r * 0.1)} C${f1(-r * 1.12)} ${f1(-r * 1.0)} ${f1(r * 0.6)} ${f1(-r * 1.36)} ${f1(r * 1.0)} ${f1(-r * 0.4)} L${f1(r * 0.8)} ${f1(-r * 0.2)} Z" fill="${H}"/>`,
        front: `<path d="M${f1(-r * 1.0)} ${f1(r * 0.05)} C${f1(-r * 1.08)} ${f1(-r * 0.92)} ${f1(-r * 0.2)} ${f1(-r * 1.28)} ${f1(r * 0.5)} ${f1(-r * 1.1)} C${f1(r * 0.98)} ${f1(-r * 0.96)} ${f1(r * 1.08)} ${f1(-r * 0.55)} ${f1(r * 1.0)} ${f1(-r * 0.3)} C${f1(r * 0.6)} ${f1(-r * 0.62)} ${f1(r * 0.1)} ${f1(-r * 0.72)} ${f1(-r * 0.35)} ${f1(-r * 0.66)} C${f1(-r * 0.62)} ${f1(-r * 0.5)} ${f1(-r * 0.74)} ${f1(-r * 0.25)} ${f1(-r * 0.74)} ${f1(r * 0.05)} Z" fill="${H}" ${stroke}/>` +
          `<path d="M${f1(-r * 0.7)} ${f1(-r * 0.92)} Q${f1(r * 0.2)} ${f1(-r * 1.5)} ${f1(r * 0.98)} ${f1(-r * 0.7)}" stroke="#e8b23a" stroke-width="3" fill="none" stroke-linecap="round"/>` +
          hl(`M${f1(-r * 0.4)} ${f1(-r * 0.9)} q${f1(r * 0.4)} -${f1(r * 0.2)} ${f1(r * 0.8)} 0`, 0.18) +
          // headphones resting around the neck
          `<path d="M${f1(-r * 0.9)} ${f1(r * 1.0)} Q${f1(r * 0.1)} ${f1(r * 1.7)} ${f1(r * 1.0)} ${f1(r * 0.95)}" stroke="#c9ced6" stroke-width="2.6" fill="none"/><ellipse cx="${f1(-r * 0.9)}" cy="${f1(r * 1.02)}" rx="3.4" ry="4.4" fill="#5b4a7c"/><ellipse cx="${f1(r * 0.98)}" cy="${f1(r * 0.98)}" rx="3.4" ry="4.4" fill="#5b4a7c"/>`,
      };
    }
    case 'vega':
      return {
        back: `<path d="M${f1(-r * 1.04)} 0 C${f1(-r * 1.12)} ${f1(-r * 0.95)} ${f1(-r * 0.2)} ${f1(-r * 1.25)} ${f1(r * 0.45)} ${f1(-r * 1.1)} C${f1(r * 0.85)} ${f1(-r * 0.95)} ${f1(r * 0.8)} ${f1(-r * 0.5)} 0 ${f1(-r * 0.4)} Z" fill="${H}"/>` +
          `<circle cx="${f1(-r * 0.72)}" cy="${f1(-r * 1.0)}" r="${f1(r * 0.42)}" fill="${H}" ${stroke}/><path d="M${f1(-r * 0.95)} ${f1(-r * 1.05)} q${f1(r * 0.25)} -${f1(r * 0.2)} ${f1(r * 0.5)} 0" stroke="#a9a49d" stroke-width="1.2" fill="none"/>`,
        front: `<path d="M${f1(-r * 1.0)} ${f1(r * 0.05)} C${f1(-r * 1.06)} ${f1(-r * 0.92)} ${f1(-r * 0.3)} ${f1(-r * 1.22)} ${f1(r * 0.4)} ${f1(-r * 1.1)} C${f1(r * 0.95)} ${f1(-r * 0.98)} ${f1(r * 1.06)} ${f1(-r * 0.5)} ${f1(r * 0.98)} ${f1(-r * 0.25)} C${f1(r * 0.5)} ${f1(-r * 0.68)} ${f1(-r * 0.1)} ${f1(-r * 0.74)} ${f1(-r * 0.5)} ${f1(-r * 0.56)} C${f1(-r * 0.7)} ${f1(-r * 0.36)} ${f1(-r * 0.74)} ${f1(-r * 0.15)} ${f1(-r * 0.74)} ${f1(r * 0.05)} Z" fill="${H}" ${stroke}/>` +
          hl(`M${f1(-r * 0.6)} ${f1(-r * 0.86)} q${f1(r * 0.5)} -${f1(r * 0.24)} ${f1(r * 1.0)} -${f1(r * 0.04)}`, 0.5) +
          // glasses
          `<g fill="#fff" fill-opacity="0.12" stroke="#4a3b33" stroke-width="1.3"><circle cx="${f1(-r * 0.14)}" cy="${f1(r * 0.12)}" r="5.2"/><circle cx="${f1(r * 0.5)}" cy="${f1(r * 0.12)}" r="5.8"/></g><path d="M${f1(r * 0.12)} ${f1(r * 0.1)} H${f1(r * 0.22)} M${f1(-r * 0.4)} ${f1(r * 0.1)} L${f1(-r * 0.86)} ${f1(r * 0.02)}" stroke="#4a3b33" stroke-width="1.3"/><path d="M${f1(r * 0.36)} ${f1(r * 0.0)} l3 -2" stroke="#fff" stroke-width="1" opacity="0.7"/>`,
      };
    default:
      return { back: '', front: '' };
  }
}

// ---------------------------------------------------------------------------
// Poses → limb geometry
// ---------------------------------------------------------------------------
interface Limb { sx: number; sy: number; hx: number; hy: number; bend: number }
interface PoseGeo { near: Limb; far: Limb; lean: number; sit: boolean; shoulderDrop: number; handProp?: 'paper' | 'phone' | 'pen' }

function poseGeo(pose: Pose, b: Build): PoseGeo {
  const sy = b.shoulderY + 7, sw = b.shoulderW;
  const hipY = b.hipY;
  const armLen = b.kid ? 44 : 74;
  const down = (side: number): Limb => ({ sx: side * sw * 0.78, sy, hx: side * (sw + 3), hy: sy + armLen, bend: side * 4 });
  switch (pose) {
    case 'recoil': return { near: { sx: sw * 0.8, sy, hx: sw * 0.4 + 7, hy: b.headY + 8, bend: 16 }, far: down(-1), lean: -7, sit: false, shoulderDrop: -2 };
    case 'lean': return { near: { sx: sw * 0.8, sy, hx: sw + 30, hy: sy + 8, bend: 4 }, far: down(-1), lean: 9, sit: false, shoulderDrop: 0 };
    case 'fold': return { near: { sx: sw * 0.8, sy, hx: 14, hy: sy + armLen * 0.55, bend: 14 }, far: { sx: -sw * 0.8, sy, hx: 4, hy: sy + armLen * 0.58, bend: -12 }, lean: 2, sit: false, shoulderDrop: 0, handProp: 'paper' };
    case 'relax': return { near: { ...down(1), hy: sy + armLen + 3 }, far: { ...down(-1), hy: sy + armLen + 3 }, lean: 0, sit: false, shoulderDrop: 4 };
    case 'phone': return { near: { sx: sw * 0.8, sy, hx: 9, hy: b.headY + 6, bend: 18 }, far: down(-1), lean: 0, sit: false, shoulderDrop: 0, handProp: 'phone' };
    case 'point': return { near: { sx: sw * 0.8, sy, hx: sw + armLen * 0.85, hy: sy - armLen * 0.25, bend: 2 }, far: down(-1), lean: 3, sit: false, shoulderDrop: 0 };
    case 'lift': return { near: { sx: sw * 0.8, sy, hx: sw + armLen * 0.55, hy: hipY + 4, bend: 8 }, far: { sx: -sw * 0.8, sy, hx: sw + armLen * 0.4, hy: hipY + 8, bend: 6 }, lean: 6, sit: false, shoulderDrop: 1 };
    case 'sit': return { near: { sx: sw * 0.8, sy, hx: sw + 12, hy: hipY - 2, bend: 10 }, far: { sx: -sw * 0.8, sy, hx: sw * 0.4, hy: hipY, bend: -6 }, lean: 0, sit: true, shoulderDrop: 1 };
    case 'hold': return { near: { sx: sw * 0.8, sy, hx: sw + 14, hy: sy + armLen * 0.6, bend: 12 }, far: { sx: -sw * 0.8, sy, hx: sw * 0.6, hy: sy + armLen * 0.62, bend: -10 }, lean: 0, sit: false, shoulderDrop: 0, handProp: 'paper' };
    case 'wave': return { near: { sx: sw * 0.8, sy, hx: sw + 14, hy: b.headY - 18, bend: 10 }, far: down(-1), lean: -1, sit: false, shoulderDrop: 0 };
    case 'write': return { near: { sx: sw * 0.8, sy, hx: sw + 22, hy: sy + armLen * 0.7, bend: 12 }, far: { sx: -sw * 0.8, sy, hx: sw + 4, hy: sy + armLen * 0.72, bend: -8 }, lean: 6, sit: false, shoulderDrop: 1, handProp: 'pen' };
    case 'type': return { near: { sx: sw * 0.8, sy, hx: sw + 22, hy: sy + armLen * 0.66, bend: 12 }, far: { sx: -sw * 0.8, sy, hx: sw + 10, hy: sy + armLen * 0.68, bend: -8 }, lean: 4, sit: false, shoulderDrop: 0 };
    default: return { near: down(1), far: down(-1), lean: 0, sit: false, shoulderDrop: 0 };
  }
}

function limbD(l: Limb): string {
  const mx = (l.sx + l.hx) / 2 + l.bend, my = (l.sy + l.hy) / 2 + Math.abs(l.bend) * 0.3;
  return `M${f1(l.sx)} ${f1(l.sy)} Q${f1(mx)} ${f1(my)} ${f1(l.hx)} ${f1(l.hy)}`;
}

/** Outlined stroke: dark underlay + colored stroke + soft highlight. */
function tube(d: string, color: string, w: number, line: string, hiOpacity = 0.14): string {
  return `<path d="${d}" fill="none" stroke="${line}" stroke-opacity="0.6" stroke-width="${f1(w + 2.2)}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f1(w)}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${hiOpacity}" stroke-width="${f1(w * 0.28)}" stroke-linecap="round" transform="translate(-${f1(w * 0.2)} 0)"/>`;
}

function hand(x: number, y: number, r: number, p: Palette, far: boolean): string {
  return `<g class="hand"><ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(r)}" ry="${f1(r * 1.08)}" fill="${far ? p.skinShade : p.skin}" stroke="${p.line}" stroke-opacity="0.55" stroke-width="1.1"/>` +
    `<path d="M${f1(x + r * 0.2)} ${f1(y - r * 0.6)} q${f1(r * 0.9)} ${f1(r * 0.2)} ${f1(r * 0.55)} ${f1(r * 0.85)}" fill="none" stroke="${p.skinShade}" stroke-width="1" opacity="0.9"/></g>`;
}

function arm(l: Limb, p: Palette, b: Build, cls: string, far: boolean): string {
  const sleeve = far ? p.topShade : p.top;
  // cuff near the hand
  const t = 0.82;
  const mx = (l.sx + l.hx) / 2 + l.bend, my = (l.sy + l.hy) / 2 + Math.abs(l.bend) * 0.3;
  const cx = (1 - t) * (1 - t) * l.sx + 2 * (1 - t) * t * mx + t * t * l.hx;
  const cy = (1 - t) * (1 - t) * l.sy + 2 * (1 - t) * t * my + t * t * l.hy;
  return `<g class="${cls}">${tube(limbD(l), sleeve, b.limb, p.line)}` +
    `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(b.limb * 0.42)}" fill="${far ? p.topShade : p.accent}" opacity="${p === PAL.mom ? 0 : 0.0}"/>` +
    hand(l.hx, l.hy, b.limb * 0.5, p, far) + `</g>`;
}

function handProp(geo: PoseGeo, b: Build): string {
  const h = geo.near;
  switch (geo.handProp) {
    case 'paper': {
      const w = b.kid ? 14 : 20, hh = b.kid ? 18 : 26;
      return `<g class="held-paper" transform="translate(${f1(h.hx - 4)} ${f1(h.hy - hh * 0.75)})"><rect class="paper-a" width="${w}" height="${hh}" rx="1" fill="#f8f3e7" stroke="#bfb49e" stroke-width="0.9"/><path d="M3 6 H${w - 4} M3 10 H${w - 5} M3 14 H${w - 7}" stroke="#97a1b5" stroke-width="0.8"/></g>`;
    }
    case 'phone': return `<rect x="${f1(h.hx - 3.5)}" y="${f1(h.hy - 9)}" width="7" height="14" rx="1.8" fill="#24282f" stroke="#111" stroke-width="0.6"/>`;
    case 'pen': return `<path d="M${f1(h.hx + 2)} ${f1(h.hy - 2)} l7 -9" stroke="#2b3a67" stroke-width="2.2" stroke-linecap="round"/>`;
    default: return '';
  }
}

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------
export interface FigureOpts { who: PersonId; expr?: Expression; pose?: Pose; adult?: boolean }

/** Head position (relative to the feet) for camera framing. */
export function headOffset(who: PersonId, pose: Pose = 'idle', adult?: boolean): { x: number; y: number; r: number } {
  const b = buildFor(who, adult);
  const sitDrop = pose === 'sit' ? (b.kid ? 34 : 58) : 0;
  return { x: 3, y: b.headY + sitDrop, r: b.headR };
}

function costume(who: PersonId, adult: boolean | undefined, p: Palette, b: Build): string {
  const sy = b.shoulderY, hy = b.hipY, sw = b.shoulderW, hw = b.hipW;
  const ln = `stroke="${p.line}" stroke-opacity="0.45" stroke-width="1"`;
  if (who === 'miles' && !adult) {
    let s = '';
    for (let i = 1; i <= 3; i++) s += `<path d="M${-sw + 1} ${sy + i * 10} H${sw - 1}" stroke="${p.accent}" stroke-width="3.2" opacity="0.85"/>`;
    return s + `<path d="M-7 ${sy + 0.5} Q0 ${sy + 7} 7 ${sy + 0.5}" fill="${p.topShade}" ${ln}/>`;
  }
  if (who === 'miles' && adult) {
    return `<path d="M-14 ${sy + 1} Q0 ${sy + 14} 14 ${sy + 1}" fill="${p.topShade}" ${ln}/><path d="M-5 ${sy + 8} v16 M5 ${sy + 8} v14" stroke="#d9dce2" stroke-width="1.6"/>` +
      `<path d="M-15 ${hy - 28} Q0 ${hy - 22} 16 ${hy - 28} L14 ${hy - 6} L-12 ${hy - 6} Z" fill="${p.topShade}" opacity="0.7" ${ln}/>`;
  }
  if (who === 'mom') {
    return `<path d="M-9 ${sy} L0 ${sy + 18} L9 ${sy} Z" fill="${p.skin}"/><path d="M-9 ${sy} L0 ${sy + 18} L9 ${sy}" fill="none" ${ln}/>` +
      `<path d="M${-sw} ${sy + 8} Q${-sw} ${sy} ${-sw + 8} ${sy} L-9 ${sy} L-2 ${hy + 4} L${-hw} ${hy + 4} Z" fill="${p.accent}" ${ln}/>` +
      `<path d="M${sw} ${sy + 8} Q${sw} ${sy} ${sw - 8} ${sy} L9 ${sy} L4 ${hy + 4} L${hw} ${hy + 4} Z" fill="${p.accent}" ${ln}/>` +
      `<g fill="#8a6a2e"><circle cx="-4" cy="${sy + 30}" r="1.4"/><circle cx="-3" cy="${sy + 46}" r="1.4"/></g>`;
  }
  if (who === 'dad') {
    return `<g stroke="#5e2213" stroke-width="2.2" opacity="0.4"><path d="M${-sw + 2} ${sy + 18} H${sw - 2}"/><path d="M${-sw + 2} ${sy + 40} H${sw - 2}"/><path d="M${-hw} ${sy + 62} H${hw}"/><path d="M-10 ${sy} V${hy + 4}"/><path d="M12 ${sy} V${hy + 4}"/></g>` +
      `<path d="M-10 ${sy - 1} L-1 ${sy + 10} L-12 ${sy + 10} Z M10 ${sy - 1} L2 ${sy + 10} L13 ${sy + 9} Z" fill="${p.topShade}" ${ln}/>` +
      `<path d="M1 ${sy + 10} V${hy}" stroke="${p.topShade}" stroke-width="1.4"/><g fill="#efe2cc"><circle cx="2.6" cy="${sy + 22}" r="1.3"/><circle cx="2.6" cy="${sy + 40}" r="1.3"/><circle cx="2.6" cy="${sy + 58}" r="1.3"/></g>`;
  }
  if (who === 'tess') {
    return `<path d="M-9 ${sy - 1} Q0 ${sy + 8} 9 ${sy - 1} L11 ${sy + 4} Q0 ${sy + 13} -11 ${sy + 4} Z" fill="${p.topShade}" ${ln}/>` +
      `<path d="M1 ${sy + 8} V${hy + 4}" stroke="${p.topShade}" stroke-width="1.6"/><g fill="${p.topShade}"><circle cx="4" cy="${sy + 18}" r="1.6"/><circle cx="4" cy="${sy + 28}" r="1.6"/></g>` +
      `<rect x="-14" y="${sy + 22}" width="9" height="6" rx="1" fill="${p.topShade}" opacity="0.7"/>`;
  }
  if (who === 'vega') {
    return `<path d="M${-sw + 3} ${sy + 1} Q0 ${sy + 16} ${sw - 3} ${sy + 1} L${sw - 6} ${sy + 12} Q0 ${sy + 24} ${-sw + 6} ${sy + 12} Z" fill="${p.accent}" ${ln}/>` +
      `<path d="M${sw - 10} ${sy + 12} l4 24 l-6 -2 z" fill="${p.accent}" ${ln}/><path d="M1 ${sy + 20} V${hy}" stroke="${p.topShade}" stroke-width="1.4"/><g fill="#d9cfa8"><circle cx="3.6" cy="${sy + 34}" r="1.6"/><circle cx="3.6" cy="${sy + 52}" r="1.6"/></g>`;
  }
  return '';
}

export function figure(o: FigureOpts): string {
  const who = o.who;
  const b = buildFor(who, o.adult);
  const p = who === 'miles' && o.adult ? PAL.milesAdult : PAL[who];
  const expr = o.expr ?? 'neutral';
  const pose = o.pose ?? 'idle';
  const g = poseGeo(pose, b);
  const sitDrop = g.sit ? (b.kid ? 34 : 58) : 0;
  const r = b.headR;

  // Legs (outlined tubes) and shoes
  let legs: string;
  const shoe = (x: number, y: number, far: boolean) =>
    `<path d="M${f1(x - b.leg * 0.55)} ${f1(y + 1)} Q${f1(x - b.leg * 0.6)} ${f1(y - b.leg * 0.75)} ${f1(x + b.leg * 0.2)} ${f1(y - b.leg * 0.7)} Q${f1(x + b.leg * 1.25)} ${f1(y - b.leg * 0.45)} ${f1(x + b.leg * 1.2)} ${f1(y + 1)} Z" fill="${far ? shadeHex(p.shoes, -0.15) : p.shoes}" stroke="${p.line}" stroke-opacity="0.6" stroke-width="1.1"/>` +
    `<path d="M${f1(x - b.leg * 0.5)} ${f1(y)} H${f1(x + b.leg * 1.15)}" stroke="#f2ede4" stroke-width="1.6" opacity="${who === 'miles' && !o.adult ? 0.9 : 0.25}"/>`;
  if (g.sit) {
    const kneeX = b.kid ? 26 : 40;
    const farD = `M${f1(-b.hipW * 0.4)} ${f1(b.hipY + sitDrop)} L${f1(kneeX - 6)} ${f1(b.hipY + sitDrop + 2)} L${f1(kneeX - 4)} -3`;
    const nearD = `M${f1(b.hipW * 0.4)} ${f1(b.hipY + sitDrop)} L${f1(kneeX + 2)} ${f1(b.hipY + sitDrop + 2)} L${f1(kneeX + 4)} -3`;
    legs = `<g class="legs">${tube(farD, shadeHex(p.legs, -0.12), b.leg, p.line, 0.06)}${shoe(kneeX - 6, -1, true)}${tube(nearD, p.legs, b.leg, p.line, 0.1)}${shoe(kneeX + 2, -1, false)}</g>`;
  } else {
    const farD = `M${f1(-b.hipW * 0.45)} ${f1(b.hipY)} L${f1(-b.hipW * 0.5)} ${f1(-b.leg * 0.5)}`;
    const nearD = `M${f1(b.hipW * 0.45)} ${f1(b.hipY)} L${f1(b.hipW * 0.55)} ${f1(-b.leg * 0.5)}`;
    legs = `<g class="legs">${tube(farD, shadeHex(p.legs, -0.12), b.leg, p.line, 0.06)}${shoe(-b.hipW * 0.5, -1, true)}${tube(nearD, p.legs, b.leg, p.line, 0.1)}${shoe(b.hipW * 0.55, -1, false)}</g>`;
  }

  // Torso
  const sy = b.shoulderY, hy = b.hipY, sw = b.shoulderW, hw = b.hipW, be = b.belly;
  const torsoD = `M${-sw} ${sy + 8} Q${-sw} ${sy} ${-sw + 8} ${sy} L${sw - 8} ${sy} Q${sw} ${sy} ${sw} ${sy + 8} Q${sw + be} ${(sy + hy) / 2 + 10} ${f1(hw + be * 0.4)} ${hy + 4} L${-hw} ${hy + 4} Q${f1(-sw - be * 0.3)} ${(sy + hy) / 2} ${-sw} ${sy + 8} Z`;
  const torso = `<g class="torso"><path d="${torsoD}" fill="${p.top}" stroke="${p.line}" stroke-opacity="0.6" stroke-width="1.3"/>${costume(who, o.adult, p, b)}<path d="${torsoD}" fill="url(#formShade)"/>` +
    `<path d="M${-hw} ${hy + 4} L${f1(hw + be * 0.4)} ${hy + 4}" stroke="${p.line}" stroke-opacity="0.35" stroke-width="2"/></g>`;

  const hb = hairSvg(who, p, r, o.adult);
  const neck = `<path d="M-5.5 ${b.headY + r - 8} L-5.5 ${sy + 3} L5.5 ${sy + 3} L5.5 ${b.headY + r - 8} Z" fill="${p.skinShade}"/><path d="M-6 ${sy - 2} Q0 ${sy + 3} 6 ${sy - 2}" fill="#000" opacity="0.12"/>`;
  const ear = `<g class="ear"><ellipse cx="${f1(-r * 0.86)}" cy="${f1(r * 0.16)}" rx="${f1(r * 0.17)}" ry="${f1(r * 0.25)}" fill="${p.skin}" stroke="${p.line}" stroke-opacity="0.5" stroke-width="1"/><path d="M${f1(-r * 0.84)} ${f1(r * 0.06)} q-${f1(r * 0.08)} ${f1(r * 0.1)} 0 ${f1(r * 0.22)}" stroke="${p.skinShade}" stroke-width="1.2" fill="none"/></g>`;
  const hp = headPath(r, b.kid);
  const skin = `<path d="${hp}" fill="${p.skin}" stroke="${p.line}" stroke-opacity="0.55" stroke-width="1.3"/>` +
    // soft far-side shading and a cheekbone highlight (light from the window side)
    `<path d="${hp}" fill="url(#headShade)"/>` +
    `<path d="M${f1(-r * 0.6)} ${f1(-r * 0.62)} Q${f1(r * 0.2)} ${f1(-r * 0.86)} ${f1(r * 0.9)} ${f1(-r * 0.4)}" stroke="${p.skinShade}" stroke-width="3" opacity="0.35" fill="none"/>`;
  const head = `<g class="head" transform="translate(0 ${b.headY})">${hb.back}${ear}${skin}${faceSvg(who, expr, p, b, who === 'miles' && !!o.adult)}${hb.front}</g>`;

  const upper = `<g class="upper" style="transform: translate(0px, ${sitDrop + g.shoulderDrop}px) rotate(${g.lean}deg); transform-origin: 0px ${b.hipY}px">` +
    arm(g.far, p, b, 'arm arm-far', true) + neck + torso + head + arm(g.near, p, b, 'arm arm-near', false) + handProp(g, b) + `</g>`;

  return `<g class="figure who-${who}${o.adult ? ' adult' : ''} expr-${expr} pose-${pose}">${legs}${upper}</g>`;
}

function shadeHex(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v + (amt < 0 ? v * amt : (255 - v) * amt))));
  const r = ch((n >> 16) & 255), g = ch((n >> 8) & 255), b = ch(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

export function castFigure(c: CastCue): string {
  return figure({ who: c.who, expr: c.expr, pose: c.pose, adult: c.adult });
}

export function shadowDefs(): string {
  return `<linearGradient id="formShade" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0.22"/><stop offset="0.42" stop-color="#000" stop-opacity="0"/><stop offset="0.8" stop-color="#fff" stop-opacity="0.07"/><stop offset="1" stop-color="#000" stop-opacity="0.1"/></linearGradient>` +
    `<linearGradient id="headShade" x1="0" x2="1" y1="0" y2="0.3"><stop offset="0" stop-color="#7a3f28" stop-opacity="0.26"/><stop offset="0.38" stop-color="#7a3f28" stop-opacity="0"/><stop offset="1" stop-color="#7a3f28" stop-opacity="0.04"/></linearGradient>` +
    `<radialGradient id="irisShade"><stop offset="0.5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.45"/></radialGradient>` +
    `<radialGradient id="blush"><stop offset="0" stop-color="#ec6f62" stop-opacity="0.9"/><stop offset="1" stop-color="#ec6f62" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="aoDown" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#2a1a0e" stop-opacity="0.3"/><stop offset="1" stop-color="#2a1a0e" stop-opacity="0"/></linearGradient>` +
    `<linearGradient id="aoUp" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#2a1a0e" stop-opacity="0"/><stop offset="1" stop-color="#2a1a0e" stop-opacity="0.14"/></linearGradient>` +
    `<linearGradient id="aoSide" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#2a1a0e" stop-opacity="0"/><stop offset="1" stop-color="#2a1a0e" stop-opacity="0.2"/></linearGradient>` +
    `<radialGradient id="floorShadow"><stop offset="0" stop-color="#22160d" stop-opacity="0.38"/><stop offset="0.7" stop-color="#22160d" stop-opacity="0.12"/><stop offset="1" stop-color="#22160d" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="stubble" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#5a3c2a" stop-opacity="0"/><stop offset="0.45" stop-color="#5a3c2a" stop-opacity="0.12"/><stop offset="1" stop-color="#5a3c2a" stop-opacity="0.26"/></linearGradient>` +
    `<radialGradient id="contact"><stop offset="0" stop-color="#1b1410" stop-opacity="0.45"/><stop offset="0.6" stop-color="#1b1410" stop-opacity="0.16"/><stop offset="1" stop-color="#1b1410" stop-opacity="0"/></radialGradient>`;
}
