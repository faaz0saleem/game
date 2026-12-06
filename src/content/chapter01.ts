/**
 * Chapter 1 — Friday, December 3, 2010. Decisions 0001–0010.
 * Authored as declarative data; helpers below only shorten the notation.
 */
import type {
  ArtCue, CastCue, Chapter, Condition, Effect, Line, Option, Outcome, PersonId, Slot, StatPath, Variant,
} from '../engine/types';
import { voicedLine as v } from '../voice/manifest';

// ---------------------------------------------------------------------------
// Notation helpers
// ---------------------------------------------------------------------------
const n = (text: string, when?: Condition): Line => ({ speaker: 'narrator', text, when });
const say = (speaker: PersonId, text: string, when?: Condition): Line => ({ speaker, text, when });

const stat = (path: StatPath, delta: number): Effect => ({ t: 'stat', path, delta });
const flag = (key: string, value: string | number | boolean = true): Effect => ({ t: 'flag', key, value });
const item = (add: string): Effect => ({ t: 'item', add });
const cash = (cents: number, memo: string, counterparty?: string): Effect => ({ t: 'cash', cents, memo, counterparty });
const kept = (id: string): Effect => ({ t: 'promiseStatus', id, status: 'kept' });
const broken = (id: string): Effect => ({ t: 'promiseStatus', id, status: 'broken' });
const forgiven = (id: string): Effect => ({ t: 'promiseStatus', id, status: 'forgiven' });
const history = (text: string): Effect => ({ t: 'history', text });

function out(lines: Line[], effects: Effect[], held: boolean | null, why: string, extra: Partial<Outcome> = {}): Outcome {
  return { lines, effects, hunch: { held, why }, ...extra };
}
function opt(id: string, label: string, hunch: string, outcomes: Outcome[], extra: Partial<Option> = {}): Option {
  return { id, label, hunch, outcomes, ...extra };
}

const c = (who: PersonId, at: string, expr: CastCue['expr'] = 'neutral', pose: CastCue['pose'] = 'idle', facing?: 'left' | 'right', when?: Condition): CastCue =>
  ({ who, at, expr, pose, facing, when });

const art = (room: ArtCue['room'], light: ArtCue['light'], cast: CastCue[], more: Partial<ArtCue> = {}): ArtCue =>
  ({ room, light, shot: 'wide', cast, ...more });

const react = (focus: string, cast: CastCue[], more: Partial<ArtCue> = {}): Partial<ArtCue> =>
  ({ shot: 'reaction', focus, cast, ...more });

const FAR_END_DUE = '1000';
const FAR_END_TIME = '2026-11-30T21:12';

// ---------------------------------------------------------------------------
// 0001 — Work, Dad or Mom
// ---------------------------------------------------------------------------
const s0001: Slot = {
  id: '0001', chapter: 1, kind: 'turning', time: '2010-12-03T08:31', title: 'Who hears first', next: '0002',
  variants: [{
    id: 'morning', priority: 0, speaker: 'narrator', location: 'kitchen',
    art: art('kitchen', 'morning', [
      c('dad', 'table-far', 'neutral', 'hold', 'left'),
      c('mom', 'counter', 'thinking', 'idle', 'right'),
      c('miles', 'table-near', 'thinking', 'idle', 'right'),
    ], { props: ['mug', 'invoices', 'keys'] }),
    lines: [
      n('Dad is at the far end of the table with coffee and a stack of invoices. Mom is hunting for her keys.'),
      n('Ten dollars is a start. Who do I go to first?'),
    ],
    prompt: 'Choose who hears from you first.',
    options: [
      opt('work', 'Ask about paid chores', 'Could earn something today', [
        out([
          v('d0001-paid-chores'),
          say('dad', 'Paid chores. On a sick day.'),
          say('mom', 'If he’s well enough to work, he’s well enough for homework. Lunch, Miles. I’m checking.'),
          say('dad', 'Rosa Vega’s been fighting a box of Christmas lights since Tuesday. Tell her I sent you.'),
          n('Mom kisses the top of my head on her way out. Nobody knows anything. That’s safer, and lonelier.'),
        ], [flag('route', 'work'), flag('vegaReferral'), history('Miles asks for paid work and tells no one about 2026.')],
        true, 'Dad knew a neighbor with a job waiting.',
        { art: react('dad', [c('dad', 'table-far', 'smile', 'point', 'left'), c('mom', 'counter', 'stern', 'idle', 'right'), c('miles', 'table-near', 'smile', 'idle', 'right')]) }),
      ]),
      opt('dad', 'Tell Dad about 2026', 'Dad might hear me', [
        out([
          n('Mom leaves. I sit down across from Dad, and my voice comes out too small for what it’s carrying.'),
          v('d0001-tell-dad'),
          say('dad', '…Okay.'),
          n('He caps his pen. He doesn’t laugh. He doesn’t call Mom back.'),
          say('dad', 'Then tell me something about 2026, bud.'),
        ], [{ t: 'tell', who: 'dad' }, flag('route', 'dad'), stat('energy', -5)],
        true, 'He listened before he judged.',
        { art: react('dad', [c('dad', 'table-far', 'thinking', 'idle', 'left'), c('miles', 'table-near', 'worried', 'idle', 'right')]) }),
      ]),
      opt('mom', 'Tell Mom about 2026', 'She remembers my nightmares', [
        out([
          n('I catch Mom at the door with her keys in her hand.'),
          v('d0001-tell-mom'),
          say('mom', 'Is this the stairs dream again? The one where you can’t find the top?'),
          n('She does remember my nightmares. That’s why she doesn’t believe me yet — and why she stays.'),
          say('mom', 'I’m calling in late. Upstairs. Show me.'),
        ], [{ t: 'tell', who: 'mom' }, flag('route', 'mom'), flag('momLate'), stat('energy', -5)],
        true, 'She remembered — and took it for one at first.',
        { art: react('mom', [c('mom', 'counter', 'worried', 'idle', 'right'), c('miles', 'table-near', 'worried', 'idle', 'left')]) }),
      ]),
    ],
  }],
};

// ---------------------------------------------------------------------------
// 0002 — three different scenes
// ---------------------------------------------------------------------------
const v0002work: Variant = {
  id: 'work', priority: 30, when: { flag: 'route', eq: 'work' }, speaker: 'vega', location: 'porch',
  art: art('porch', 'morning', [c('vega', 'rail', 'smile', 'hold', 'left'), c('miles', 'yard', 'neutral', 'idle', 'right')], { props: ['lights-tangle', 'porch-star'] }),
  lines: [
    n('Mrs. Vega is on our porch steps with a shoebox of Christmas lights knotted into one green planet.'),
    say('vega', 'Your father sent you? Good. My fingers retired before I did.'),
    say('vega', 'Two dollars to untangle these. Or rake my side yard — I’ll split it with the Albers girl after school, a dollar each. Or come tomorrow at ten and help me wrap my railing. Three dollars.'),
  ],
  prompt: 'One job. Which one?',
  options: [
    opt('lights', 'Untangle the lights for $2', 'Two dollars, cold fingers', [
      out([
        n('I test the first strand at our outlet. Behind the planter, the plug for our porch star is half out, prongs bent.'),
        v('d0002-one-strand'),
        n('In the other 2010, that star died at eight o’clock tonight.'),
        say('vega', 'Let me see. Bent prongs. Hand me that tape.'),
        n('She straightens the prongs with her thumbnail, seats the plug and wraps it in black electrical tape. Forty minutes of knots later, fingers numb, she counts two dollar bills into my hand.'),
        say('vega', 'Good eyes, Miles.'),
      ], [
        cash(200, 'Mrs. Vega — untangled a light strand', 'Mrs. Vega'),
        stat('energy', -10), flag('plugRepaired'), flag('job', 'lights'), stat('friend.vega', 1), stat('skill.repair', 1),
        history('Mrs. Vega repairs the porch-star plug Miles spotted.'),
      ], true, 'Two dollars — and his fingers did freeze.',
      { art: react('star', [c('vega', 'rail', 'thinking', 'hold', 'right'), c('miles', 'yard', 'surprised', 'point', 'right')], { props: ['porch-star', 'tape'] }), exhibit: 'two-dollars' }),
    ]),
    opt('halfshare', 'Split the yard with Tess, $1', 'Tess might want company', [
      out([
        v('d0002-split-job'),
        n('I rake the front half of Mrs. Vega’s side yard. It takes an hour, and my eight-year-old arms complain the whole time.'),
        say('vega', 'One dollar for your half. The Albers girl does her half after school. I’ll hold her dollar.'),
        n('A job with a partner. An even split. I’ve never actually had one of those.'),
      ], [
        cash(100, 'Mrs. Vega — half share of a $2 yard job (Tess has the other half)', 'Mrs. Vega'),
        stat('energy', -8), stat('health', 1), flag('job', 'halfshare'), flag('tessSharedJob'), stat('friend.vega', 1),
      ], false, 'Tess was at school. She’ll rake her half alone after.',
      { art: react('miles', [c('vega', 'rail', 'smile', 'idle', 'right'), c('miles', 'yard', 'smile', 'hold', 'left')], { props: ['rake', 'porch-star'] }), exhibit: 'one-dollar' }),
    ]),
    opt('saturday', 'Book Saturday’s railing shift', 'Money later, homework now', [
      out([
        v('d0002-book-saturday'),
        say('vega', 'Ten sharp. Bring gloves.'),
        n('No money today. But I’m back at the kitchen table by 9:30 with my worksheet, which is more than Mom expects.'),
      ], [
        { t: 'promise', id: 'vega-saturday', by: 'miles', to: 'vega', text: 'Help wrap Mrs. Vega’s railing for $3', due: '2010-12-04T10:00' },
        { t: 'callback', id: 'vega-saturday-shift', due: '0011', dueTime: '2010-12-04T10:00', note: 'Saturday railing shift at Mrs. Vega’s, $3.' },
        flag('homeworkStarted'), flag('job', 'saturday'),
      ], true, 'No cash today; the worksheet got a head start.',
      { art: react('vega', [c('vega', 'rail', 'smile', 'wave', 'right'), c('miles', 'yard', 'smile', 'idle', 'left')], { props: ['lights-tangle', 'porch-star'] }) }),
    ], { tags: ['$3.00 tomorrow, 10 a.m.'] }),
  ],
};

const v0002dad: Variant = {
  id: 'dad', priority: 20, when: { flag: 'route', eq: 'dad' }, speaker: 'dad', location: 'kitchen',
  art: art('kitchen', 'morning', [c('dad', 'table-far', 'thinking', 'hold', 'left'), c('miles', 'table-near', 'worried', 'idle', 'right')], { props: ['mug', 'invoices'] }),
  lines: [
    say('dad', 'Okay. Tell me something about 2026.'),
    n('One shot. A fact he can check, the truth about a phone call, or nothing at all.'),
  ],
  prompt: 'What do you give him?',
  options: [
    opt('musk', 'Name a future billionaire', 'A name he can check', [
      out([
        v('d0002-musk'),
        v('reply-dad-musk'),
        n('Tesla went public this summer — a little electric roadster. He knows the name.'),
        n('He turns over an invoice and writes: “Dec 3, 2010 — Miles: Elon Musk, one of the richest people in the world by 2026.”'),
        say('dad', 'That’s a long bet, bud. I’ll hold the receipt.'),
        n('He folds it twice and tucks it into his wallet. He doesn’t say he believes me. He dated it.'),
      ], [
        { t: 'forecast', id: 'musk-2026', claim: 'By 2026 Elon Musk will be one of the richest people in the world', witnesses: ['dad'], resolvesAt: '2026-11-30T12:00', recordedOn: 'a folded invoice in Dad’s wallet' },
        { t: 'knowPublic', id: 'tesla-ipo' }, flag('dadReceipt'),
      ], true, 'Ray knew the Tesla name and dated the claim.',
      { art: react('dad', [c('dad', 'table-far', 'thinking', 'fold', 'left'), c('miles', 'table-near', 'neutral', 'idle', 'right')], { props: ['mug', 'folded-invoice'] }), exhibit: 'musk-receipt' }),
    ]),
    opt('voicemail', 'Tell him about the voicemail', 'This might hurt him', [
      out([
        n('I tell him about 2026: a call I didn’t pick up, a voicemail twelve seconds long.'),
        v('d0002-voicemail'),
        n('Dad looks down. His hand goes flat on the wood, right where the far end wobbles.'),
        say('dad', 'Did you call back?'),
        say('miles', 'No.'),
        say('dad', 'Well. You’re here now.'),
      ], [stat('trust.dad', 1), flag('dadHeardVoicemail'), stat('energy', -5), history('Ray hears about the unreturned 2026 call.')],
      true, 'It hurt. He stayed anyway.',
      { art: react('dad', [c('dad', 'table-far', 'sad', 'idle', 'left'), c('miles', 'table-near', 'sad', 'idle', 'right')]) }),
    ]),
    opt('sit', 'Just sit with him', 'Maybe words can wait', [
      out([
        v('d0002-sit-dad'),
        n('I don’t say anything else. Dad slides half his toast across the table and goes back to his crossword.'),
        say('dad', 'Six letters, “come back.” …Return.'),
        n('We sit there until his coffee goes cold. Whatever this is, he’s decided it’ll keep.'),
      ], [stat('trust.dad', 1), stat('energy', 10), flag('satWithDad'), stat('bond.family', 1)],
      true, 'He didn’t push. The words kept.',
      { art: react('miles', [c('dad', 'table-far', 'soft', 'write', 'left'), c('miles', 'table-near', 'soft', 'relax', 'right')], { props: ['mug', 'crossword'] }) }),
    ]),
  ],
};

const v0002mom: Variant = {
  id: 'mom', priority: 10, when: { flag: 'route', eq: 'mom' }, speaker: 'mom', location: 'bedroom',
  art: art('bedroom', 'morning', [c('mom', 'bed', 'worried', 'sit', 'right'), c('miles', 'center', 'worried', 'idle', 'left')], { props: ['worksheet'] }),
  lines: [
    n('Mom calls the library and says she’ll be in by ten. Then she sits on the edge of my bed the way she did when I had a fever.'),
    say('mom', 'Okay. 2026. Make me understand.'),
  ],
  prompt: 'How do you make it real for her?',
  options: [
    opt('calendar', 'Show her the calendar', 'Dates will make it real', [
      out([
        n('I take her down to the kitchen calendar — the free one from the bank, with the covered bridge.'),
        v('d0002-calendar'),
        say('miles', 'Grandpa Lou goes into the hospital on the fourteenth. His heart. He’s home by Christmas. He’s fine.'),
        n('Mom writes nothing down. She stares at the fourteenth like it might move.'),
        say('mom', 'If that happens, Miles, I’m going to need a minute.'),
      ], [
        { t: 'forecast', id: 'grandpa-lou-dec14', claim: 'Grandpa Lou goes into the hospital on December 14 and is home by Christmas', witnesses: ['mom'], resolvesAt: '2010-12-14T12:00' },
        flag('momWatchingCalendar'), stat('energy', -3),
      ], false, 'A date eleven days away proves nothing today.',
      { art: { room: 'kitchen', light: 'morning', shot: 'reaction', focus: 'calendar', cast: [c('mom', 'phone', 'worried', 'idle', 'left'), c('miles', 'table-near', 'neutral', 'point', 'right')] } }),
    ]),
    opt('apartment', 'Describe my 2026 apartment', 'She’ll hear the loneliness', [
      out([
        v('d0002-apartment'),
        n('I tell her the rest: Brown Street, seven-forty a month, mustard in the fridge, a lot of pill bottles. How she called on Sundays and I always said I was fine.'),
        n('She doesn’t ask if I’m making it up. She asks the only question that matters to her.'),
        say('mom', 'Were you? Fine?'),
        say('miles', 'No.'),
        say('mom', 'Then we start with Sundays. You and me. A walk, every Sunday.'),
      ], [
        stat('trust.mom', 1), stat('energy', -8),
        { t: 'promise', id: 'sunday-walks', by: 'mom', to: 'miles', text: 'A walk together every Sunday', due: '2010-12-05T10:00' },
        history('Mom hears about Miles’s 2026 apartment and starts Sunday walks.'),
      ], true, 'She heard it — and made a plan.',
      { art: react('mom', [c('mom', 'bed', 'sad', 'sit', 'right'), c('miles', 'center', 'sad', 'idle', 'left')]) }),
    ]),
    opt('quiet', 'Ask for a quiet minute', 'Maybe she’ll just stay', [
      out([
        v('d0002-quiet-minute'),
        n('She leaves the door open and doesn’t go far. She sits on the top stair with my library book, and every few pages she looks in to make sure I’m still here.'),
        say('mom', 'Quiet time, then. Read, draw, whatever you need. Ten minutes on the computer, too.'),
      ], [flag('quietTime'), stat('energy', 15), stat('bond.family', 1)],
      true, 'She stayed, and gave you a quiet day.',
      { art: react('mom', [c('mom', 'bed', 'soft', 'sit', 'right'), c('miles', 'center', 'soft', 'relax', 'left')], { props: ['book'] }) }),
    ]),
  ],
};

const s0002: Slot = {
  id: '0002', chapter: 1, kind: 'quick', time: '2010-12-03T08:40', title: 'First answers', next: '0003',
  variants: [v0002work, v0002dad, v0002mom, {
    // Fallback: unreachable from 0001 (every option sets a route) but kept for save safety.
    id: 'fallback', priority: 0, speaker: 'narrator', location: 'kitchen',
    art: art('kitchen', 'morning', [c('dad', 'table-far', 'neutral', 'hold', 'left'), c('miles', 'table-near', 'neutral', 'idle', 'right')]),
    lines: [n('The kitchen clock ticks past 8:40.')],
    prompt: 'What now?',
    options: v0002dad.options.map((o) => o) as Variant['options'],
  }],
};

// ---------------------------------------------------------------------------
// 0003 — Mom checks the homework
// ---------------------------------------------------------------------------
const homeworkCast = (expr: CastCue['expr'] = 'neutral'): CastCue[] => [
  c('mom', 'table-side', expr, 'hold', 'left'), c('miles', 'table-near', 'neutral', 'idle', 'right'),
];
const lunchKept: Effect = kept('mom-lunch');

const s0003: Slot = {
  id: '0003', chapter: 1, kind: 'quick', time: '2010-12-03T12:12', title: 'The lunch check', next: '0004',
  variants: [
    {
      id: 'worked', priority: 20, when: { any: [{ flag: 'job', eq: 'lights' }, { flag: 'job', eq: 'halfshare' }] },
      speaker: 'mom', location: 'kitchen',
      art: art('kitchen', 'noon', homeworkCast('thinking'), { props: ['worksheet', 'sandwich', 'wet-sneakers'] }),
      lines: [
        n('12:12. Mom’s car in the drive, exactly when she said. She sees my wet sneakers by the door, then the worksheet. Front blank. Back blank.'),
        say('mom', 'Mrs. Vega called me at work. She says you’re a hard worker. Is that true in here, too?'),
      ],
      prompt: 'The worksheet is on the table.',
      options: [
        opt('finish', 'Finish both sides now', 'Twenty minutes, no mistakes', [
          out([
            n('I do it while she eats her sandwich. Third-grade math is easy. Third-grade handwriting is not.'),
            v('d0003-finish-homework'),
            say('mom', 'Both sides. And a job. Who are you?'),
            n('If only she knew. She laughs and signs the top.'),
          ], [stat('school', 1), stat('trust.mom', 1), stat('energy', -8), kept('homework'), lunchKept],
          true, 'Easy math, slow hands — done before her sandwich was.',
          { art: react('mom', homeworkCast('laugh'), { props: ['worksheet', 'sandwich'] }) }),
        ]),
        opt('hard', 'Show her the hard problem', 'She likes word problems', [
          out([
            n('Number twelve: a baker packs 46 muffins six to a box. Mom works it in the margin, fast.'),
            v('d0003-hard-problem'),
            say('mom', 'Eight. You can’t leave four muffins homeless.'),
            n('We do the back side together. She’s late getting back to work and doesn’t seem to mind.'),
          ], [stat('school', 1), stat('bond.family', 1), stat('energy', -3), kept('homework'), lunchKept],
          true, 'She does — she stayed late to finish it with you.',
          { art: react('mom', homeworkCast('smile'), { props: ['worksheet', 'sandwich'] }) }),
        ]),
        opt('blank', 'Admit the page is blank', 'Honesty might cost me', [
          out([
            v('d0003-blank-page'),
            say('mom', 'You promised me homework, Miles. Not a job. Homework.'),
            n('She isn’t angry about the money. She’s angry I said “I promise” at eight o’clock and meant “maybe.”'),
          ], [stat('trust.mom', -1), broken('homework'), lunchKept],
          true, 'It cost a point of Mom’s trust.',
          { art: react('mom', homeworkCast('stern'), { props: ['worksheet', 'sandwich'] }) }),
        ]),
      ],
    },
    {
      id: 'momknows', priority: 10, when: { knows: 'mom' }, speaker: 'mom', location: 'kitchen',
      art: art('kitchen', 'noon', homeworkCast('soft'), { props: ['worksheet', 'soup'] }),
      lines: [
        n('Mom comes home at 12:10 with tomato soup from the deli and looks at me like I might evaporate.'),
        say('mom', 'So. Does a twenty-four-year-old do third-grade homework?'),
      ],
      prompt: 'The worksheet is on the table.',
      options: [
        opt('finish', 'Finish both sides for her', 'Proof I’m still her kid', [
          out([
            n('I finish both sides while the soup cools. She watches my hand more than the numbers.'),
            v('d0003-finish-homework'),
            say('mom', 'You still hold the pencil the same. That’s something.'),
          ], [stat('school', 1), stat('trust.mom', 1), stat('energy', -8), kept('homework'), lunchKept],
          true, 'Same pencil grip. She noticed.',
          { art: react('mom', homeworkCast('soft'), { props: ['worksheet', 'soup'] }) }),
        ]),
        opt('hard', 'Show her the hard problem', 'She’ll sit with me', [
          out([
            n('Number twelve. Forty-six muffins, six to a box. Mom does it in her head and writes the answer.'),
            v('d0003-hard-problem'),
            say('mom', 'Is math different in 2026?'),
            say('miles', 'Calculators are phones. Everything’s phones.'),
            n('She laughs — really laughs — for the first time today. We do the back side together.'),
          ], [stat('school', 1), stat('bond.family', 1), stat('energy', 2), kept('homework'), lunchKept],
          true, 'She sat, and laughed.',
          { art: react('mom', homeworkCast('laugh'), { props: ['worksheet', 'soup'] }) }),
        ]),
        opt('blank', 'Admit the page is blank', 'She already knows why', [
          out([
            v('d0003-blank-page'),
            say('mom', 'A kid who woke up sixteen years older gets one blank page.'),
            n('She writes a note for my teacher: “Miles was unwell. He’ll catch up Monday.” It’s the first fib she’s ever told for me.'),
          ], [stat('school', -1), forgiven('homework'), lunchKept, flag('momNoteForTeacher')],
          true, 'She knew — and covered for you.',
          { art: react('mom', homeworkCast('soft'), { props: ['worksheet', 'soup'] }) }),
        ]),
      ],
    },
    {
      id: 'default', priority: 0, speaker: 'mom', location: 'kitchen',
      art: art('kitchen', 'noon', homeworkCast('smile'), { props: ['worksheet', 'sandwich'] }),
      lines: [
        n('12:10. Mom is home with a sandwich, exactly when she said she’d be.'),
        n('Your father says you two had a long talk this morning.', { knows: 'dad' }),
        say('mom', 'Let’s see this famous Friday homework.'),
      ],
      prompt: 'The worksheet is on the table.',
      options: [
        opt('finish', 'Finish both sides now', 'Easy for a grown-up brain', [
          out([
            n('The front is already done from this morning. The back takes ten minutes.'),
            v('d0003-finish-homework'),
            say('mom', 'Both sides before lunch is over. Okay, Mister Responsible.'),
          ], [stat('school', 1), stat('trust.mom', 1), stat('energy', -4), kept('homework'), lunchKept],
          true, 'He started early; the back was quick.',
          { when: { flag: 'homeworkStarted' }, art: react('mom', homeworkCast('smile'), { props: ['worksheet', 'sandwich'] }) }),
          out([
            n('Third-grade math is easy. Third-grade handwriting, with an eight-year-old’s hand, takes twenty slow minutes.'),
            v('d0003-finish-homework'),
            say('mom', 'You did both sides. While I ate. Huh.'),
          ], [stat('school', 1), stat('trust.mom', 1), stat('energy', -10), kept('homework'), lunchKept],
          false, 'The math was easy; the small hand made it slow.',
          { art: react('mom', homeworkCast('surprised'), { props: ['worksheet', 'sandwich'] }) }),
        ]),
        opt('hard', 'Show her the hard problem', 'She likes being asked', [
          out([
            n('Number twelve: forty-six muffins, six to a box. Mom sketches the boxes in the margin.'),
            v('d0003-hard-problem'),
            say('mom', 'Eight boxes. Nobody leaves four muffins homeless.'),
            n('She stays ten extra minutes to finish the back with me.'),
          ], [stat('school', 1), stat('bond.family', 1), stat('energy', -3), kept('homework'), lunchKept],
          true, 'She liked it enough to be late.',
          { art: react('mom', homeworkCast('smile'), { props: ['worksheet', 'sandwich'] }) }),
        ]),
        opt('blank', 'Admit the page is blank', 'Honesty might cost me', [
          out([
            v('d0003-blank-page'),
            say('mom', 'You promised, Miles. This morning. “I promise.”'),
            n('She isn’t mad about the math. She’s mad about the promise.'),
          ], [stat('trust.mom', -1), broken('homework'), lunchKept],
          true, 'It cost a point of Mom’s trust.',
          { art: react('mom', homeworkCast('stern'), { props: ['worksheet', 'sandwich'] }) }),
        ], {
          requires: { not: { flag: 'homeworkStarted' } },
          substitute: opt('backblank', 'Admit the back is blank', 'Half done still counts', [
            out([
              say('miles', 'I did the front. The back’s blank.'),
              say('mom', 'Half is not nothing. Finish it after lunch and I’ll check it at five.'),
            ], [flag('halfHomework'), forgiven('homework'), lunchKept, stat('energy', 3)],
            true, 'She counted the half you did.',
            { art: react('mom', homeworkCast('neutral'), { props: ['worksheet', 'sandwich'] }) }),
          ]),
        }),
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 0004 — Ten minutes on the family computer
// ---------------------------------------------------------------------------
const pcCast: CastCue[] = [c('miles', 'pc', 'thinking', 'type', 'right'), c('mom', 'counter', 'neutral', 'idle', 'right')];

const mapOption = (): Option => opt('map', 'Print Tess’s star map', 'Tess will love this', [
  out([
    n('Tess has wanted to find Orion all month. I print a December sky for Dayton at 9 p.m., with the Geminids circled on the thirteenth.'),
    n('The printer shrieks like it’s dying. It isn’t. Not until 2012.'),
  ], [item('star-map'), stat('energy', -2)],
  true, 'It’s exactly the sky she’s been looking for.',
  { art: react('monitor', pcCast, { fx: 'print' }), exhibit: 'star-map' }),
]);

const s0004: Slot = {
  id: '0004', chapter: 1, kind: 'story', time: '2010-12-03T13:30', title: 'Ten minutes on the computer', next: '0005',
  variants: [
    {
      id: 'quiet', priority: 10, when: { flag: 'quietTime' }, speaker: 'narrator', location: 'kitchen',
      art: art('kitchen', 'afternoon', pcCast, { props: ['book'] }),
      lines: [n('Quiet time, Mom said: ten minutes on the computer, then a book. The monitor hums. The printer has one cartridge left.')],
      prompt: 'Tap the monitor to look closer, or choose.',
      computer: { screen: 'pc-quiet', tabs: [
        { id: 'library', label: 'Library', option: 'book' },
        { id: 'sky', label: 'Sky map', option: 'map' },
        { id: 'calendar', label: 'Calendar', option: 'calendar' },
      ] },
      options: [
        opt('book', 'Put a library book on hold', 'The library has answers', [
          out([
            n('The library catalog loads one result at a time. “HTML for the World Wide Web, 4th edition.” Available, Main branch.'),
            n('Mom’s library card number is on a sticky note under the keyboard, same as always. I place a hold.'),
            say('mom', 'A computer book? On a quiet day?'),
          ], [item('library-hold-html'), stat('habit.reading', 1), flag('libraryHold')],
          true, 'One copy, available, on hold for Saturday.',
          { art: react('monitor', pcCast), exhibit: 'hold-slip' }),
        ]),
        mapOption(),
        opt('calendar', 'Print a December calendar', 'Somewhere to keep the dates', [
          out([
            n('A blank December 2010 grid. I mark it in a code only I can read: a star on the 12th, a heart on the 14th, a box around the 25th.'),
            n('The 12th is the last forum post anyone will get from Satoshi. I can’t tell anyone why I know.'),
          ], [
            item('december-calendar'), stat('energy', -2),
            { t: 'forecast', id: 'satoshi-last-post', claim: 'The last known forum post from Satoshi arrives December 12', witnesses: [], resolvesAt: '2010-12-12T18:00', recordedOn: 'a coded December calendar' },
          ], true, 'A private place for dates nobody else can know.',
          { art: react('monitor', pcCast, { fx: 'print' }), exhibit: 'calendar' }),
        ]),
      ],
    },
    {
      id: 'default', priority: 0, speaker: 'narrator', location: 'kitchen',
      art: art('kitchen', 'afternoon', pcCast),
      lines: [n('1:30. Ten minutes on the family computer before Mom needs it for e-mail. Notepad, a browser, and a printer with one cartridge left.')],
      prompt: 'Tap the monitor to look closer, or choose.',
      computer: { screen: 'pc-afternoon', tabs: [
        { id: 'notepad', label: 'bakery.html', option: 'bakery' },
        { id: 'club', label: 'CoinClub', option: 'quote' },
        { id: 'sky', label: 'Sky map', option: 'map' },
      ] },
      options: [
        opt('bakery', 'Sketch a bakery homepage', 'Basic HTML still works', [
          out([
            n('Brightside Bakery on Wayne Avenue: Mrs. Vega ran it for thirty years, and her nephew still does. It doesn’t have a website in 2010.'),
            v('d0004-bakery'),
            n('I give it one in Notepad: a heading, the hours, a phone number.'),
            n('I double-click bakery.html and there it is — cream background, one cinnamon-brown heading. Ugly. Real.'),
          ], [item('bakery-sketch'), stat('skill.html', 1), flag('bakerySketch'), stat('energy', -2)],
          true, 'Old tags in a 2010 browser — it rendered.',
          { art: react('monitor', pcCast), exhibit: 'bakery-page' }),
        ]),
        opt('quote', 'Copy the dated BTC quote', 'Writing it makes it real', [
          out([
            n('The CoinClub board shows the last published close: Thursday, December 2, 2010 — $0.2550. Today’s close won’t post until 7 p.m. our time.'),
            n('I copy it onto an index card in pencil, with the date and the source. Further down, an old thread from May: 10,000 BTC for two pizzas.'),
          ], [item('quote-card'), { t: 'knowPublic', id: 'pizza-thread' }, flag('knowsClubRule'), stat('energy', -2)],
          true, 'Dated, sourced, in pencil.',
          { art: react('monitor', pcCast), exhibit: 'quote-card' }),
        ]),
        mapOption(),
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 0005 — Tess calls after school
// ---------------------------------------------------------------------------
const phoneCast: CastCue[] = [c('miles', 'phone', 'surprised', 'phone', 'left'), c('mom', 'counter', 'smile', 'idle', 'right')];
const tessJobLine = say('tess', 'Also, Mrs. Vega says I owe her half a yard. Did you sign me up for a job?', { flag: 'tessSharedJob' });
const sundayPromise: Effect[] = [
  { t: 'promise', id: 'tess-sunday-call', by: 'miles', to: 'tess', text: 'Call Tess on Sunday at 2:00', due: '2010-12-05T14:00' },
  { t: 'callback', id: 'tess-sunday-call', due: '0011', dueTime: '2010-12-05T14:00', note: 'Tess expects a call at 2:00 on Sunday.' },
];
const streetCast = (milesExpr: CastCue['expr'], milesPose: CastCue['pose'], props: string[] = []): Partial<ArtCue> => ({
  room: 'street', light: 'afternoon', shot: 'reaction', focus: 'miles',
  cast: [c('miles', 'left', milesExpr, milesPose, 'right'), c('tess', 'right', 'laugh', 'hold', 'left')],
  props: ['recorder', ...props],
});
const drawCast = (props: string[]): Partial<ArtCue> => ({
  room: 'kitchen', light: 'afternoon', shot: 'reaction', focus: 'tess',
  cast: [c('miles', 'table-near', 'laugh', 'relax', 'right'), c('tess', 'table-side', 'smile', 'write', 'left'), c('mom', 'counter', 'smile', 'idle', 'right')],
  props,
});

const s0005: Slot = {
  id: '0005', chapter: 1, kind: 'quick', time: '2010-12-03T15:40', title: 'Tess calls', next: '0006',
  variants: [
    {
      id: 'map', priority: 10, when: { item: 'star-map' }, speaker: 'tess', location: 'kitchen',
      art: art('kitchen', 'afternoon', phoneCast, { fx: 'ring', props: ['star-map'] }),
      lines: [
        n('3:40. The phone rings, and I know who it is before Mom says “It’s Tess.”'),
        say('tess', 'You weren’t at school. Are you dying? I recorded the cafeteria for you. It’s disgusting.'),
        tessJobLine,
        n('The star map is still on the printer tray, a little curled.'),
      ],
      prompt: 'Tess is waiting on the line.',
      options: [
        opt('walk', 'Bring the map on a walk', 'She’ll find Orion first', [
          out([
            v('d0005-corner'),
            n('We walk the block with the map held between us like a treasure map. It’s daylight; there’s nothing in the sky to find yet.'),
            say('tess', 'Orion’s the guy with the belt. There. I’m going to record what the stars sound like.'),
            say('miles', 'Stars don’t make sounds.'),
            say('tess', 'Then I’ll record what it sounds like when nothing makes a sound.'),
            say('tess', 'And I raked my half. Mrs. Vega paid me a whole dollar.', { flag: 'tessSharedJob' }),
            n('I laugh so hard I have to stop walking. Something in my shoulders lets go.'),
          ], [stat('friend.tess', 1), stat('habit.walks', 1), stat('health', 1), stat('energy', -5), flag('walkedWithTess'), flag('mapShared')],
          true, 'She found the belt on the map before you did.',
          { art: streetCast('laugh', 'relax', ['star-map']) }),
        ]),
        opt('draw', 'Draw the sky together', 'Tess draws better than me', [
          out([
            v('d0005-draw'),
            n('Tess comes over with her colored pencils. We copy the map onto the clean side of an old placemat, bigger.'),
            say('tess', 'Orion looks like a guy carrying groceries.'),
            n('She does draw better than me. She adds a tiny microphone next to Orion’s belt. Mom pretends not to watch us.'),
            n('By the time Tess goes home I’ve laughed more than I did in all of 2026.'),
          ], [stat('friend.tess', 1), stat('skill.drawing', 1), stat('energy', -3), flag('drewWithTess')],
          true, 'She does. She drew the microphone.',
          { art: drawCast(['star-map', 'markers']) }),
        ]),
        opt('sunday', 'Promise a Sunday call', 'She might not wait', [
          out([
            v('d0005-sunday'),
            say('tess', 'Two o’clock. You’d better. I’m timing you.'),
            n('The map goes into my desk drawer, saved for Sunday.'),
          ], [...sundayPromise, stat('energy', 5), flag('mapSaved')],
          false, 'She’ll wait — she said she’s timing you.',
          { art: react('miles', [c('miles', 'phone', 'smile', 'phone', 'left'), c('mom', 'counter', 'neutral', 'idle', 'right')], { props: ['star-map'] }) }),
        ]),
      ],
    },
    {
      id: 'default', priority: 0, speaker: 'tess', location: 'kitchen',
      art: art('kitchen', 'afternoon', phoneCast, { fx: 'ring' }),
      lines: [
        n('3:40. The phone.'),
        say('tess', 'You weren’t at school. Are you dying? I recorded the cafeteria for you. It’s gross.'),
        tessJobLine,
      ],
      prompt: 'Tess is waiting on the line.',
      options: [
        opt('walk', 'Walk around the block', 'Fresh air might help', [
          out([
            v('d0005-corner'),
            n('We walk the block. Tess holds her little silver recorder out at everything: a dog, the bus brakes, a wind chime.'),
            say('tess', 'I’m recording all of Dayton. Every sound. It’s going to take me till I’m thirty.'),
            say('tess', 'Also I raked my half of Mrs. Vega’s yard. Partners.', { flag: 'tessSharedJob' }),
            n('In my 2026 she moved to Chicago at nineteen, and I never asked why. Today I ask about the wind chime. She laughs at me for asking, and I laugh back.'),
          ], [stat('friend.tess', 1), stat('habit.walks', 1), stat('health', 1), stat('energy', -5), flag('walkedWithTess'), flag('knowsTessProject')],
          true, 'The air helped. So did Tess.',
          { art: streetCast('laugh', 'relax') }),
        ]),
        opt('draw', 'Invite her over to draw', 'Drawing is easier than talking', [
          out([
            v('d0005-draw'),
            n('Tess draws the house across the street, every shingle. I draw a website, which she says is “a box with words.”'),
            say('tess', 'Then draw me a website for my recordings.'),
            n('So I do: “Sounds of Dayton,” in a box with words. She laughs, and so do I.'),
          ], [stat('friend.tess', 1), stat('skill.drawing', 1), stat('energy', -3), flag('drewWithTess'), flag('tessSiteIdea')],
          true, 'You talked anyway — about her site.',
          { art: drawCast(['markers']) }),
        ]),
        opt('sunday', 'Promise a Sunday call', 'Rest now, Tess later', [
          out([
            v('d0005-sunday'),
            say('tess', 'Two o’clock, then. You’d better.'),
          ], [...sundayPromise, stat('energy', 5)],
          true, 'You rested; the call is on the books.',
          { art: react('miles', [c('miles', 'phone', 'smile', 'phone', 'left'), c('mom', 'counter', 'neutral', 'idle', 'right')]) }),
        ]),
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 0006 — The far end of the table
// ---------------------------------------------------------------------------
const tableCast = (dadExpr: CastCue['expr'], milesExpr: CastCue['expr'] = 'neutral', dadPose: CastCue['pose'] = 'idle', milesPose: CastCue['pose'] = 'idle'): CastCue[] => [
  c('dad', 'table-far', dadExpr, dadPose, 'left'), c('miles', 'table-near', milesExpr, milesPose, 'right'),
];
const farEnd = (data: Record<string, boolean>, note: string): Effect =>
  ({ t: 'callback', id: 'far-end-2026', due: FAR_END_DUE, dueTime: FAR_END_TIME, note, data });

const s0006: Slot = {
  id: '0006', chapter: 1, kind: 'quick', time: '2010-12-03T17:20', title: 'The far end', next: '0007',
  variants: [
    {
      id: 'voicemail', priority: 10, when: { flag: 'dadHeardVoicemail' }, speaker: 'dad', location: 'kitchen',
      art: art('kitchen', 'evening', tableCast('sad'), { props: ['table-wobble'] }),
      lines: [n('5:20. Dad is home from his last service call. He stops at the kitchen table and doesn’t say anything. He just looks at the far end. Then at me.')],
      prompt: 'The far end of the table.',
      options: [
        opt('help', 'Take the far end', 'He’s been waiting sixteen years', [
          out([
            v('d0006-lift'),
            n('I take the far end. It’s heavy for eight-year-old arms, but I don’t let go.'),
            n('Dad slides a folded square of cardboard under the short leg and sets the table down level.'),
            say('dad', 'Far end. Good man.'),
            n('His voice catches on “man.” He pretends it was the lifting.'),
          ], [stat('trust.dad', 1), stat('energy', -8), flag('tableHelped'), stat('bond.family', 1),
            farEnd({ helped: true, heardVoicemail: true }, 'The far end of the table — Miles took it on Dec 3, 2010.')],
          true, 'He didn’t ask. He’d been waiting.',
          { art: react('dad', [c('dad', 'table-near', 'soft', 'lift', 'right'), c('miles', 'table-far', 'neutral', 'lift', 'left')]) }),
        ]),
        opt('brace', 'Sketch him a corner brace', 'Fix it so it lasts', [
          out([
            n('I grab an invoice and draw the leg, the apron, and a steel corner brace with four screws.'),
            v('d0006-brace'),
            say('dad', 'Huh. That’d hold. That’d hold for years.'),
            n('He tapes the sketch to the fridge. “Saturday,” he says. “You and me.”'),
          ], [stat('skill.repair', 1), stat('trust.dad', 1), stat('energy', -3), flag('braceSketch'),
            { t: 'promise', id: 'brace-saturday', by: 'dad', to: 'miles', text: 'Build the table brace together', due: '2010-12-04T13:00' },
            farEnd({ brace: true, heardVoicemail: true }, 'A corner brace for the far end — sketched Dec 3, 2010.')],
          true, 'It will last — if you build it Saturday.',
          { art: react('dad', tableCast('thinking', 'smile', 'hold', 'point'), { props: ['brace-sketch'] }), exhibit: 'brace-sketch' }),
        ]),
        opt('wait', 'Ask him to wait', 'One minute won’t matter', [
          out([
            v('d0006-wait'),
            n('He waits. Of course he waits. He stands there with his hand on the table, and I hear it: call when you’re free.'),
            n('I go after one minute. It stings him anyway. It stings me more.'),
          ], [stat('trust.dad', -1), stat('energy', -8), flag('tableHelped'),
            farEnd({ helped: true, waited: true, heardVoicemail: true }, 'The far end — Miles made Dad wait a minute first.')],
          false, 'It mattered: he’d heard about the voicemail.',
          { art: react('dad', tableCast('sad', 'sad')) }),
        ]),
      ],
    },
    {
      id: 'default', priority: 0, speaker: 'dad', location: 'kitchen',
      art: art('kitchen', 'evening', tableCast('neutral', 'neutral', 'lift'), { props: ['table-wobble'] }),
      lines: [
        n('5:20. Dad is home from his last service call, smelling like cold air and furnace dust.'),
        say('dad', 'Bud, grab the far end? The leg’s wobbling again.'),
      ],
      prompt: 'The far end of the table.',
      options: [
        opt('help', 'Grab the far end', 'Dad’s back is bad', [
          out([
            v('d0006-lift'),
            n('I take the far end. It’s heavy, but I don’t let go.'),
            n('He slides a folded square of cardboard under the short leg. Level.'),
            say('dad', 'Thanks, bud. Saved my back.'),
          ], [stat('trust.dad', 1), stat('energy', -8), flag('tableHelped'),
            farEnd({ helped: true }, 'The far end of the table — Miles took it on Dec 3, 2010.')],
          true, 'His back was already sore.',
          { art: react('dad', [c('dad', 'table-near', 'smile', 'lift', 'right'), c('miles', 'table-far', 'neutral', 'lift', 'left')]) }),
        ]),
        opt('brace', 'Sketch a corner brace', 'Fix it so it lasts', [
          out([
            n('While he lifts it alone, I draw a corner brace on the back of an invoice.'),
            v('d0006-brace'),
            say('dad', 'Where’d you learn that?'),
            say('miles', 'A video.'),
            say('dad', 'Huh. Saturday, then. You and me.'),
          ], [stat('skill.repair', 1), stat('energy', -3), flag('braceSketch'),
            { t: 'promise', id: 'brace-saturday', by: 'dad', to: 'miles', text: 'Build the table brace together', due: '2010-12-04T13:00' },
            farEnd({ brace: true }, 'A corner brace for the far end — sketched Dec 3, 2010.')],
          true, 'It will last — if you build it Saturday.',
          { art: react('dad', tableCast('thinking', 'smile', 'hold', 'point'), { props: ['brace-sketch'] }), exhibit: 'brace-sketch' }),
        ]),
        opt('wait', 'Ask him to wait', 'One minute won’t matter', [
          out([
            v('d0006-wait'),
            n('Dad doesn’t wait. He lifts it alone, grunts, and shims the leg. He straightens up slowly, a hand on his lower back.'),
            say('dad', 'It’s fine. It’s fine.'),
            n('It’s not fine. I know exactly where this back is going by 2019.'),
          ], [stat('trust.dad', -1), stat('energy', 5), flag('dadBackTweaked'),
            farEnd({ helped: false }, 'The far end — Dad lifted it alone on Dec 3, 2010.')],
          false, 'He didn’t wait — he lifted it alone and hurt his back.',
          { art: react('dad', tableCast('worried', 'worried', 'lift')) }),
        ]),
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 0007 — A purchase needs a bank (or a family on the back step)
// ---------------------------------------------------------------------------
const familyCast = (miles: CastCue['expr'], mom: CastCue['expr'], dad: CastCue['expr'], milesPose: CastCue['pose'] = 'idle'): CastCue[] => [
  c('mom', 'counter', mom, 'idle', 'right'), c('dad', 'table-far', dad, 'hold', 'left'), c('miles', 'table-near', miles, milesPose, 'right'),
];
const bankCast: CastCue[] = [
  c('mom', 'table-side', 'neutral', 'write', 'left'), c('dad', 'table-far', 'neutral', 'hold', 'left'), c('miles', 'table-near', 'thinking', 'idle', 'right'),
];
const stepCast = (momExpr: CastCue['expr'], dadExpr: CastCue['expr'], milesExpr: CastCue['expr'], milesPose: CastCue['pose'] = 'sit'): CastCue[] => [
  c('mom', 'step-left', momExpr, 'sit', 'right'), c('miles', 'step-mid', milesExpr, milesPose, 'right'), c('dad', 'step-right', dadExpr, 'sit', 'left'),
];
const link = (by: PersonId): Effect[] => [
  { t: 'linkBank', by },
  { t: 'transfer', from: 'cash', to: 'bank', cents: 100, memo: `Pocket cash → household balance (${by === 'mom' ? 'Mom' : 'Dad'} supervising)`, supervisor: by },
];

const s0007: Slot = {
  id: '0007', chapter: 1, kind: 'quick', time: '2010-12-03T18:15', title: 'A bank for a dollar', next: '0008',
  variants: [
    {
      id: 'family', priority: 10, when: { all: [{ item: 'star-map' }, { flag: 'walkedWithTess' }] }, speaker: 'narrator', location: 'kitchen',
      art: art('kitchen', 'evening', familyCast('smile', 'smile', 'smile'), { props: ['star-map', 'radio'] }),
      lines: [
        n('Dinner. Dad found the star map in my coat pocket and taped it to the fridge. “Who made this?” His old transistor radio is back on the counter, playing the ballgame.'),
        say('mom', 'After we eat, that map is going out back. All of us.'),
      ],
      prompt: 'The whole family, one kitchen.',
      options: [
        opt('radio', 'Ask about fixing the radio', 'Dad loves explaining things', [
          out([
            v('d0007-radio'),
            say('dad', 'New battery clip and a dab of solder. Most broken things just need somebody stubborn.'),
            n('He turns it so I can see the inside. In 2026 that radio sat dead in a box in my closet. I never asked how it worked.'),
          ], [stat('trust.dad', 1), stat('skill.repair', 1), stat('energy', -2), flag('dadRadio')],
          true, 'He explained it twice, happily.',
          { art: react('dad', familyCast('soft', 'smile', 'laugh', 'point'), { props: ['star-map', 'radio'] }) }),
        ]),
        opt('walk', 'Plan a walk with Dad', 'He might say yes', [
          out([
            v('d0007-walk'),
            say('dad', 'Just us? …Yeah. After the brace, if there’s a brace. Before, if there isn’t.'),
            n('He writes “WALK — M.” on the fridge calendar, under Saturday.'),
          ], [stat('trust.dad', 1), stat('bond.family', 1), stat('energy', -2),
            { t: 'promise', id: 'dad-walk', by: 'dad', to: 'miles', text: 'A walk tomorrow, just us', due: '2010-12-04T16:00' }],
          true, 'He said yes and wrote it down.',
          { art: react('dad', familyCast('smile', 'smile', 'soft'), { props: ['star-map', 'radio'] }) }),
        ]),
        opt('table', 'Help Mom set the table', 'Small jobs, big talks', [
          out([
            v('d0007-set-table'),
            say('mom', 'Top drawer. We only use them for company.'),
            n('While I fold napkins, they talk over my head about their first apartment on Salem Avenue and the radiator that clanked.'),
            say('mom', 'We always said two kids.'),
            say('dad', 'We always said a lot of things.'),
            n('They go quiet. In my 2026 there was never a second kid. I never knew they’d wanted one.'),
          ], [stat('seed.adoption', 1), stat('bond.family', 1), stat('energy', 3), history('Mom and Dad mention they always wanted two kids.')],
          true, 'You heard something they never said in 2026.',
          { art: react('mom', familyCast('soft', 'sad', 'soft'), { props: ['star-map', 'radio'] }) }),
        ]),
      ],
    },
    {
      id: 'bank', priority: 0, speaker: 'narrator', location: 'kitchen',
      art: art('kitchen', 'evening', bankCast, { props: ['checkbook', 'newspaper', 'cash'] }),
      lines: [
        n('After dinner. The CoinClub seller only sells to members with a linked bank account, and I’m eight.'),
        n('Mom is balancing the checkbook. Dad is behind the Dayton paper. My cash is on the table: {cash}.'),
      ],
      prompt: 'A purchase needs a bank. Who do you ask?',
      options: [
        opt('mom', 'Ask Mom to link $1', 'Mom keeps the checkbook', [
          out([
            v('d0007-link-mom'),
            v('reply-mom-approved'),
            n('Supervised: I ask her before it moves. Every time.'),
            n('She writes it in the register: “Miles — $1.00.” I hand her a dollar bill. The checkbook says it’s mine.'),
          ], [...link('mom'), flag('bankAskedMom', 'yes')],
          true, 'She keeps the checkbook — and she said yes.',
          { when: { stat: 'trust.mom', gte: 3 }, art: react('mom', [c('mom', 'table-side', 'soft', 'write', 'left'), c('miles', 'table-near', 'smile', 'idle', 'right'), c('dad', 'table-far', 'neutral', 'hold', 'left')], { props: ['checkbook', 'cash'] }), exhibit: 'register' }),
          out([
            v('d0007-link-mom'),
            v('reply-mom-declined'),
            n('The dollar stays in my pocket. It isn’t about the dollar.'),
          ], [flag('bankAskedMom', 'refused'), stat('energy', -2)],
          false, 'Mom’s trust was below 3/5 after the broken homework promise.',
          { art: react('mom', [c('mom', 'table-side', 'stern', 'write', 'left'), c('miles', 'table-near', 'sad', 'idle', 'right'), c('dad', 'table-far', 'neutral', 'hold', 'left')], { props: ['checkbook', 'cash'] }) }),
        ], { tags: ['Needs Mom’s trust ≥ 3/5', 'Supervised by Mom', '$1.00 cash → household'] }),
        opt('dad', 'Ask Dad to link $1', 'Dad likes a long bet', [
          out([
            v('d0007-link-dad'),
            n('He looks at me over the paper: the long bet, the 2026 thing.'),
            v('reply-dad-approved'),
            n('Household account. I ask him before it moves.'),
          ], [...link('dad'), flag('bankAskedDad', 'yes')],
          true, 'He likes long bets — he’s still holding the Musk receipt.',
          { when: { all: [{ stat: 'trust.dad', gte: 3 }, { flag: 'dadReceipt' }] }, art: react('dad', [c('dad', 'table-far', 'smile', 'hold', 'left'), c('miles', 'table-near', 'smile', 'idle', 'right'), c('mom', 'table-side', 'neutral', 'write', 'left')], { props: ['newspaper', 'cash'] }), exhibit: 'register' }),
          out([
            v('d0007-link-dad'),
            v('reply-dad-approved'),
            n('Household account. I ask him before it moves.'),
            n('He doesn’t ask why. Mom raises an eyebrow and writes it in the register anyway.'),
          ], [...link('dad'), flag('bankAskedDad', 'yes')],
          true, 'He said yes without asking why.',
          { when: { stat: 'trust.dad', gte: 3 }, art: react('dad', [c('dad', 'table-far', 'smile', 'hold', 'left'), c('miles', 'table-near', 'smile', 'idle', 'right'), c('mom', 'table-side', 'neutral', 'write', 'left')], { props: ['newspaper', 'cash'] }), exhibit: 'register' }),
          out([
            v('d0007-link-dad'),
            v('reply-dad-declined'),
            n('His back is talking tonight, and he isn’t doing banking.'),
            n('I should have grabbed the far end.'),
          ], [flag('bankAskedDad', 'refused'), stat('energy', -2)],
          false, 'Dad’s trust had slipped below 3/5 at the table.',
          { art: react('dad', [c('dad', 'table-far', 'stern', 'hold', 'left'), c('miles', 'table-near', 'sad', 'idle', 'right'), c('mom', 'table-side', 'neutral', 'write', 'left')], { props: ['newspaper', 'cash'] }) }),
        ], { tags: ['Needs Dad’s trust ≥ 3/5', 'Supervised by Dad', '$1.00 cash → household'] }),
        opt('keep', 'Keep the cash', 'Cash in hand is safer', [
          out([
            n('I fold the bills back into the coffee can. {cash}, all of it where I can see it.'),
            n('No bank, no buying. Tonight that’s fine.'),
          ], [flag('keptCash'), stat('energy', 2)],
          true, 'Nothing can move without you.',
          { art: react('miles', [c('miles', 'table-near', 'soft', 'hold', 'right'), c('mom', 'table-side', 'neutral', 'write', 'left'), c('dad', 'table-far', 'neutral', 'hold', 'left')], { props: ['cash'] }) }),
        ]),
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 0008 — 7:05 p.m.: the Dec 3 UTC close posts
// ---------------------------------------------------------------------------
const clubCast: CastCue[] = [
  c('miles', 'pc', 'thinking', 'type', 'right'),
  c('mom', 'pc-side', 'neutral', 'idle', 'left', { flag: 'bankAskedMom', eq: 'yes' }),
  c('dad', 'pc-side', 'neutral', 'idle', 'left', { flag: 'bankAskedDad', eq: 'yes' }),
];
const eveningCast: CastCue[] = [c('miles', 'pc', 'thinking', 'type', 'right'), c('mom', 'counter', 'neutral', 'idle', 'right'), c('dad', 'table-far', 'neutral', 'hold', 'left')];

const s0008: Slot = {
  id: '0008', chapter: 1, kind: 'story', time: '2010-12-03T19:05', title: 'The close posts', next: '0009',
  variants: [
    {
      id: 'family', priority: 20, when: { chose: '0007', variant: 'family' }, speaker: 'narrator', location: 'backstep',
      art: art('backstep', 'night', stepCast('smile', 'neutral', 'soft', 'relax'), { props: ['star-map', 'cocoa'] }),
      lines: [
        n('7:05. Somewhere a server just published today’s Bitcoin close. I don’t go look.'),
        n('Mom brings out cocoa. The map is weighted down with a mug on the step.'),
      ],
      prompt: 'The evening is still open.',
      options: [
        opt('call', 'Call Tess about Sunday', 'She’ll want to hear it', [
          out([
            n('I stretch the phone cord to the back door. Tess picks up on the first ring.'),
            v('d0008-call-tess'),
            say('tess', 'Two. Now hold the phone up. I want to record what Orion sounds like from your house.'),
            n('I hold the phone up at the sky. Mom laughs into her cocoa.'),
          ], [stat('friend.tess', 1), flag('tessCalledOrion'), stat('energy', -2)],
          true, 'She did. She recorded it.',
          { art: react('miles', [c('mom', 'step-left', 'laugh', 'sit', 'right'), c('miles', 'step-mid', 'laugh', 'phone', 'right'), c('dad', 'step-right', 'smile', 'sit', 'left')], { props: ['star-map', 'cocoa'] }) }),
        ]),
        opt('vega', 'Invite Mrs. Vega over', 'She’s alone tonight, probably', [
          out([
            n('Mrs. Vega comes over in her green coat with a tin of wedding cookies.'),
            v('d0008-napkin'),
            say('vega', 'I haven’t sat on a back step since Héctor passed. Look at that. Orion.'),
          ], [stat('friend.vega', 1), flag('vegaVisiting'), stat('bond.family', 1)],
          true, 'She was alone — her husband passed two winters ago.',
          { art: react('vega', [c('mom', 'step-left', 'soft', 'sit', 'right'), c('miles', 'step-mid', 'smile', 'sit', 'right'), c('vega', 'step-right', 'soft', 'sit', 'left')], { props: ['star-map', 'cookies'] }) }),
        ]),
        opt('dad', 'Sit close to Dad', 'He might say something', [
          out([
            v('d0008-beside-dad'),
            n('I scoot over until my shoulder is against Dad’s arm. He tells me about the radio, then points past the garage.'),
            say('dad', 'Three in a row. Orion’s belt. My dad showed me that on this step.'),
            say('dad', '…You okay, bud? You’ve been somewhere else all day.'),
            n('He’s right. I was in 2026. I’m here now.'),
          ], [stat('trust.dad', 1), stat('energy', 5)],
          true, 'He said the thing you needed asked.',
          { art: react('dad', [c('mom', 'step-left', 'soft', 'sit', 'right'), c('miles', 'step-mid', 'soft', 'relax', 'right'), c('dad', 'step-right', 'soft', 'sit', 'left')], { props: ['star-map', 'cocoa'] }) }),
        ]),
      ],
    },
    {
      id: 'funded', priority: 10, when: { money: 'bank', gte: 100 }, speaker: 'narrator', location: 'kitchen',
      art: art('kitchen', 'evening', clubCast),
      lines: [
        n('7:05 p.m. in Dayton is just past midnight UTC. Today’s close has posted: $0.2510.'),
        n('The club seller honors the close as its benchmark. One dollar sits in the household balance. {supervisor} pulls a chair up beside me.'),
      ],
      prompt: 'Tap the monitor for the order preview, or choose.',
      computer: { screen: 'pc-club-funded', tabs: [
        { id: 'order', label: 'Order', option: 'buy' },
        { id: 'chart', label: 'Chart' },
        { id: 'account', label: 'Account', option: 'leave' },
      ] },
      options: [
        opt('buy', 'Buy $1 of BTC at $0.2510', 'This is the whole plan', [
          out([
            v('d0008-buy'),
            n('I type 1.00. The preview says 3.98406374 BTC. {supervisor} reads every line before nodding.'),
            n('Click. Receipt #0001. Almost four bitcoins for one dollar, in a wallet on the family computer that only {supervisor} has the password to.'),
            say('mom', 'Four bitcoins. For a dollar. That’s the strangest thing I’ve bought all year.', { flag: 'bankAskedMom', eq: 'yes' }),
            say('dad', 'Four of ’em for a buck. Long bet’s on, bud.', { flag: 'bankAskedDad', eq: 'yes' }),
          ], [{ t: 'buyBtc', from: 'bank', cents: 100, venue: 'CoinClub seller, benchmark = latest UTC close', memo: 'Bought BTC' }, flag('boughtBtc')],
          true, 'The order filled at the posted benchmark.',
          { art: react('monitor', clubCast), exhibit: 'receipt' }),
        ], {
          tags: ['$1.00 household → 398,406,374 sats', 'Price $0.2510 · Dec 3 close', 'Fee $0.00', 'Supervisor present'],
          requires: { money: 'bank', gte: 100 },
          substitute: opt('check', 'Check the household balance', 'Maybe the dollar moved', [
            out([n('The household balance reads {bank}. Not enough for the club minimum.')], [flag('checkedBalance')], true, 'It moved — the balance is short.'),
          ]),
        }),
        opt('leave', 'Leave it in the bank', 'Prices might dip soon', [
          out([
            v('d0008-hold-cash-bank'),
            n('I don’t press Buy. I remember December 2010 as cheap — not exactly how cheap on which day.'),
            n('The dollar stays in the household balance, supervised and waiting.'),
          ], [flag('leftInBank')],
          null, 'Not settled tonight — the next close posts after midnight UTC.',
          { art: react('miles', clubCast) }),
        ], { tags: ['No order placed', '$1.00 stays in household'] }),
        opt('cash', 'Return it to cash', 'Back where I can see', [
          out([
            v('d0008-return-cash'),
            n('{supervisor} hands me a bill and writes “returned” in the register.'),
          ], [{ t: 'transfer', from: 'bank', to: 'cash', cents: 100, memo: 'Household balance → pocket cash' }, flag('returnedToCash')],
          true, 'One dollar, back in the coffee can.',
          { art: react('miles', clubCast) }),
        ]),
      ],
    },
    {
      id: 'unfunded', priority: 0, speaker: 'narrator', location: 'kitchen',
      art: art('kitchen', 'evening', eveningCast),
      lines: [n('7:05 p.m. Today’s UTC close has posted: $0.2510. The club seller’s Buy button is grey: “Bank-linked members only.”')],
      prompt: 'Tap the monitor to look closer, or choose.',
      computer: { screen: 'pc-club-unfunded', tabs: [
        { id: 'chart', label: 'Chart' },
        { id: 'paper', label: 'Paper tracker', option: 'paper' },
        { id: 'account', label: 'Account' },
      ] },
      options: [
        opt('paper', 'Track a paper dollar', 'Practice before real money', [
          out([
            v('d0008-paper'),
            n('The club has a paper tracker. I enter one pretend dollar at tonight’s close.'),
            n('398,406,374 paper sats. They’ll rise and fall with the real thing, and they will never buy me anything.'),
          ], [{ t: 'paperBtc', cents: 100, memo: 'Paper dollar at the Dec 3 close' }, flag('paperTracking')],
          true, 'Practice only — no money moved.',
          { art: react('monitor', eveningCast), exhibit: 'paper' }),
        ], { tags: ['No money moves', 'Paper: 398,406,374 sats', 'Cannot be sold'] }),
        opt('earmark', 'Earmark a dollar of cash', 'A dollar set aside', [
          out([
            n('I put one dollar bill in an envelope and write “BTC” on it in pencil. It’s still my cash. It just isn’t spending money anymore.'),
          ], [{ t: 'earmark', cents: 100, label: 'BTC envelope' }, item('btc-envelope')],
          true, 'Set aside, still in hand.',
          { art: react('miles', eveningCast, { props: ['envelope'] }) }),
        ], {
          tags: ['$1.00 cash labeled “BTC”', 'Still cash in hand'],
          requires: { money: 'unearmarkedCash', gte: 100 },
          substitute: opt('count', 'Count the coffee can', 'Maybe there is enough', [
            out([n('I count the can again: {cash}. Every dollar is already spoken for.')], [flag('countedCash')], false, 'Every dollar was already earmarked.'),
          ]),
        }),
        opt('close', 'Close the page', 'Tonight isn’t about money', [
          out([
            n('I close the browser. The fan whirs down.'),
            n('The price will be there tomorrow. Tonight there’s a house with everyone in it.'),
          ], [stat('energy', 5), stat('bond.family', 1), flag('closedClub')],
          true, 'It wasn’t. The house was full.',
          { art: { room: 'kitchen', light: 'evening', shot: 'reaction', focus: 'dad', cast: [c('miles', 'table-near', 'soft', 'relax', 'right'), c('mom', 'counter', 'smile', 'idle', 'right'), c('dad', 'table-far', 'smile', 'hold', 'left')] } }),
        ]),
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 0009 — The porch star at eight
// ---------------------------------------------------------------------------
type Witnesses = PersonId[];
function starOptions(witnesses: Witnesses, vegaHere: boolean, cast: CastCue[]): [Option, Option, Option] {
  const vegaCast: CastCue = vegaHere ? c('vega', 'steps', 'smile', 'wave', 'left') : c('vega', 'vega-porch', 'smile', 'wave', 'left');
  const withVega = cast.some((x) => x.who === 'vega') ? cast : [...cast, vegaCast];
  const lit = (focus = 'star'): Partial<ArtCue> => ({ shot: 'reaction', focus, cast: withVega, fx: 'starGlow', props: ['porch-star'] });
  const dark = (focus = 'star'): Partial<ArtCue> => ({ shot: 'reaction', focus, cast, fx: 'starPop', props: ['porch-star-dark'] });
  const vegaSays = vegaHere ? '' : ' from her porch';
  return [
    opt('predict', 'Predict it to the family', 'They’ll see it happen', [
      out([
        v('d0009-predict'),
        n('Mom checks her watch. Dad crosses his arms. 8:00. 8:01. The star keeps humming.'),
        say('dad', 'Your crystal ball needs batteries, bud.'),
        n('Then I remember: the plug. Bent prongs, black tape, this morning.'),
        say('vega', `Still lit, Miles? That’s your eagle eye and my tape holding!`),
        n(`Mrs. Vega waves${vegaSays}. The future I remember just got edited by a roll of electrical tape.`),
      ], [
        { t: 'forecast', id: 'porch-star-8pm', claim: 'The porch star goes out at 8:00 tonight', witnesses, outcome: 'averted' },
        flag('starLit'), flag('vegaRecognized'), stat('friend.vega', 1),
      ], false, 'The plug repair this morning kept the star lit.',
      { when: { flag: 'plugRepaired' }, art: lit() }),
      out([
        v('d0009-predict'),
        n('8:00. The star pops, flickers once, and goes dark.'),
        say('mom', '…Miles.'),
        say('dad', 'Lucky guess. Has to be. Right?'),
        n('Neither of them knows about 2026. Both of them just watched me call it to the minute.', { not: { any: [{ knows: 'mom' }, { knows: 'dad' }] } }),
        n('For the one who knows about 2026, it isn’t a guess. For the other, it’s a question.', { any: [{ knows: 'mom' }, { knows: 'dad' }] }),
      ], [
        { t: 'forecast', id: 'porch-star-8pm', claim: 'The porch star goes out at 8:00 tonight', witnesses, outcome: 'correct' },
        flag('starLit', false), flag('familySawForecast'),
      ], true, 'It failed at eight, exactly as remembered.',
      { art: dark('mom') }),
    ]),
    opt('note', 'Seal a private note', 'Proof only I’ll see', [
      out([
        n('I write “8:00 — the star goes out” on a scrap, fold it into an envelope and lick it shut.'),
        n('8:00 comes. The star stays lit.'),
        say('vega', 'Look at that star, Miles! Your sharp eyes and my tape.'),
        n('The note is wrong now. I keep it anyway — proof that things can change.'),
      ], [
        { t: 'forecast', id: 'porch-star-8pm', claim: 'The porch star goes out at 8:00 tonight', witnesses: [], outcome: 'averted' },
        item('sealed-note'), flag('starLit'), flag('vegaRecognized'), stat('friend.vega', 1),
      ], true, 'Nobody saw it — and the repair made it wrong.',
      { when: { flag: 'plugRepaired' }, art: lit('vega') }),
      out([
        n('I seal “8:00 — the star goes out” in an envelope. 8:00. Pop. Dark.'),
        n('I open it alone in the bathroom. My eight-year-old handwriting, right to the minute. Nobody saw. That’s the point.'),
      ], [
        { t: 'forecast', id: 'porch-star-8pm', claim: 'The porch star goes out at 8:00 tonight', witnesses: [], outcome: 'correct' },
        item('sealed-note'), flag('starLit', false),
      ], true, 'Correct, and witnessed by nobody.',
      { art: dark('miles') }),
    ]),
    opt('spare', 'Fetch a spare bulb', 'Fix it before it fails', [
      out([
        n('I dig a spare bulb out of Dad’s garage drawer and run it out to the porch.'),
        v('d0009-bulb'),
        say('vega', 'Belt and suspenders, Miles? That star’s fine — you spotted the plug this morning. My tape doesn’t quit.'),
        n('8:00. The star hums on. I put the bulb back where Dad will never know it moved.'),
      ], [stat('energy', -4), stat('friend.vega', 1), flag('starLit'), flag('vegaRecognized')],
      false, 'It wasn’t going to fail — the morning repair held.',
      { when: { flag: 'plugRepaired' }, art: lit('vega') }),
      out([
        n('I get a spare bulb from Dad’s garage drawer.'),
        v('d0009-bulb'),
        n('Dad follows me out. Behind the planter, the star’s plug is half out, prongs bent. The bulb was never the problem.'),
        say('dad', 'Huh. How’d you spot that?'),
        say('miles', 'It looked loose.'),
        n('Dad swaps in a new plug at 7:58. At 8:00 the star is still humming. Nobody but me knows it was supposed to die.'),
      ], [stat('energy', -4), stat('skill.repair', 1), stat('trust.dad', 1), flag('starLit'), flag('starSaved')],
      true, 'Fixed two minutes before it failed.',
      { art: lit('dad') }),
    ]),
  ];
}

const porchCast: CastCue[] = [c('mom', 'door', 'neutral', 'idle', 'right'), c('dad', 'rail', 'neutral', 'idle', 'left'), c('miles', 'steps', 'worried', 'idle', 'right')];
const visitCast: CastCue[] = [c('mom', 'door', 'smile', 'idle', 'right'), c('dad', 'rail', 'neutral', 'idle', 'left'), c('vega', 'walk', 'smile', 'idle', 'left'), c('miles', 'steps', 'worried', 'idle', 'right')];

const s0009: Slot = {
  id: '0009', chapter: 1, kind: 'quick', time: '2010-12-03T19:50', title: 'The porch star', next: '0010',
  variants: [
    {
      id: 'visit', priority: 10, when: { flag: 'vegaVisiting' }, speaker: 'narrator', location: 'porch',
      art: art('porch', 'night', visitCast, { props: ['porch-star'] }),
      lines: [
        n('7:50. Mrs. Vega walks home the long way, through our front yard, to see our star up close. Mom and Dad come out to wave her off.'),
        n('In the other 2010 the star died at eight sharp, and Dad spent Saturday on a ladder blaming the bulbs.'),
      ],
      prompt: 'Ten minutes until eight.',
      options: starOptions(['mom', 'dad', 'vega'], true, visitCast),
    },
    {
      id: 'default', priority: 0, speaker: 'narrator', location: 'porch',
      art: art('porch', 'night', porchCast, { props: ['porch-star'] }),
      lines: [
        n('7:50. We’re on the front porch so Dad can see how the star looks from the street. It hums on the railing, a little too bright.'),
        n('In the other 2010 it died at eight sharp, and Dad spent Saturday on a ladder blaming the bulbs.'),
      ],
      prompt: 'Ten minutes until eight.',
      options: starOptions(['mom', 'dad'], false, porchCast),
    },
  ],
};

// ---------------------------------------------------------------------------
// 0010 — Two knocks
// ---------------------------------------------------------------------------
const nightCast = (momExpr: CastCue['expr'] = 'soft'): CastCue[] => [c('miles', 'bed', 'soft', 'sit', 'right'), c('mom', 'doorway', momExpr, 'lean', 'left')];
const noteLines: Line[] = [
  say('miles', 'Can I have five minutes alone? I want to write something.'),
  say('mom', 'Five. Then lights.'),
  n('I write by flashlight on the back of my worksheet.'),
  n('“Sat 10:00 — Mrs. Vega’s railing. Gloves.”', { promise: 'vega-saturday' }),
  n('“Sat — build the brace with Dad. Far end.”', { promise: 'brace-saturday' }),
  n('“Sun 2:00 — CALL TESS.”', { promise: 'tess-sunday-call' }),
  n('“Sun — walk with Mom.”', { promise: 'sunday-walks' }),
  n('“Don’t touch the BTC. Don’t brag. Watch.”', { money: 'sats', gt: 0 }),
  n('“The dollar is in the household balance. Ask first.”', { money: 'bank', gte: 100 }),
  n('“Be eight. Be here.”'),
];

const s0010: Slot = {
  id: '0010', chapter: 1, kind: 'quick', time: '2010-12-03T20:55', title: 'Two knocks', next: '0011',
  variants: [
    {
      id: 'momknows', priority: 10, when: { knows: 'mom' }, speaker: 'mom', location: 'bedroom',
      art: art('bedroom', 'night', nightCast('soft'), { fx: 'knock' }),
      lines: [n('Two knocks. The same two knocks as this morning.'), say('mom', 'Hey, 2026. Five minutes till lights out.')],
      prompt: 'The last five minutes of Friday.',
      options: [
        opt('stay', 'Five minutes with Mom', 'She’ll stay till I sleep', [
          out([
            v('d0010-sit-mom'),
            say('mom', 'Is 2010 okay? Is it… better?'),
            say('miles', 'It’s louder. Everybody’s here.'),
            n('She stays until I pretend to be asleep. Then a little longer.'),
          ], [stat('trust.mom', 1), stat('energy', 10), stat('bond.family', 1)],
          true, 'She stayed past the pretending.',
          { art: react('mom', [c('miles', 'bed', 'soft', 'relax', 'right'), c('mom', 'bed-side', 'soft', 'sit', 'left')]) }),
        ]),
        opt('dad', 'Ask for Dad', 'Dad does the best voices', [
          out([
            v('d0010-see-dad'),
            n('Mom calls down the stairs. Dad fills the doorway a minute later.'),
            say('dad', 'Long day, time traveler.', { knows: 'dad' }),
            say('dad', 'Heard you wanted the night shift.', { not: { knows: 'dad' } }),
            n('He tells the one about the raccoon in the furnace, with all the voices. I’d forgotten the voices.'),
          ], [stat('trust.dad', 1), stat('energy', 10), flag('dadBedtime')],
          true, 'The raccoon still has the best voice.',
          { art: react('dad', [c('miles', 'bed', 'laugh', 'relax', 'right'), c('dad', 'doorway', 'laugh', 'lean', 'left')]) }),
        ]),
        opt('note', 'Write a private note', 'Tomorrow-me needs a plan', [
          out(noteLines, [item('friday-note'), stat('energy', 5), flag('privateNote')],
            true, 'A plan, in flashlight pencil.',
            { art: react('miles', [c('miles', 'desk', 'thinking', 'write', 'left')], { props: ['flashlight', 'worksheet'] }), exhibit: 'friday-note' }),
        ]),
      ],
    },
    {
      id: 'default', priority: 0, speaker: 'mom', location: 'bedroom',
      art: art('bedroom', 'night', nightCast('smile'), { fx: 'knock' }),
      lines: [n('Two knocks on my door. This morning they scared me.'), say('mom', 'Five minutes, bud. Then lights out.')],
      prompt: 'The last five minutes of Friday.',
      options: [
        opt('stay', 'Five minutes with Mom', 'She’ll stay till I sleep', [
          out([
            v('d0010-sit-mom'),
            say('mom', 'Big day for a sick day.'),
            n('She tucks the quilt the way I’d forgotten she did, edges under, like an envelope. She stays until I pretend to sleep.'),
          ], [stat('trust.mom', 1), stat('energy', 10), stat('bond.family', 1)],
          true, 'She stayed until you pretended.',
          { art: react('mom', [c('miles', 'bed', 'soft', 'relax', 'right'), c('mom', 'bed-side', 'soft', 'sit', 'left')]) }),
        ]),
        opt('dad', 'Call Dad back in', 'Dad does the best voices', [
          out([
            n('Dad says goodnight from the hall and starts down the stairs.'),
            v('d0010-call-dad'),
            n('He leans back into the doorway, one hand on the frame.'),
            v('reply-dad-table', { chose: '0002', option: 'voicemail' }),
            say('dad', 'Long day, time traveler.', { all: [{ knows: 'dad' }, { not: { chose: '0002', option: 'voicemail' } }] }),
            say('dad', 'Night shift, bud?', { not: { knows: 'dad' } }),
            n('He tells the one about the raccoon in the furnace, with all the voices. I’d forgotten the voices.'),
          ], [stat('trust.dad', 1), stat('energy', 10), flag('dadBedtime')],
          true, 'The raccoon still has the best voice.',
          { art: react('dad', [c('miles', 'bed', 'laugh', 'relax', 'right'), c('dad', 'doorway', 'laugh', 'lean', 'left')]) }),
        ]),
        opt('note', 'Write a private note', 'Tomorrow-me needs a plan', [
          out([v('d0010-note'), ...noteLines], [item('friday-note'), stat('energy', 5), flag('privateNote')],
            true, 'A plan, in flashlight pencil.',
            { art: react('miles', [c('miles', 'desk', 'thinking', 'write', 'left')], { props: ['flashlight', 'worksheet'] }), exhibit: 'friday-note' }),
        ]),
      ],
    },
  ],
};

export const CHAPTER_1: Chapter = {
  number: 1,
  title: 'Ten Dollars',
  checkpoint: 'friday-complete',
  slots: [s0001, s0002, s0003, s0004, s0005, s0006, s0007, s0008, s0009, s0010],
};
