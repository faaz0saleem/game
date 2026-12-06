/**
 * One-time integration of the add-on's choice table with this project's
 * stable ids. Key format: "slot/variant/option" ("*" = every variant that
 * offers the option). Tests check that each linked option's outcomes speak
 * exactly the listed lines, and that quiet rows stay silent.
 */
export interface ChoiceLink { row: string; keys: string[] }

/** Indexed in the same order as voice-lines.json → choices. */
export const CHOICE_LINKS: ChoiceLink[] = [
  { row: 'Ask about paid chores', keys: ['0001/*/work'] },
  { row: 'Tell Dad about 2026', keys: ['0001/*/dad'] },
  { row: 'Tell Mom about 2026', keys: ['0001/*/mom'] },
  { row: 'Untangle one strand', keys: ['0002/work/lights'] },
  { row: 'Share the job with Tess', keys: ['0002/work/halfshare'] },
  { row: 'Book Saturday instead', keys: ['0002/work/saturday'] },
  { row: 'Tell Dad about Elon Musk in 2026', keys: ['0002/dad/musk', '0002/fallback/musk'] },
  { row: 'Describe the old voicemail', keys: ['0002/dad/voicemail', '0002/fallback/voicemail'] },
  { row: 'Ask him to sit with you', keys: ['0002/dad/sit', '0002/fallback/sit'] },
  { row: 'Show her the calendar', keys: ['0002/mom/calendar'] },
  { row: 'Tell her about the old apartment', keys: ['0002/mom/apartment'] },
  { row: 'Ask for a quiet minute', keys: ['0002/mom/quiet'] },
  { row: 'Finish both sides', keys: ['0003/*/finish'] },
  { row: 'Show the hard problem', keys: ['0003/*/hard'] },
  { row: 'Admit the page is blank', keys: ['0003/*/blank'] },
  { row: 'Sketch a bakery homepage', keys: ['0004/default/bakery'] },
  { row: 'Copy the Bitcoin quote', keys: ['0004/default/quote'] },
  { row: 'Print Tess’s star map', keys: ['0004/*/map'] },
  { row: 'Find a library book', keys: ['0004/quiet/book'] },
  { row: 'Make Mom a calendar', keys: ['0004/quiet/calendar'] },
  { row: 'Walk to the corner', keys: ['0005/*/walk'] },
  { row: 'Invite her to draw', keys: ['0005/*/draw'] },
  { row: 'Promise a Sunday call', keys: ['0005/*/sunday'] },
  { row: 'Lift with Dad', keys: ['0006/*/help'] },
  { row: 'Draw a new brace', keys: ['0006/*/brace'] },
  { row: 'Ask him to wait', keys: ['0006/*/wait'] },
  { row: 'Ask Mom to link a dollar', keys: ['0007/bank/mom'] },
  { row: 'Ask Dad to link a dollar', keys: ['0007/bank/dad'] },
  { row: 'Keep the dollar private', keys: ['0007/bank/keep'] },
  { row: 'Ask about fixing the radio', keys: ['0007/family/radio'] },
  { row: 'Plan a walk with Dad', keys: ['0007/family/walk'] },
  { row: 'Help Mom set the table', keys: ['0007/family/table'] },
  { row: 'Buy one dollar of BTC', keys: ['0008/funded/buy'] },
  { row: 'Leave the dollar at the bank', keys: ['0008/funded/leave'] },
  { row: 'Return the dollar to cash', keys: ['0008/funded/cash'] },
  { row: 'Track a pretend dollar', keys: ['0008/unfunded/paper'] },
  { row: 'Earmark a dollar', keys: ['0008/unfunded/earmark'] },
  { row: 'Close the price page', keys: ['0008/unfunded/close'] },
  { row: 'Call Tess about Sunday', keys: ['0008/family/call'] },
  { row: 'Bring Vega a napkin', keys: ['0008/family/vega'] },
  { row: 'Set a place beside Dad', keys: ['0008/family/dad'] },
  { row: 'Tell the dinner table', keys: ['0009/*/predict'] },
  { row: 'Seal a dated prediction', keys: ['0009/*/note'] },
  { row: 'Fetch the spare bulb', keys: ['0009/*/spare'] },
  { row: 'Let Mom sit beside you', keys: ['0010/*/stay'] },
  { row: 'Call Dad back in', keys: ['0010/default/dad'] },
  { row: 'Write yourself a note', keys: ['0010/default/note'] },
  { row: 'Ask to see Dad', keys: ['0010/momknows/dad'] },
  { row: 'Keep it in your notebook', keys: ['0010/momknows/note'] },
];

/**
 * Replies are ordinary voiced lines inside the outcome that actually
 * happened, so the engine's resolved result decides whether they play.
 * This table records where each one lives, for tests.
 */
export const REPLY_LINKS: Record<string, { key: string; when: string }> = {
  'reply-dad-musk': { key: '0002/*/musk', when: 'the Musk line was chosen' },
  'reply-mom-approved': { key: '0007/bank/mom', when: 'flags.bankAskedMom === "yes"' },
  'reply-mom-declined': { key: '0007/bank/mom', when: 'flags.bankAskedMom === "refused"' },
  'reply-dad-approved': { key: '0007/bank/dad', when: 'flags.bankAskedDad === "yes"' },
  'reply-dad-declined': { key: '0007/bank/dad', when: 'flags.bankAskedDad === "refused"' },
  'reply-dad-table': { key: '0010/default/dad', when: 'choices["0002"].option === "voicemail"' },
};
