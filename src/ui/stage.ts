/**
 * Stage: composes a room and its cast into layered SVG planes and moves an
 * eased camera between a wide establishing shot and reaction/detail shots.
 * Parallax comes from giving each plane a different depth.
 */
import type { ArtCue, CastCue, GameState } from '../engine/types';
import { visibleCast } from '../engine/text';
import { castFigure, figure, headOffset, shadowDefs } from './art/characters';
import { roomArt, STAGE_H, STAGE_W, type RoomArt } from './art/rooms';

const DEPTH = { back: 0.55, mid: 1, front: 1.35 } as const;
type PlaneName = keyof typeof DEPTH;

export interface StageOpts { reduced: boolean }

export class Stage {
  readonly el: HTMLElement;
  private svg: SVGSVGElement | null = null;
  private key = '';
  private room: RoomArt | null = null;
  private planes: Partial<Record<PlaneName, SVGGElement>> = {};
  private fxTimer = 0;
  private last: { shot: ArtCue['shot']; focus: string | undefined; cast: CastCue[] } | null = null;

  constructor(el: HTMLElement) {
    this.el = el;
    // Re-frame instantly when the stage changes size (text grows, rotation).
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(() => { if (this.last) this.setCamera(this.last.shot, this.last.focus, this.last.cast, true); }).observe(el);
    }
  }

  /** The part of the 480×400 scene the stage element actually shows (slice fit). */
  private visible(): { w: number; h: number } {
    const w = this.el.clientWidth || STAGE_W, h = this.el.clientHeight || STAGE_H;
    const k = Math.max(w / STAGE_W, h / STAGE_H);
    return { w: Math.min(STAGE_W, w / k), h: Math.min(STAGE_H, h / k) };
  }

  /** Close shots: if a nearby head would be sliced by the top edge, tilt up
   *  (never so far that the subject leaves the frame). */
  private keepHeads(f: { x: number; y: number }, cast: CastCue[], zoom: number, vis: { w: number; h: number }) {
    const room = this.room!;
    const hw = vis.w / (2 * zoom), hh = vis.h / (2 * zoom);
    const subjectY = f.y;
    for (const c of cast) {
      const m = room.marks[c.at];
      if (!m) continue;
      const h = headOffset(c.who, c.pose, c.adult);
      const hx = m.x + h.x * m.s;
      if (Math.abs(hx - f.x) > hw * 0.9) continue;
      const top = m.y + (h.y - h.r * 1.45) * m.s;
      const headBottom = m.y + (h.y + h.r) * m.s;
      if (top < f.y - hh + 4 && headBottom > f.y - hh) {
        f.y = Math.max(top + hh - 4, subjectY - hh * 0.7, f.y - hh);
      }
    }
  }

  /** Wide shot: keep the room centred, but slide so every head stays in frame. */
  private wideFocus(cast: CastCue[], visH: number): { x: number; y: number } {
    const room = this.room!;
    let top = Infinity, bottom = -Infinity;
    for (const c of cast) {
      const m = room.marks[c.at];
      if (!m) continue;
      const h = headOffset(c.who, c.pose, c.adult);
      top = Math.min(top, m.y + (h.y - h.r * 1.45) * m.s);
      bottom = Math.max(bottom, m.y + 4);
    }
    let y = STAGE_H / 2;
    if (top < Infinity) {
      const half = visH / 2 - 6;
      if (bottom - top <= half * 2) y = Math.min(Math.max(y, bottom - half), top + half);
      else y = top + half; // can't fit everyone: favour faces over feet
    }
    return { x: STAGE_W / 2, y };
  }

  render(art: ArtCue, state: GameState | null, opts: StageOpts): void {
    const cast = state ? visibleCast(art.cast, state) : art.cast.filter((c) => !c.when);
    const props = new Set(art.props ?? []);
    const starLit = !(props.has('porch-star-dark'));
    const key = `${art.room}|${art.light}`;
    const room = roomArt(art.room, { light: art.light, props, starLit });
    this.room = room;
    const sameRoom = key === this.key && this.svg;

    const planes = this.planeMarkup(room, cast, art);
    if (sameRoom && this.svg) {
      for (const name of Object.keys(planes) as PlaneName[]) {
        const g = this.planes[name];
        if (g) g.innerHTML = planes[name];
      }
      this.applyTint(room);
    } else {
      const old = this.svg;
      const svg = this.buildSvg(planes, room);
      this.el.appendChild(svg);
      this.svg = svg;
      this.key = key;
      // Start wide, then ease to the requested shot (establishing move).
      this.setCamera('wide', undefined, cast, true);
      if (old) {
        svg.classList.add('fade-in');
        old.classList.add('fade-out');
        window.setTimeout(() => old.remove(), opts.reduced ? 10 : 420);
      }
    }
    const target = art.shot;
    const apply = () => this.setCamera(target, art.focus, cast, false);
    if (opts.reduced) apply();
    else requestAnimationFrame(() => requestAnimationFrame(apply));
    this.fx(art.fx, opts);
  }

  private planeMarkup(room: RoomArt, cast: CastCue[], art: ArtCue): Record<PlaneName, string> {
    const behind: string[] = [], front: string[] = [];
    const sorted = [...cast].sort((a, b) => (room.marks[a.at]?.y ?? 0) - (room.marks[b.at]?.y ?? 0));
    for (const c of sorted) {
      const m = room.marks[c.at] ?? { x: 240, y: 360, s: 1, z: 'front' as const };
      const flip = (c.facing ?? 'right') === 'left' ? -1 : 1;
      const delay = (c.who.length * 0.7) % 4;
      const shadowW = c.adult && c.who === 'miles' ? 40 : c.who === 'miles' || c.who === 'tess' ? 24 : 32;
      const g = `<g class="actor actor-${c.who}" data-who="${c.who}" transform="translate(${m.x} ${m.y}) scale(${m.s})">` +
        `<ellipse class="contact" cx="0" cy="0" rx="${shadowW}" ry="7" fill="url(#contact)"/>` +
        `<g transform="scale(${flip} 1)" style="--blink-delay:${delay}s">${castFigure(c)}</g></g>`;
      (m.z === 'behind' ? behind : front).push(g);
    }
    let back = room.back;
    const atMirror = cast.find((c) => c.who === 'miles' && c.at === 'mirror');
    if (atMirror) {
      const refl = figure({ who: 'miles', expr: atMirror.expr, pose: 'idle' });
      back = back.replace('<g class="reflection" opacity="0.75" transform="translate(326 214) scale(0.42)"></g>',
        `<g clip-path="url(#mirrorClip)"><g class="reflection" opacity="0.85" transform="translate(334 262) scale(-0.62 0.62)">${refl}</g></g>`);
    }
    const props = art.props ?? [];
    const starPop = art.fx === 'starPop' ? `<g class="star-pop">${'' /* overlay drawn via CSS on .porch-star */}</g>` : '';
    return {
      back,
      mid: room.midBehind + behind.join('') + room.midFront + front.join('') + starPop + (props.includes('envelope') ? '' : ''),
      front: room.front,
    };
  }

  private buildSvg(planes: Record<PlaneName, string>, room: RoomArt): SVGSVGElement {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${STAGE_W} ${STAGE_H}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    svg.setAttribute('class', 'stage-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML =
      `<defs>${shadowDefs()}<filter id="dof" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2.2"/></filter>` +
      `<clipPath id="mirrorClip"><rect x="296" y="114" width="58" height="140" rx="4"/></clipPath>` +
      `<radialGradient id="vignette" cx="50%" cy="45%" r="70%"><stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#140f0b" stop-opacity="0.42"/></radialGradient></defs>` +
      `<g class="drift">` +
      `<g class="plane plane-back">${planes.back}</g>` +
      `<g class="plane plane-mid">${planes.mid}</g>` +
      `<g class="plane plane-front">${planes.front}</g>` +
      `</g>` +
      `<rect class="tint" width="${STAGE_W}" height="${STAGE_H}"/>` +
      `<rect class="vignette" width="${STAGE_W}" height="${STAGE_H}" fill="url(#vignette)"/>`;
    this.planes = {
      back: svg.querySelector('.plane-back') as SVGGElement,
      mid: svg.querySelector('.plane-mid') as SVGGElement,
      front: svg.querySelector('.plane-front') as SVGGElement,
    };
    this.svg = svg;
    this.applyTint(room);
    return svg;
  }

  private applyTint(room: RoomArt) {
    const t = this.svg?.querySelector('.tint') as SVGRectElement | null;
    if (!t) return;
    t.setAttribute('fill', room.tint.color);
    t.setAttribute('opacity', String(room.tint.opacity));
    t.style.mixBlendMode = room.tint.blend;
  }

  /** Where the camera should look for a focus id. */
  private focusPoint(focus: string | undefined, cast: CastCue[]): { x: number; y: number; face?: boolean } {
    const room = this.room!;
    if (!focus) return { x: STAGE_W / 2, y: STAGE_H / 2 };
    const actor = cast.find((c) => c.who === focus);
    if (actor) {
      const m = room.marks[actor.at];
      if (m) {
        const h = headOffset(actor.who, actor.pose, actor.adult);
        return { x: m.x + h.x * m.s, y: m.y + (h.y + 14) * m.s, face: true };
      }
    }
    return room.hotspots[focus] ?? { x: STAGE_W / 2, y: STAGE_H / 2 };
  }

  setCamera(shot: ArtCue['shot'], focus: string | undefined, cast: CastCue[], instant: boolean): void {
    if (!this.svg) return;
    this.last = { shot, focus, cast };
    const zoom = shot === 'wide' ? 1 : shot === 'reaction' ? 1.75 : 2.5;
    const vis = this.visible();
    const f = shot === 'wide' ? this.wideFocus(cast, vis.h) : { ...this.focusPoint(focus, cast) };
    // Faces sit on the upper third line rather than dead centre, so people
    // nearby keep their shoulders in frame instead of becoming floating heads.
    if ('face' in f && f.face) f.y += (0.13 * vis.h) / zoom;
    if (shot !== 'wide') this.keepHeads(f, cast, zoom, vis);
    for (const name of Object.keys(DEPTH) as PlaneName[]) {
      const g = this.planes[name];
      if (!g) continue;
      const d = DEPTH[name];
      const z = 1 + (zoom - 1) * d;
      let fx = STAGE_W / 2 + (f.x - STAGE_W / 2) * d;
      let fy = STAGE_H / 2 + (f.y - STAGE_H / 2) * d;
      const hw = vis.w / (2 * z), hh = vis.h / (2 * z);
      fx = Math.max(hw, Math.min(STAGE_W - hw, fx));
      fy = Math.max(hh, Math.min(STAGE_H - hh, fy));
      const tx = STAGE_W / 2 - fx * z, ty = STAGE_H / 2 - fy * z;
      g.style.transition = instant ? 'none' : '';
      g.style.transform = `matrix(${z}, 0, 0, ${z}, ${tx}, ${ty})`;
    }
    this.svg.dataset.shot = shot;
  }

  private fx(fx: string | undefined, opts: StageOpts) {
    if (!this.svg) return;
    window.clearTimeout(this.fxTimer);
    this.svg.classList.remove('fx-knock', 'fx-ring', 'fx-starPop', 'fx-starGlow', 'fx-print');
    if (!fx) return;
    void this.svg.getBoundingClientRect();
    this.svg.classList.add(`fx-${fx}`);
    if (!opts.reduced) this.fxTimer = window.setTimeout(() => this.svg?.classList.remove(`fx-${fx}`), 2600);
  }
}
