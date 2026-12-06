/**
 * UI controller. Reads GameState, asks the engine to commit or advance, saves
 * after every change, and renders: title → prologue → scene → result → … →
 * summary → checkpoint. Menus and reading never count as decisions.
 */
import { CONTENT, INDEX } from '../content/index';
import { PROLOGUE, type Beat } from '../content/prologue';
import { evaluate } from '../engine/conditions';
import { advance, commitChoice, newGame, PERSON_NAME, resolveScene, STAT_LABEL } from '../engine/engine';
import { latestAt } from '../engine/market';
import { fmtCents, fmtSats, formatQuote, valueCents } from '../engine/money';
import { BUDGET_SECONDS, buildPlan } from '../engine/plan';
import { newSeed } from '../engine/rng';
import { browserKV, getActive, readSave, readSaveMeta, setActive, writeSave, type KV, type SaveName } from '../engine/save';
import { renderLines } from '../engine/text';
import { fmtStoryClock, fmtStoryDate } from '../engine/time';
import type { ArtCue, Delta, GameState, Line, ResolvedOption, StatPath } from '../engine/types';
import { playFx, setSound, sfx } from './audio';
import { esc } from './dom';
import { exhibitHtml, pcScreen } from './screens';
import { applySettings, loadSettings, reducedMotion, saveSettings, type Settings } from './settings';
import { Stage } from './stage';
import { cuesFor, VoicePlayer, type VoiceCue, type VoiceStatus } from '../voice/player';

const SPEAKER: Record<string, string> = { ...PERSON_NAME, narrator: '', caption: '' };
const PLAN = buildPlan();

export class App {
  private kv: KV;
  readonly persistent: boolean;
  private settings: Settings;
  private active: SaveName;
  state: GameState | null = null;
  private stage: Stage;
  private root: HTMLElement;
  private hud: HTMLElement;
  private meters: HTMLElement;
  private panel: HTMLElement;
  private stageWrap: HTMLElement;
  private committing = false;
  private shownAt = 0;
  private lastDateCard = '';
  readonly voice: VoicePlayer;
  private voiceBar: HTMLElement;
  private voiceHide = 0;
  /** Set by a deliberate tap (choice, Next, Back). Restored screens stay silent. */
  private autoSpeak = false;

  constructor(root: HTMLElement, kv?: KV) {
    const b = kv ? { kv, persistent: true } : browserKV();
    this.kv = b.kv;
    this.persistent = b.persistent;
    this.settings = loadSettings(this.kv);
    applySettings(this.settings);
    setSound(this.settings.sound);
    this.active = getActive(this.kv);
    this.root = root;
    root.innerHTML = `
      <header class="hud" aria-label="Status"></header>
      <main class="stage-wrap"><div class="stage"></div></main>
      <section class="panel" aria-live="polite"></section>`;
    this.hud = root.querySelector('.hud')!;
    this.meters = document.createElement('div');
    this.meters.className = 'meters';
    this.hud.after(this.meters);
    this.stageWrap = root.querySelector('.stage-wrap')!;
    this.stage = new Stage(root.querySelector('.stage')!);
    this.panel = root.querySelector('.panel')!;
    this.voiceBar = document.createElement('div');
    this.voiceBar.className = 'voice-bar';
    this.voiceBar.hidden = true;
    this.voiceBar.setAttribute('role', 'region');
    this.voiceBar.setAttribute('aria-label', 'Spoken line');
    this.voiceBar.innerHTML = `<p class="vb-text" aria-live="polite"><span class="vb-who"></span><span class="vb-sub"></span><span class="vb-note"></span></p>
      <div class="vb-ctl">
        <button type="button" data-v="replay" aria-label="Replay line" title="Replay line">↻</button>
        <button type="button" data-v="skip" aria-label="Skip voice" title="Skip">⏭</button>
        <button type="button" data-v="mute" aria-label="Mute voices" title="Mute voices">🔇</button>
      </div>`;
    this.voiceBar.addEventListener('click', (e) => {
      const v = (e.target as HTMLElement).closest('button')?.dataset.v;
      if (v === 'replay') { this.voice.unlock(); this.voice.replay(); }
      if (v === 'skip') this.voice.stop();
      if (v === 'mute') this.setVoices(false);
    });
    // The bar docks at the top of the text panel (inserted when a line starts), so the art stays clear.
    this.voice = new VoicePlayer({
      line: (cue) => this.showVoiceLine(cue),
      speaking: (who) => this.stageWrap.querySelectorAll<SVGGElement>('.actor').forEach((a) => a.classList.toggle('speaking', !!who && a.dataset.who === who)),
      status: (st, cue) => this.voiceStatus(st, cue),
    }, !this.settings.voices);
    // Backgrounding, page hide and portal/host signals stop speech and any queued reply.
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.voice.stop(); });
    window.addEventListener('pagehide', () => this.voice.stop());
    window.addEventListener('message', (e) => {
      const t = (e.data as { tdsy?: string } | null)?.tdsy;
      if (t === 'pause') this.voice.stop();
      if (t === 'mute') this.setVoices(false);
      if (t === 'unmute') this.setVoices(true);
    });
    document.addEventListener('keydown', (e) => this.onKey(e));
    (window as unknown as { __tdsy: App }).__tdsy = this;
  }

  get reduced(): boolean {
    return reducedMotion(this.settings);
  }

  // ---------------------------------------------------------------- persistence
  private save(): void {
    if (this.state) writeSave(this.kv, this.active, this.state);
  }

  start(): void {
    this.renderTitle();
  }

  // ---------------------------------------------------------------- title
  renderTitle(): void {
    this.state = null;
    this.voice.stop();
    this.root.classList.add('no-hud');
    this.meters.hidden = true;
    this.hud.innerHTML = '';
    this.stage.render({
      room: 'porch', light: 'night', shot: 'wide',
      cast: [
        { who: 'mom', at: 'door', expr: 'smile', pose: 'idle', facing: 'right' },
        { who: 'dad', at: 'rail', expr: 'smile', pose: 'idle', facing: 'left' },
        { who: 'miles', at: 'steps', expr: 'smile', pose: 'relax', facing: 'right' },
      ],
      props: ['porch-star'],
    }, null, { reduced: this.reduced });
    this.stageWrap.querySelectorAll('.monitor-tap,.stage-hit,.caption-bubble,.decision-tag,.title-card').forEach((n) => n.remove());
    const main = readSaveMeta(this.kv, 'main');
    const replay = readSaveMeta(this.kv, 'replay');
    const desc = (s: GameState) => s.phase === 'checkpoint' || s.phase === 'summary'
      ? 'Friday complete — checkpoint saved'
      : s.phase === 'prologue' ? 'Prologue' : `${fmtStoryDate(s.time)}, ${fmtStoryClock(s.time)} · decision ${s.slot}`;
    const card = document.createElement('div');
    card.className = 'title-card';
    card.innerHTML = `
      <h1>Ten Dollars, <span>Sixteen Years</span></h1>
      <p>Dayton, Ohio. Miles is twenty-four, then eight again, with ten dollars and everything he remembers.</p>
      ${main ? `<div class="save-line">Main life: ${esc(desc(main.state))}</div>` : ''}
      <div class="btn-row" style="flex-direction:column">
        ${main ? `<button class="btn" data-act="resume-main">Resume</button>` : ''}
        <button class="btn ${main ? 'ghost' : ''}" data-act="new-main">${main ? 'Start a new life' : 'Begin'}</button>
        ${replay ? `<button class="btn ghost" data-act="resume-replay">Resume replay · ${esc(desc(replay.state))}</button>` : ''}
        <button class="btn ghost" data-act="new-replay">Replay Friday (separate save)</button>
        <button class="btn ghost" data-act="settings">Settings</button>
      </div>
      <button class="voice-toggle" data-act="voices" aria-pressed="${this.settings.voices}">${this.settings.voices ? '🔊 Voices on' : '🔇 Voices off'}</button>
      ${this.persistent ? '' : `<p class="credits">This browser blocks local storage, so progress lasts until you close the page.</p>`}
      <p class="credits">An original story. BTC closes: <a href="https://github.com/Maketocom/bitcoin-historical-returns" target="_blank" rel="noopener">Maketo</a>, CC BY 4.0. Offline after first load.</p>`;
    card.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest('button')?.dataset.act;
      if (!act) return;
      sfx.tap();
      if (act === 'voices') {
        this.setVoices(!this.settings.voices);
        const b = card.querySelector<HTMLButtonElement>('[data-act="voices"]')!;
        b.setAttribute('aria-pressed', String(this.settings.voices));
        b.textContent = this.settings.voices ? '🔊 Voices on' : '🔇 Voices off';
        return;
      }
      this.voice.unlock(); // Start/Resume is the gesture that lets speech play
      if (act === 'resume-main') this.resume('main');
      if (act === 'resume-replay') this.resume('replay');
      if (act === 'new-main') {
        if (!main) return this.begin('main');
        // An in-page dialog: native confirm() is refused in sandboxed frames and some webviews.
        const sheet = this.openSheet(`<h2>Start a new life?</h2>
          <p>Your main save will be replaced. Replay saves are separate.</p>
          <div class="btn-row" style="margin-top:12px"><button class="btn ghost" data-close>Keep my save</button><button class="btn" data-act="confirm-new">Start over</button></div>`);
        sheet.querySelector('[data-act="confirm-new"]')!.addEventListener('click', () => { sheet.remove(); this.begin('main'); });
      }
      if (act === 'new-replay') this.begin('replay');
      if (act === 'settings') this.openSettings();
    });
    this.stageWrap.appendChild(card);
    this.panel.innerHTML = '';
    this.panel.hidden = true;
    (card.querySelector('button') as HTMLButtonElement)?.focus({ preventScroll: true });
  }

  begin(name: SaveName): void {
    this.active = name;
    setActive(this.kv, name);
    this.state = newGame(CONTENT, { seed: newSeed(), saveName: name });
    this.save();
    this.enterGame();
  }

  resume(name: SaveName): void {
    const s = readSave(this.kv, name);
    if (!s) return this.renderTitle();
    this.active = name;
    setActive(this.kv, name);
    this.state = s;
    this.enterGame();
  }

  private enterGame(): void {
    this.stageWrap.querySelector('.title-card')?.remove();
    this.root.classList.remove('no-hud');
    this.panel.hidden = false;
    this.render();
  }

  // ---------------------------------------------------------------- dispatcher
  render(): void {
    const s = this.state;
    if (!s) return this.renderTitle();
    this.renderHud();
    this.voice.stop(); // navigation always silences the previous screen
    if (s.phase !== 'prologue') this.root.querySelectorAll('.date-overlay').forEach((n) => n.remove());
    this.stageWrap.querySelectorAll('.monitor-tap,.stage-hit,.caption-bubble,.decision-tag').forEach((n) => n.remove());
    this.panel.classList.remove('tall');
    switch (s.phase) {
      case 'prologue': return this.renderPrologue();
      case 'scene': return this.renderScene();
      case 'result': return this.renderResult();
      case 'summary': return this.renderSummary();
      case 'checkpoint': return this.renderCheckpoint();
    }
  }

  private renderHud(): void {
    const s = this.state!;
    const m = s.money;
    const inPrologue = s.phase === 'prologue';
    const beat = inPrologue ? PROLOGUE[Math.min(s.prologueStep, PROLOGUE.length - 1)] : null;
    const is2026 = beat?.art.room === 'apartment';
    const date = is2026 ? 'Mon Nov 30, 2026' : fmtStoryDate(s.time);
    const clock = is2026 ? '9:14 p.m. · Dayton, OH' : `${fmtStoryClock(s.time)} · Dayton, OH`;
    this.hud.innerHTML = `
      <button class="card-navy date-card" data-act="status" aria-label="Date ${esc(date)}, ${esc(clock)}. Open status.">
        <div class="d">${esc(date)}</div><div class="t">${esc(clock)}</div>
      </button>
      <button class="card-navy money-card" data-act="status" aria-label="Cash ${fmtCents(m.cashCents)}. Household ${fmtCents(m.bankCents)}. ${fmtSats(m.sats)} sats. Open status.">
        <div class="m">${is2026 ? '$38.17' : fmtCents(m.cashCents)} <span style="font-size:.7em;color:#c9d3e6">cash</span></div>
        <div class="b">${is2026 ? 'rent due Thu · $740' : `Bank ${m.bankLinkedBy ? fmtCents(m.bankCents) : '—'} · <strong>₿ ${fmtSats(m.sats)}</strong> sats`}</div>
      </button>
      <button class="card-navy menu-btn" data-act="menu" aria-label="Menu">☰</button>`;
    this.hud.onclick = (e) => {
      const act = (e.target as HTMLElement).closest('button')?.dataset.act;
      if (act === 'status') this.openStatus();
      if (act === 'menu') this.openMenu();
    };
    const st = s.stats;
    this.meters.hidden = inPrologue || !this.settings.meters;
    this.meters.innerHTML = [
      `Mom <b>${st['trust.mom']}/5</b>`, `Dad <b>${st['trust.dad']}/5</b>`, `School <b>${st.school}/5</b>`, `Energy <b>${st.energy}</b>`,
    ].map((t) => `<span class="meter">${t}</span>`).join('');
  }

  private dateCard(date: string, place: string): void {
    const key = date + place;
    if (this.lastDateCard === key) return;
    this.lastDateCard = key;
    const o = document.createElement('div');
    o.className = 'date-overlay';
    o.setAttribute('role', 'status');
    o.innerHTML = `<div class="inner"><div class="d">${esc(date)}</div><div class="p">${esc(place)}</div></div>`;
    o.addEventListener('click', () => o.remove());
    this.root.appendChild(o);
    window.setTimeout(() => o.remove(), this.reduced ? 1200 : 1900);
  }

  private linesHtml(lines: Line[], reveal: boolean): string {
    return lines.map((l, i) => {
      const sp = l.speaker ?? 'narrator';
      const who = SPEAKER[sp] ?? '';
      const cls = sp === 'narrator' ? 'narrator' : sp === 'caption' ? 'caption' : l.thought ? 'speech thought' : 'speech';
      const label = who && l.thought ? `${who} (thought)` : who;
      return `<p class="line ${cls}${l.voice ? ' voiced' : ''}${reveal ? ' reveal' : ''}"${l.voice ? ` data-voice="${esc(l.voice)}"` : ''} style="${reveal ? `animation-delay:${i * 260}ms` : ''}">${label ? `<span class="who">${esc(label)}</span>` : ''}${esc(l.text)}</p>`;
    }).join('');
  }

  // ---------------------------------------------------------------- prologue
  private renderPrologue(): void {
    const s = this.state!;
    const step = Math.min(s.prologueStep, PROLOGUE.length - 1);
    const beat: Beat = PROLOGUE[step];
    if (beat.card) this.dateCard(beat.card.date, beat.card.place);
    this.stage.render(beat.art, s, { reduced: this.reduced });
    playFx(beat.art.fx);
    if (beat.art.fx === 'knock') this.caption('[Two knocks]');
    if (beat.computer) this.monitorButton(() => this.openComputer(beat.computer!, null), 'Look at the screen');
    const last = step === PROLOGUE.length - 1;
    this.panel.innerHTML = `
      <div class="grip"></div>
      <div class="lines">${this.linesHtml([beat], true)}</div>
      <div class="sticky-foot">
        ${step === 0 ? `<button class="btn ghost" data-act="skip">Skip prologue</button>` : `<button class="btn ghost" data-act="back" aria-label="Previous line">Back</button>`}
        <button class="btn amber" data-act="next">${last ? 'Begin Friday' : 'Next'}</button>
      </div>
      ${this.voiceCtlHtml(cuesFor([beat]))}
      <p class="sub-note" style="text-align:center;margin:8px 0 0">Prologue ${step + 1}/${PROLOGUE.length} · reading never counts as a decision</p>`;
    this.panel.onclick = (e) => {
      const act = (e.target as HTMLElement).closest('button')?.dataset.act;
      if (!act) return;
      sfx.tap();
      if (this.voiceCtl(act, cuesFor([beat]))) return;
      this.voice.unlock();
      if (act === 'next') { this.autoSpeak = true; this.prologueNext(); }
      if (act === 'back') { this.autoSpeak = true; s.prologueStep = Math.max(0, step - 1); this.save(); this.render(); }
      if (act === 'skip') { s.prologueStep = PROLOGUE.length; this.prologueNext(); }
    };
    this.speakIfAsked(cuesFor([beat]));
    this.focusPrimary();
  }

  private prologueNext(): void {
    const s = this.state!;
    if (s.prologueStep >= PROLOGUE.length - 1) {
      this.state = advance(s, INDEX);
      this.save();
      this.render();
      return;
    }
    s.prologueStep += 1;
    this.save();
    this.render();
  }

  // ---------------------------------------------------------------- scene
  private renderScene(): void {
    const s = this.state!;
    const scene = resolveScene(s, INDEX);
    const v = scene.variant;
    this.stage.render(v.art, s, { reduced: this.reduced });
    playFx(v.art.fx);
    if (v.art.fx === 'knock') this.caption('[Two knocks]');
    if (v.art.fx === 'ring') this.caption('[Phone ringing]');
    this.decisionTag(scene.slot.id);
    if (v.computer) this.monitorButton(() => this.openComputer(v.computer!.screen, scene.options), 'Look at the screen');
    const lines = renderLines(v.lines, s);
    this.panel.innerHTML = `
      <div class="grip"></div>
      <div class="lines">${this.linesHtml(lines, true)}</div>
      <p class="prompt" id="prompt">${esc(v.prompt)}</p>
      <ol class="choices" aria-labelledby="prompt">${scene.options.map((o, i) => `<li>${this.choiceHtml(o, i)}</li>`).join('')}</ol>`;
    this.bindChoices(this.panel, scene.options);
    if (this.settings.voices) this.voice.prefetch(scene.options.flatMap((o) => cuesFor(o.source.outcomes.flatMap((x) => x.lines))));
    this.autoSpeak = false;
    this.shownAt = performance.now();
    this.committing = false;
    this.panel.scrollTop = 0;
  }

  private choiceHtml(o: ResolvedOption, i: number): string {
    const tags = o.tags.map((t) => `<span class="tag ${/\$/.test(t) ? 'money' : ''}">${esc(t)}</span>`).join('');
    return `<button class="choice" data-option="${esc(o.id)}" aria-keyshortcuts="${i + 1}">
      <span class="k" aria-hidden="true">${i + 1}</span>
      <span class="lbl">${esc(o.label)}</span>
      <span class="hunch">${esc(o.hunch)}</span>
      ${tags ? `<span class="tags">${tags}</span>` : ''}
    </button>`;
  }

  private bindChoices(root: HTMLElement, options: ResolvedOption[]): void {
    root.querySelectorAll<HTMLButtonElement>('button.choice').forEach((b) => {
      b.addEventListener('click', () => this.choose(b.dataset.option!, options));
    });
  }

  choose(optionId: string, _options?: ResolvedOption[]): void {
    const s = this.state;
    if (!s || s.phase !== 'scene' || this.committing) return;
    this.committing = true;
    this.voice.unlock(); // inside the tap, before any await
    document.querySelectorAll<HTMLButtonElement>('button.choice').forEach((b) => {
      b.setAttribute('aria-disabled', 'true');
      if (b.dataset.option === optionId) b.classList.add('chosen');
    });
    const r = commitChoice(s, INDEX, s.slot, optionId, { decisionMs: Math.round(performance.now() - this.shownAt) });
    if (!r.ok) {
      this.committing = false;
      console.warn('Commit refused:', r.reason);
      this.render();
      return;
    }
    this.state = r.state;
    this.save(); // one write: choice, ledger, journal, callbacks, result, phase
    this.autoSpeak = true; // speech is presentation only; the commit above is already final
    if (r.result.txns.some((t) => t.kind === 'buy' || (t.kind === 'cash' && t.cents > 0))) sfx.coin(); else sfx.tap();
    document.querySelector('.pc-overlay')?.remove();
    window.setTimeout(() => this.render(), this.reduced ? 0 : 140);
  }

  // ---------------------------------------------------------------- result
  private resultArt(): ArtCue {
    const s = this.state!;
    const r = s.lastResult!;
    const slot = INDEX.slots.get(r.slot)!;
    const v = slot.variants.find((x) => x.id === r.variant)!;
    const over = r.art ?? {};
    const firstSpeaker = r.lines.find((l) => l.speaker && l.speaker !== 'narrator' && l.speaker !== 'caption')?.speaker;
    return {
      ...v.art,
      ...over,
      shot: over.shot ?? 'reaction',
      focus: over.focus ?? (typeof firstSpeaker === 'string' ? firstSpeaker : 'miles'),
      cast: over.cast ?? v.art.cast,
      props: over.props ?? v.art.props,
      fx: over.fx,
    };
  }

  private renderResult(): void {
    const s = this.state!;
    const r = s.lastResult!;
    const art = this.resultArt();
    this.stage.render(art, s, { reduced: this.reduced });
    playFx(art.fx);
    if (art.fx === 'starPop') this.caption('[Pop — the star goes dark]');
    if (art.fx === 'starGlow') this.caption('[8:00 — the star stays lit]');
    if (art.fx === 'print') this.caption('[Printer whirring]');
    this.decisionTag(r.slot);
    const verdictCls = r.hunchHeld === null ? 'open' : r.hunchHeld ? 'held' : 'missed';
    const mark = r.hunchHeld === null ? '…' : r.hunchHeld ? '✓' : '✗';
    const budget = BUDGET_SECONDS[r.kind];
    const secs = r.decisionMs != null ? (r.decisionMs / 1000).toFixed(1) : '—';
    const isLast = r.slot === '0010';
    this.panel.innerHTML = `
      <div class="grip"></div>
      <p class="sub-note" style="margin:0 0 6px">You chose: <b>${esc(r.optionLabel)}</b></p>
      <div class="lines">${this.linesHtml(r.lines, true)}</div>
      <div class="exhibit">${exhibitHtml(r.exhibit, r, s)}</div>
      <div class="verdict ${verdictCls}"><span class="mark" aria-hidden="true">${mark}</span>
        <p><span class="h">Hunch: “${esc(r.hunch)}”</span><br>${r.hunchHeld === null ? 'Not settled yet' : r.hunchHeld ? 'Held' : 'Didn’t hold'} — ${esc(r.hunchWhy)}</p></div>
      <div class="deltas" aria-label="What changed">${r.deltas.map((d) => this.deltaChip(d)).join('') || '<span class="delta">No meter moved — see notes</span>'}</div>
      <details class="analytics">
        <summary>Analytics for decision ${esc(r.slot)}</summary>
        ${this.analyticsHtml()}
        <p class="sub-note">Time on this decision: ${secs}s · pacing budget for a ${r.kind} decision: ${budget}s. Read at your own speed.</p>
      </details>
      ${this.voiceCtlHtml(cuesFor(r.lines))}
      <div class="sticky-foot"><button class="btn amber" data-act="continue">${isLast ? 'End of Friday' : 'Continue'}</button></div>`;
    const cues = cuesFor(r.lines);
    this.panel.onclick = (e) => {
      const act = (e.target as HTMLElement).closest('button')?.dataset.act;
      if (act && this.voiceCtl(act, cues)) return;
      if (act === 'continue') this.continue();
    };
    this.panel.scrollTop = 0;
    this.speakIfAsked(cues);
    this.focusPrimary();
  }

  private deltaChip(d: Delta): string {
    const diff = d.after - d.before;
    const fmt = (v: number) => d.unit === 'cents' ? fmtCents(v) : d.unit === 'sats' ? fmtSats(v) : d.unit === 'of5' ? `${v}/5` : String(v);
    const sign = diff > 0 ? '+' : '−';
    const amt = d.unit === 'cents' ? fmtCents(Math.abs(diff)) : d.unit === 'sats' ? fmtSats(Math.abs(diff)) : String(Math.abs(diff));
    return `<span class="delta ${diff > 0 ? 'up' : 'down'}" title="${esc(d.label)}: ${fmt(d.before)} → ${fmt(d.after)}">${esc(d.label)} ${sign}${amt}</span>`;
  }

  private analyticsHtml(): string {
    const s = this.state!;
    const r = s.lastResult!;
    const fmt = (d: Delta, v: number) => d.unit === 'cents' ? fmtCents(v) : d.unit === 'sats' ? fmtSats(v) : d.unit === 'of5' ? `${v}/5` : String(v);
    const rows = r.deltas.map((d) => `<tr><td>${esc(d.label)}</td><td class="num">${fmt(d, d.before)} → ${fmt(d, d.after)}</td></tr>`).join('');
    const txns = r.txns.map((t) => `<tr><td>#${t.n} ${esc(t.memo)}</td><td class="num">${t.kind === 'paper' || t.kind === 'earmark' ? '$0.00' : fmtCents(t.cents, { sign: true })}${t.sats ? `<br>${fmtSats(t.sats)} sats` : ''}</td></tr>`).join('');
    const notes = r.notes.map((n) => `<li>${esc(n)}</li>`).join('');
    const q = latestAt(CONTENT.series, s.time);
    const value = q ? valueCents(s.money.sats, q.close) : 0;
    return `
      ${rows ? `<table><tr><th>Changed</th><th class="num">Before → after</th></tr>${rows}</table>` : ''}
      ${txns ? `<table style="margin-top:6px"><tr><th>Ledger</th><th class="num">Amount</th></tr>${txns}</table>` : '<p class="sub-note">No money moved.</p>'}
      ${notes ? `<ul>${notes}</ul>` : ''}
      <table style="margin-top:6px">
        <tr><td>Pocket cash</td><td class="num">${fmtCents(s.money.cashCents)}</td></tr>
        <tr><td>Household balance (supervised)</td><td class="num">${fmtCents(s.money.bankCents)}</td></tr>
        <tr><td>BTC held</td><td class="num">${fmtSats(s.money.sats)} sats</td></tr>
        <tr><td>Cost basis</td><td class="num">${fmtCents(s.money.costBasisCents)}</td></tr>
        <tr><td>Market value${q ? ` at ${formatQuote(q.close)}` : ''} (not cash)</td><td class="num">${fmtCents(value)}</td></tr>
        <tr><td>Realized proceeds</td><td class="num">${fmtCents(s.money.realizedProceedsCents)}</td></tr>
        <tr><td>Who knows the secret</td><td class="num">${this.knowers()}</td></tr>
      </table>`;
  }

  private knowers(): string {
    const k = Object.entries(this.state!.knows).filter(([, v]) => v).map(([p]) => PERSON_NAME[p as keyof typeof PERSON_NAME]);
    return k.length ? k.join(', ') : 'Nobody';
  }

  continue(): void {
    const s = this.state;
    if (!s) return;
    if (s.phase !== 'result' && s.phase !== 'summary' && s.phase !== 'checkpoint') return;
    this.state = advance(s, INDEX);
    this.save();
    sfx.tap();
    this.render();
  }

  // ---------------------------------------------------------------- summary & checkpoint
  private renderSummary(): void {
    const s = this.state!;
    this.stage.render({ room: 'bedroom', light: 'night', shot: 'reaction', focus: 'miles', cast: [{ who: 'miles', at: 'bed', expr: 'soft', pose: 'relax', facing: 'right' }] }, s, { reduced: this.reduced });
    this.panel.classList.add('tall');
    this.panel.innerHTML = `<div class="grip"></div>${this.summaryHtml()}
      <div class="sticky-foot"><button class="btn amber" data-act="continue">Save Friday checkpoint</button></div>`;
    this.panel.onclick = (e) => {
      const act = (e.target as HTMLElement).closest('button')?.dataset.act;
      if (act === 'continue') this.continue();
    };
    this.panel.scrollTop = 0;
    this.focusPrimary();
  }

  summaryHtml(): string {
    const s = this.state!;
    const m = s.money;
    const q = latestAt(CONTENT.series, '2010-12-03T20:55');
    const value = q ? valueCents(m.sats, q.close) : 0;
    const routeName = ({ work: 'Paid work', dad: 'Told Dad', mom: 'Told Mom' } as Record<string, string>)[String(s.flags.route)] ?? '—';
    const pip = (n: number) => `<span class="pips" aria-label="${n} of 5">${'●'.repeat(n)}${'○'.repeat(5 - n)}</span>`;
    const forecasts = s.forecasts.map((f) => `<li><b>${esc(f.claim)}</b> — ${f.outcome}; witnessed by ${f.witnesses.length ? f.witnesses.map((w) => PERSON_NAME[w]).join(', ') : 'nobody'}${f.recordedOn ? `; kept on ${esc(f.recordedOn)}` : ''}</li>`).join('') || '<li>None made.</li>';
    const promises = s.promises.map((p) => `<li>${esc(PERSON_NAME[p.by])} → ${esc(PERSON_NAME[p.to])}: ${esc(p.text)} — <b>${p.status}</b>${p.due && p.status === 'open' ? ` (due ${esc(fmtStoryDate(p.due))})` : ''}</li>`).join('');
    const callbacks = s.callbacks.map((c) => `<li>Decision ${esc(c.due)}${c.dueTime ? ` · ${esc(fmtStoryDate(c.dueTime))}` : ''}: ${esc(c.note)}</li>`).join('') || '<li>None.</li>';
    const journal = s.journal.map((j) => `<div class="journal-item"><b>${esc(j.slot)} · ${esc(j.title)}</b> — ${esc(j.optionLabel)}<div class="s">${esc(fmtStoryClock(j.time))} · ${esc(j.summary)}</div></div>`).join('');
    const items = s.items.filter((i) => i !== 'cash-10').map((i) => i.replace(/-/g, ' ')).join(', ') || 'none';
    return `
      <h2 style="font-family:var(--display);color:var(--navy);margin:2px 0 4px">Friday complete</h2>
      <p class="sub-note" style="margin:0 0 10px">${esc(fmtStoryDate('2010-12-03T20:55', true))} · ${s.journal.length} of 1,000 decisions · route: ${esc(routeName)}</p>
      <div class="receipt">
        <div class="row"><span>Pocket cash</span><b>${fmtCents(m.cashCents)}</b></div>
        ${m.earmarks.length ? `<div class="row"><span>…of which earmarked</span><b>${fmtCents(m.earmarks.reduce((n, e) => n + e.cents, 0))}</b></div>` : ''}
        <div class="row"><span>Household balance${m.bankLinkedBy ? ` (${PERSON_NAME[m.bankLinkedBy]})` : ''}</span><b>${m.bankLinkedBy ? fmtCents(m.bankCents) : 'not linked'}</b></div>
        <div class="row"><span>BTC</span><b>${fmtSats(m.sats)} sats</b></div>
        <div class="row"><span>Cost basis</span><b>${fmtCents(m.costBasisCents)}</b></div>
        <div class="row"><span>Value at Dec 3 close (not cash)</span><b>${fmtCents(value)}</b></div>
        ${m.paper.length ? `<div class="row"><span>Paper position</span><b>${fmtSats(m.paper.reduce((n, p) => n + p.sats, 0))} sats</b></div>` : ''}
        <div class="row total"><span>Realized proceeds</span><b>${fmtCents(m.realizedProceedsCents)}</b></div>
      </div>
      <div class="sheet" style="padding:0;background:none;max-height:none;overflow:visible">
        <h3>People</h3>
        <div class="row"><span>Mom’s trust</span><span class="v">${pip(s.stats['trust.mom'])}</span></div>
        <div class="row"><span>Dad’s trust</span><span class="v">${pip(s.stats['trust.dad'])}</span></div>
        <div class="row"><span>Tess</span><span class="v">${pip(s.stats['friend.tess'])}</span></div>
        <div class="row"><span>Mrs. Vega</span><span class="v">${pip(s.stats['friend.vega'])}</span></div>
        <div class="row"><span>School</span><span class="v">${pip(s.stats.school)}</span></div>
        <div class="row"><span>Energy</span><span class="v">${s.stats.energy}/100</span></div>
        <div class="row"><span>Who knows about 2026</span><span class="v">${esc(this.knowers())}</span></div>
        <div class="row"><span>Things in hand</span><span class="v">${esc(items)}</span></div>
        <h3>Forecasts</h3><ul class="analytics">${forecasts}</ul>
        <h3>Promises</h3><ul class="analytics">${promises}</ul>
        <h3>Waiting in the future</h3><ul class="analytics">${callbacks}</ul>
        <h3>Your Friday, decision by decision</h3>${journal}
      </div>`;
  }

  private renderCheckpoint(): void {
    const s = this.state!;
    const lit = s.flags.starLit !== false;
    this.stage.render({
      room: 'porch', light: 'night', shot: 'detail', focus: 'star',
      cast: [{ who: 'miles', at: 'steps', expr: 'soft', pose: 'relax', facing: 'right' }],
      props: [lit ? 'porch-star' : 'porch-star-dark'],
    }, s, { reduced: this.reduced });
    const next = PLAN[1];
    this.panel.innerHTML = `
      <div class="grip"></div>
      <h2 style="font-family:var(--display);color:var(--navy);margin:2px 0 6px">Checkpoint: Friday complete</h2>
      <p class="line">Saved on this device. Ten decisions resolved; ${1000 - s.journal.length} remain in a full life.</p>
      <div class="receipt" style="margin:10px 0">
        <div class="row"><span>Next chapter</span><b>${esc(next.title)}</b></div>
        <div class="row"><span>When</span><b>${esc(next.window)}</b></div>
        <div class="row"><span>Decisions</span><b>0011–0020</b></div>
        <div class="row"><span>Status</span><b>Being written</b></div>
      </div>
      <p class="sub-note">This save resumes right here when the remaining 30 December decisions land. Everything you did today carries forward.</p>
      <div class="btn-row" style="margin-top:10px">
        <button class="btn ghost" data-act="summary">Friday summary</button>
        <button class="btn ghost" data-act="journal">Journal</button>
      </div>
      <div class="sticky-foot">
        <button class="btn ghost" data-act="replay">Replay Friday</button>
        <button class="btn amber" data-act="title">Title screen</button>
      </div>`;
    this.panel.onclick = (e) => {
      const act = (e.target as HTMLElement).closest('button')?.dataset.act;
      if (act === 'title') this.renderTitle();
      if (act === 'replay') this.begin('replay');
      if (act === 'journal') this.openJournal();
      if (act === 'summary') this.openSheet(`${this.summaryHtml()}<div class="btn-row" style="margin-top:12px"><button class="btn" data-close>Close</button></div>`);
    };
    this.focusPrimary();
  }

  // ---------------------------------------------------------------- voices
  private setVoices(on: boolean): void {
    this.settings.voices = on;
    saveSettings(this.kv, this.settings);
    this.voice.setMuted(!on);
    if (on) this.voice.unlock();
    this.panel.querySelectorAll<HTMLButtonElement>('[data-act="voice-mute"]').forEach((b) => {
      b.setAttribute('aria-pressed', String(!on));
      b.textContent = on ? '🔊 Voices on' : '🔇 Voices off';
    });
  }

  /** Controls under a screen that has spoken lines. Subtitles are always the panel text. */
  private voiceCtlHtml(cues: VoiceCue[]): string {
    if (!cues.length) return '';
    return `<div class="voice-ctl">
      <button class="btn small ghost" data-act="voice-play" aria-label="Replay voices from the start">▶ Replay</button>
      <button class="btn small ghost" data-act="voice-mute" aria-pressed="${!this.settings.voices}">${this.settings.voices ? '🔊 Voices on' : '🔇 Voices off'}</button>
    </div>`;
  }

  private voiceCtl(act: string, cues: VoiceCue[]): boolean {
    if (act === 'voice-play') {
      if (!this.settings.voices) this.setVoices(true);
      this.voice.unlock();
      this.voice.play(cues);
      return true;
    }
    if (act === 'voice-mute') { this.setVoices(!this.settings.voices); return true; }
    return false;
  }

  private speakIfAsked(cues: VoiceCue[]): void {
    const go = this.autoSpeak;
    this.autoSpeak = false;
    if (go && this.settings.voices && cues.length) this.voice.play(cues);
  }

  private showVoiceLine(cue: VoiceCue): void {
    window.clearTimeout(this.voiceHide);
    const bar = this.voiceBar;
    if (bar.parentElement !== this.panel) this.panel.prepend(bar);
    bar.hidden = false;
    bar.classList.toggle('thought', cue.thought);
    bar.dataset.status = 'loading';
    bar.querySelector('.vb-who')!.textContent = cue.speaker;
    bar.querySelector('.vb-sub')!.textContent = cue.subtitle;
    bar.querySelector('.vb-note')!.textContent = '';
    this.panel.querySelectorAll('.line.voiced').forEach((p) => p.classList.toggle('speaking', (p as HTMLElement).dataset.voice === cue.id));
  }

  private voiceStatus(st: VoiceStatus, cue: VoiceCue | null): void {
    const bar = this.voiceBar;
    bar.dataset.status = st;
    const note = bar.querySelector('.vb-note')!;
    if (st === 'blocked') note.textContent = ' · tap ↻ to play';
    if (st === 'missing') note.textContent = ' · audio unavailable';
    if (st === 'stopped') {
      window.clearTimeout(this.voiceHide);
      bar.hidden = true;
      this.panel.querySelectorAll('.line.speaking').forEach((p) => p.classList.remove('speaking'));
    }
    if (st === 'ended' && cue) {
      window.clearTimeout(this.voiceHide);
      this.voiceHide = window.setTimeout(() => {
        bar.hidden = true;
        this.panel.querySelectorAll('.line.speaking').forEach((p) => p.classList.remove('speaking'));
      }, 1400);
    }
  }

  // ---------------------------------------------------------------- stage helpers
  private caption(text: string): void {
    const c = document.createElement('div');
    c.className = 'caption-bubble';
    c.textContent = text;
    this.stageWrap.appendChild(c);
    window.setTimeout(() => c.remove(), 2600);
  }

  private decisionTag(slot: string): void {
    const t = document.createElement('div');
    t.className = 'decision-tag';
    t.textContent = `${slot} · ${Number(slot)} of 1,000`;
    this.stageWrap.appendChild(t);
  }

  private monitorButton(open: () => void, label: string): void {
    const b = document.createElement('button');
    b.className = 'monitor-tap';
    b.textContent = `🖥 ${label}`;
    b.addEventListener('click', open);
    this.stageWrap.appendChild(b);
  }

  private focusPrimary(): void {
    const b = this.panel.querySelector<HTMLButtonElement>('.btn.amber');
    b?.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- computer close-up
  openComputer(screenId: string, options: ResolvedOption[] | null): void {
    const s = this.state!;
    const scr = pcScreen(screenId);
    const zoomSteps = [1, 1.2, 1.4];
    let zoom = 0;
    let tab = scr.tabs[0].id;
    let sel: string | undefined;
    const go = () => {
      const o = document.createElement('div');
      o.className = 'pc-overlay';
      o.setAttribute('role', 'dialog');
      o.setAttribute('aria-modal', 'true');
      o.setAttribute('aria-label', 'Family computer, close-up');
      o.innerHTML = `
        <div class="pc-top">
          <button class="btn small" data-act="back">← Back to room</button>
          <span class="spacer"></span>
          <button class="btn small zoom" data-act="zout" aria-label="Zoom out">−</button>
          <button class="btn small zoom" data-act="zin" aria-label="Zoom in">+</button>
        </div>
        <div class="bezel"><div class="screen">
          <div class="os-bar"><span>${esc(scr.title)}</span><span>${esc(fmtStoryClock(s.time))}</span></div>
          <div class="tabs" role="tablist"></div>
          <div class="addr">${esc(scr.addr)}</div>
          <div class="page" tabindex="0"></div>
        </div></div>
        ${options ? `<div class="pc-actions">${options.map((op, i) => this.choiceHtml(op, i)).join('')}</div><p class="pc-hint">Browsing tabs and charts never changes a balance. Only an action below commits.</p>` : `<p class="pc-hint">Reading only — nothing here commits a choice.</p>`}`;
      const tabs = o.querySelector('.tabs')!;
      const page = o.querySelector('.page') as HTMLElement;
      const screen = o.querySelector('.screen') as HTMLElement;
      const draw = () => {
        tabs.innerHTML = scr.tabs.map((t) => `<button role="tab" aria-selected="${t.id === tab}" data-tab="${t.id}">${esc(t.label)}</button>`).join('');
        page.innerHTML = scr.render(tab, s, sel);
        screen.style.setProperty('--pc-zoom', String(zoomSteps[zoom]));
      };
      draw();
      o.addEventListener('click', (e) => {
        const t = e.target as HTMLElement;
        const tb = t.closest('[data-tab]') as HTMLElement | null;
        if (tb) { tab = tb.dataset.tab!; sel = undefined; draw(); return; }
        const pt = t.closest('.pt') as HTMLElement | null;
        if (pt) { sel = pt.dataset.date; draw(); return; }
        const act = t.closest('button')?.dataset.act;
        if (act === 'back') { o.remove(); this.render(); }
        if (act === 'zin') { zoom = Math.min(zoomSteps.length - 1, zoom + 1); draw(); }
        if (act === 'zout') { zoom = Math.max(0, zoom - 1); draw(); }
        const choice = t.closest('button.choice') as HTMLButtonElement | null;
        if (choice && options) this.choose(choice.dataset.option!, options);
      });
      o.addEventListener('keydown', (e) => { if (e.key === 'Escape') { o.remove(); this.render(); } });
      document.body.appendChild(o);
      (o.querySelector('[data-act="back"]') as HTMLButtonElement).focus();
    };
    // Brief establishing move onto the monitor, then the close-up.
    const art = s.phase === 'prologue' ? PROLOGUE[s.prologueStep].art : resolveScene(s, INDEX).variant.art;
    this.stage.render({ ...art, shot: 'detail', focus: 'monitor' }, s, { reduced: this.reduced });
    window.setTimeout(go, this.reduced ? 0 : 520);
  }

  // ---------------------------------------------------------------- sheets
  private openSheet(html: string): HTMLElement {
    const scrim = document.createElement('div');
    scrim.className = 'scrim';
    scrim.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
    scrim.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t === scrim || t.closest('[data-close]')) scrim.remove();
    });
    scrim.addEventListener('keydown', (e) => { if (e.key === 'Escape') scrim.remove(); });
    document.body.appendChild(scrim);
    (scrim.querySelector('button') as HTMLButtonElement | null)?.focus();
    return scrim;
  }

  openStatus(): void {
    const s = this.state;
    if (!s) return;
    const m = s.money;
    const q = latestAt(CONTENT.series, s.time);
    const st = (p: StatPath) => `<div class="row"><span>${esc(STAT_LABEL[p])}</span><span class="v">${s.stats[p]}${p === 'energy' || p === 'health' ? '/100' : p.startsWith('trust') || p === 'school' || p.startsWith('friend') ? '/5' : ''}</span></div>`;
    const ledger = s.ledger.map((t) => `<div class="row"><span>#${t.n} · ${esc(t.memo)}</span><span class="v">${t.kind === 'paper' || t.kind === 'earmark' ? '$0.00' : fmtCents(t.cents, { sign: true })}${t.sats ? ` · ${fmtSats(t.sats)} sats` : ''}</span></div>`).join('');
    this.openSheet(`
      <h2>Status</h2>
      <h3>Money</h3>
      <div class="row"><span>Pocket cash</span><span class="v">${fmtCents(m.cashCents)}</span></div>
      <div class="row"><span>Household balance</span><span class="v">${m.bankLinkedBy ? `${fmtCents(m.bankCents)} · ${PERSON_NAME[m.bankLinkedBy]} supervises` : 'Not linked'}</span></div>
      <div class="row"><span>BTC</span><span class="v">${fmtSats(m.sats)} sats</span></div>
      <div class="row"><span>Cost basis</span><span class="v">${fmtCents(m.costBasisCents)}</span></div>
      <div class="row"><span>Value${q ? ` at ${formatQuote(q.close)} (${q.date})` : ''}</span><span class="v">${q ? fmtCents(valueCents(m.sats, q.close)) : '—'}</span></div>
      <div class="row"><span>Realized proceeds</span><span class="v">${fmtCents(m.realizedProceedsCents)}</span></div>
      <div class="row"><span>Wallet access</span><span class="v">${s.wallet.access}${s.wallet.custodian ? ` (${PERSON_NAME[s.wallet.custodian]})` : ''}</span></div>
      <h3>People & self</h3>
      ${(['trust.mom', 'trust.dad', 'friend.tess', 'friend.vega', 'school', 'energy', 'health', 'skill.html', 'skill.repair', 'skill.drawing', 'habit.walks'] as StatPath[]).map(st).join('')}
      <div class="row"><span>Who knows about 2026</span><span class="v">${esc(this.knowers())}</span></div>
      <h3>Ledger</h3>${ledger}
      <div class="btn-row" style="margin-top:14px"><button class="btn" data-close>Close</button></div>`);
  }

  openJournal(): void {
    const s = this.state;
    if (!s) return;
    const items = s.journal.map((j) => `<div class="journal-item"><b>${esc(j.slot)} · ${esc(j.title)}</b> — ${esc(j.optionLabel)}<div class="s">${esc(fmtStoryDate(j.time))}, ${esc(fmtStoryClock(j.time))} · ${esc(j.summary)}</div></div>`).join('') || '<p class="sub-note">No decisions yet.</p>';
    this.openSheet(`<h2>Journal</h2>${items}<div class="btn-row" style="margin-top:14px"><button class="btn" data-close>Close</button></div>`);
  }

  openMenu(): void {
    const sheet = this.openSheet(`
      <h2>Menu</h2>
      <div class="btn-row" style="flex-direction:column">
        <button class="btn ghost" data-act="status">Status & ledger</button>
        <button class="btn ghost" data-act="journal">Journal</button>
        <button class="btn ghost" data-act="settings">Settings</button>
        <button class="btn ghost" data-act="title">Save & return to title</button>
        <button class="btn" data-close>Close</button>
      </div>
      <p class="sub-note" style="margin-top:10px">Menus never count as decisions. Your game saves after every choice.</p>`);
    sheet.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest('button')?.dataset.act;
      if (!act) return;
      sheet.remove();
      if (act === 'status') this.openStatus();
      if (act === 'journal') this.openJournal();
      if (act === 'settings') this.openSettings();
      if (act === 'title') { this.save(); this.renderTitle(); }
    });
  }

  openSettings(): void {
    const s = this.settings;
    const seg = (name: string, opts: [string, string][], cur: string) =>
      `<div class="seg" role="group" aria-label="${name}">${opts.map(([v, l]) => `<button data-set="${name}" data-v="${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`;
    const sheet = this.openSheet(`
      <h2>Settings</h2>
      <h3>Text size</h3>${seg('textScale', [['1', 'Normal'], ['1.15', 'Large'], ['1.3', 'Larger'], ['1.5', 'Largest']], String(s.textScale))}
      <h3>Motion</h3>${seg('motion', [['system', 'Follow device'], ['reduced', 'Reduced'], ['full', 'Full']], s.motion)}
      <h3>Sound</h3>${seg('sound', [['on', 'On'], ['off', 'Muted']], s.sound ? 'on' : 'off')}
      <h3>Voices</h3>${seg('voices', [['on', 'On'], ['off', 'Off']], s.voices ? 'on' : 'off')}
      <p class="sub-note">Every sound has an on-screen caption, and every spoken line keeps its subtitle.</p>
      <h3>Meters under the date card</h3>${seg('meters', [['on', 'Show'], ['off', 'Hide']], s.meters ? 'on' : 'off')}
      <div class="btn-row" style="margin-top:14px"><button class="btn" data-close>Done</button></div>`);
    sheet.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('[data-set]') as HTMLElement | null;
      if (!b) return;
      const k = b.dataset.set!, v = b.dataset.v!;
      if (k === 'textScale') s.textScale = Number(v);
      if (k === 'motion') s.motion = v as Settings['motion'];
      if (k === 'sound') { s.sound = v === 'on'; setSound(s.sound); }
      if (k === 'meters') s.meters = v === 'on';
      if (k === 'voices') this.setVoices(v === 'on');
      saveSettings(this.kv, s);
      applySettings(s);
      b.parentElement!.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      if (this.state) this.renderHud();
    });
  }

  // ---------------------------------------------------------------- keyboard
  private onKey(e: KeyboardEvent): void {
    if (document.querySelector('.scrim, .pc-overlay') && !['1', '2', '3'].includes(e.key)) return;
    const s = this.state;
    if (!s) return;
    if (s.phase === 'scene' && ['1', '2', '3'].includes(e.key)) {
      const scene = resolveScene(s, INDEX);
      const o = scene.options[Number(e.key) - 1];
      if (o) this.choose(o.id, scene.options);
    }
  }
}

export function conditionHolds(c: Parameters<typeof evaluate>[0], s: GameState): boolean {
  return evaluate(c, s);
}
