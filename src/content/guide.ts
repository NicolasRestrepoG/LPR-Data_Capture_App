/**
 * The shooting guide, in the app so it is readable in the field.
 *
 * This is the single copy — there is no parallel markdown file to drift from.
 * Inline `**bold**` and `` `code` `` are rendered by <Rich>; everything else is
 * a block type handled in GuideScreen.
 */

export type Block =
  | { t: 'p'; text: string }
  | { t: 'sub'; text: string }
  | { t: 'ul'; items: string[] }
  | { t: 'ol'; items: string[] }
  | { t: 'check'; items: string[] }
  | { t: 'pre'; text: string }
  | { t: 'note'; tone: 'warn' | 'info' | 'bad'; title?: string; text: string }
  /** Term/description pairs — tables from the source, restacked to fit a phone. */
  | { t: 'dl'; items: { term: string; desc: string; meta?: string }[] }
  /** Rendered from live capture counts rather than static text. */
  | { t: 'sessionPlan' }
  | { t: 'fieldCard' };

export type Section = {
  id: string;
  /** Section number as it appears in the source document. */
  n: number;
  title: string;
  /** Short label for the jump bar. */
  chip: string;
  /** The two the guide says to keep open while shooting. */
  pinned?: boolean;
  blocks: Block[];
};

export const GUIDE_HEADLINE =
  'About 290 photos, roughly 2½ hours spread over 3–4 occasions.';

/** §5 — the shooting plan. Separate from spec.ts GOALS, which are the exit gate. */
export const SESSION_PLAN = [
  {
    id: 's1',
    kind: 'testset' as const,
    when: 'Daytime, overcast or mid-morning',
    target: 120,
    time: '~50 min',
    focus: 'Bulk of the set. Most of your negatives.',
  },
  {
    id: 's2',
    kind: 'testset' as const,
    when: 'Golden hour / dusk',
    target: 80,
    time: '~35 min',
    focus: 'Long shadows, half-lit plates, lots of angles.',
  },
  {
    id: 's3',
    kind: 'testset' as const,
    when: 'After dark',
    target: 70,
    time: '~35 min',
    focus: 'Turn flash on for ~30 of them.',
  },
  {
    id: 's4',
    kind: 'close_ups' as const,
    when: 'Any good even light',
    target: 25,
    time: '~25 min',
    focus: 'Separate trip. Take your time.',
  },
];

export const GUIDE: Section[] = [
  {
    id: 'quick',
    n: 1,
    title: 'The 60-second version',
    chip: 'Quick',
    blocks: [
      { t: 'p', text: 'You are collecting two completely different things.' },
      {
        t: 'sub',
        text: 'CLOSE-UPS (~20–30 photos) — perfect, boring photos of plates',
      },
      {
        t: 'p',
        text: 'Sharp, square-on, filling the frame, clean plates, good light. These become the *font* the system draws with.',
      },
      {
        t: 'sub',
        text: 'TEST-SET PHOTOS (~270 photos) — deliberately varied photos of cars',
      },
      {
        t: 'p',
        text: 'Different distances, angles, times of day. Dirty plates. Ugly plates. These become the *exam* the system is graded on.',
      },
      {
        t: 'note',
        tone: 'info',
        title: 'The trap',
        text: 'Your instinct will be to take nice photos. For the test set that is exactly wrong. A test set full of clean, close, straight-on plates makes the model look brilliant and tells you nothing about whether it works at the gate.',
      },
      {
        t: 'note',
        tone: 'bad',
        title: '⚠️ Check for mirroring before photo #1',
        text: 'Take one photo of a plate you can read. Compare it letter by letter with the real plate. If it comes out backwards, **stop** and fix the app. A mirrored photo is a permanently wrong label and there is no way to detect it later.',
      },
    ],
  },
  {
    id: 'rhythm',
    n: 2,
    title: 'The walking rhythm',
    chip: 'Rhythm',
    pinned: true,
    blocks: [
      {
        t: 'p',
        text: "This is the whole trick. Don't think about hitting quotas — just walk a row of parked cars and follow this rhythm. The variety happens automatically.",
      },
      {
        t: 'pre',
        text: `Walk down a row.
Photograph every car you pass.

DEFAULT         ~4-5 m back
                straight at the plate

every 3rd car   first take 2-3 paces
                sideways
                -> the "angle" shots

every 5th car   first back up to ~10 m
                -> the "small plate" shots`,
      },
      {
        t: 'p',
        text: "That's it. One photo per car, keep moving. Around **12 seconds per car**, so 120 photos is about 25 minutes of shooting plus walking time.",
      },
      {
        t: 'note',
        tone: 'warn',
        text: '**Do not** stop to find a better angle, clean the plate, or wait for a car to move. Anything awkward is exactly what you want.',
      },
    ],
  },
  {
    id: 'why',
    n: 3,
    title: 'What the two photo types are for',
    chip: 'Why',
    blocks: [
      { t: 'sub', text: 'Close-ups — become the 36 letters and digits' },
      {
        t: 'p',
        text: 'The typeface used on Colombian plates **is not published anywhere**. You cannot download it. Every lookalike font produces a system that hits an invisible accuracy ceiling, and it looks like a software bug for weeks before anyone suspects the font.',
      },
      {
        t: 'p',
        text: 'So the letters have to be rebuilt from your photographs. That is what these ~20–30 photos are.',
      },
      {
        t: 'p',
        text: '**What good looks like:** the plate fills most of the frame, taken from directly in front, sharp enough to see the edge of every stroke, no glare across the characters, plate in decent condition.',
      },
      { t: 'sub', text: 'Test-set photos — become the measuring instrument' },
      {
        t: 'p',
        text: 'These answer one question, over and over for a year: *how well does it actually work?* They are **never** used to train the model — only to grade it.',
      },
      {
        t: 'p',
        text: "That's why variety matters more than quality. Every condition missing from this set is a condition you are blind to.",
      },
      {
        t: 'p',
        text: '**What good looks like:** roughly what a camera at a gate would see. Some easy, some hard, some barely readable.',
      },
    ],
  },
  {
    id: 'rules',
    n: 4,
    title: 'Four rules',
    chip: 'Rules',
    blocks: [
      {
        t: 'ol',
        items: [
          "**Never guess a plate.** If you can't read it, mark it `unknown` in the app. A guessed label silently corrupts the only thing you measure against. Marking `unknown` is free and honest.",
          "**Don't clean the plate.** Dirt, fading and damage are the point.",
          "**Vary the distance more than feels natural.** Standing 10 m back feels too far. It isn't — that's where the system gets hard, and it's what needs measuring.",
          '**Don\'t zoom.** Use the normal 1× lens. Phone "2×" is usually a digital crop — an upscaled blur, not a real distant plate.',
        ],
      },
    ],
  },
  {
    id: 'sessions',
    n: 5,
    title: 'The four sessions',
    chip: 'Sessions',
    blocks: [
      {
        t: 'p',
        text: "Three *different* occasions for the test set — different hours, ideally different days and different car parks. One session's photos all share the same light and weather, and a model tested only on those looks great right up until the first cloudy evening.",
      },
      { t: 'sessionPlan' },
      {
        t: 'p',
        text: 'That totals about **270 test-set + 25 close-ups**, which leaves comfortable margin above the minimums after you throw away the blurry ones.',
      },
      { t: 'sub', text: 'Per session, roughly' },
      {
        t: 'p',
        text: 'Of every 10 test-set photos: **8 normal cars, 2 negatives**. Don\'t count precisely — the app shows you where you are.',
      },
      { t: 'sub', text: 'Session 3 (night) — the flash half' },
      {
        t: 'p',
        text: 'Halfway through the night session, **turn the flash on and leave it on** for the rest. Aim for ~30 flash photos.',
      },
      {
        t: 'p',
        text: 'Colombian plates are *retroreflective* — under a flash they light up like a road sign, completely unlike a normal photo. The real system will use an infrared light that does exactly the same thing. If the model later struggles and nobody has photos of what a plate looks like under flash, there is no way to fix it. Thirty photos now is cheap insurance.',
      },
      { t: 'sub', text: 'Session 4 (close-ups) — do it on a different day' },
      {
        t: 'p',
        text: "Shoot the close-ups on a different day from when you check them. Fresh eyes catch crooked and blurry crops that you'll wave through on the day.",
      },
      {
        t: 'p',
        text: 'Take about 8–10 easy ones first, then **open the coverage screen** and shoot specifically for whatever letters are still missing. Expect the last few letters to take longer than the first twenty.',
      },
    ],
  },
  {
    id: 'negatives',
    n: 6,
    title: 'Negatives — the odd ones out',
    chip: 'Negatives',
    blocks: [
      {
        t: 'p',
        text: 'About **1 in 5** of your test-set photos should be something the system must *refuse* to read. You need at least 40 of these.',
      },
      {
        t: 'dl',
        items: [
          {
            term: '`non_plate`',
            desc: 'Any car with **no front plate** at all',
            meta: 'Easy — very common',
          },
          {
            term: '`publico`',
            desc: '**White** plate instead of yellow (taxis, buses, delivery)',
            meta: 'Worth hunting',
          },
          { term: '`moto`', desc: 'Motorcycle plate — two lines instead of one', meta: 'Easy' },
          {
            term: 'others',
            desc: 'Diplomatic, official, trailer, temporary',
            meta: 'Rare — grab if seen',
          },
        ],
      },
      {
        t: 'note',
        tone: 'warn',
        title: 'White publico plates are the important ones',
        text: "They have the same three letters, same three numbers, same size and same font as a resident's plate — only the colour and the small print differ. If the system can't tell them apart, it will read one confidently and open the gate for it. That is the exact failure this whole project exists to prevent.",
      },
      {
        t: 'p',
        text: "For `non_plate` and `moto` you don't type a plate number at all. Just set the type and save.",
      },
    ],
  },
  {
    id: 'stand',
    n: 7,
    title: 'Where to stand',
    chip: 'Position',
    blocks: [
      { t: 'p', text: 'At about 5 metres from the car:' },
      {
        t: 'pre',
        text: `            CAR
             |
             |
    +--------+--------+
    |        |        |
   5 paces  2 paces  straight
   ~25 deg  ~10 deg    on
 (the limit) (angle)  (normal)
    |        |        |
    +--------+--------+
             |
          5 m|
             |
            YOU`,
      },
      {
        t: 'ul',
        items: [
          "**Sideways** is the one that's tracked. Two to five paces to the left or right.",
          '**Height** varies for free — SUVs and low sports cars give it to you automatically.',
          "**Keep the phone level.** Don't tilt it sideways.",
          "Don't go beyond ~5 paces aside — past that is outside what the system will ever see.",
        ],
      },
    ],
  },
  {
    id: 'collect',
    n: 8,
    title: 'Deliberately collect these',
    chip: 'Collect',
    blocks: [
      { t: 'p', text: "They're easy to miss and disproportionately useful:" },
      {
        t: 'check',
        items: [
          'Plates **half in sun, half in shade** — very common at a gate, and brutal',
          'Plates with a **decorative frame** (frames often cut off the first and last character — a specific failure the system needs to be tested on)',
          'Plates with **bolt heads** over the numbers',
          '**Dirty, faded, sun-bleached** plates',
          '**Backlit** — sun behind the car',
          'A **mix of vehicle heights** — sedans and SUVs',
          '**Old and new** plates — faded vs bright reflective',
        ],
      },
    ],
  },
  {
    id: 'card',
    n: 9,
    title: 'Field card',
    chip: 'Field card',
    pinned: true,
    blocks: [{ t: 'fieldCard' }],
  },
  {
    id: 'after',
    n: 10,
    title: 'After every session',
    chip: 'After',
    blocks: [
      {
        t: 'p',
        text: 'Copy the folder off the phone into `data/raw/own_photos/`, then run `acquire import-captures --dry-run`. It prints exactly what is still missing:',
      },
      {
        t: 'pre',
        text: `Sprint 2.1 exit gate (test set):
  OK positives      218 / 200
  -- negatives       31 / 40
  OK night           26% / 15%
  OK |yaw| > 10 deg  33% / 25%
  -- test set chars >= 5
     still needed: Qx3 Wx5 Xx2`,
      },
      {
        t: 'p',
        text: 'Anything with `--` is not done yet. Plan the next session around it.',
      },
      {
        t: 'note',
        tone: 'warn',
        text: "**Do this after session 1, not at the end.** It's how you find out you're short on white plates while there are still two sessions left to fix it.",
      },
    ],
  },
  {
    id: 'rehearsal',
    n: 11,
    title: 'Before the real thing: a five-photo rehearsal',
    chip: 'Rehearsal',
    blocks: [
      { t: 'p', text: 'Worth twenty minutes.' },
      {
        t: 'ol',
        items: [
          'Take 5 photos: 3 normal, 1 with no plate, 1 you deliberately mark `unknown`.',
          'Edit one of them in the app; delete another.',
          'Copy to the computer and run `acquire import-captures --dry-run`.',
          'It should say **"dry run: valid"**.',
        ],
      },
      {
        t: 'p',
        text: 'If it complains, fix the app now. Discovering a format problem after 290 photos is the one avoidable disaster here.',
      },
    ],
  },
  {
    id: 'trouble',
    n: 12,
    title: 'If something goes wrong',
    chip: 'Trouble',
    blocks: [
      {
        t: 'dl',
        items: [
          {
            term: 'Photos come out mirrored',
            desc: '**Stop.** Fix the app, discard everything shot so far.',
          },
          {
            term: "Can't find white `publico` plates",
            desc: 'Taxi ranks, delivery bays, bus stops. Weekday mornings.',
          },
          {
            term: "Can't find `Q`, `W`, `X`",
            desc: 'Genuinely rare here. Scan plates *without* photographing until you spot one — much faster. If you truly can\'t, top up from an online plate archive.',
          },
          {
            term: 'Ran out of light mid-session',
            desc: "Stop and start a new session. Don't mix a session's conditions.",
          },
          {
            term: 'Photographed the same car twice',
            desc: 'Harmless — duplicates get removed automatically.',
          },
          {
            term: 'Not sure if a plate counts as an "angle" shot',
            desc: 'If you took paces sideways, tag it. Roughly right is fine.',
          },
        ],
      },
    ],
  },
  {
    id: 'privacy',
    n: 13,
    title: 'Privacy, briefly',
    chip: 'Privacy',
    blocks: [
      {
        t: 'ul',
        items: [
          'Frame the **plate plus about one car width**. Not people, not car interiors.',
          'Public or shared parking → `visitor-signage`.',
          "A specific neighbour's car → ask, get it **in writing**, mark `resident-signed`.",
          "Don't shoot inside private garages without asking.",
          "Don't share the raw photos. Only results and anonymised crops leave your machine.",
        ],
      },
      { t: 'p', text: 'Full detail in `legal_privacy_co.md`.' },
    ],
  },
  {
    id: 'done',
    n: 14,
    title: 'What "done" looks like',
    chip: 'Done',
    blocks: [
      {
        t: 'check',
        items: [
          '~270 test-set photos across **three** genuinely different sessions',
          '≥200 normal yellow plates, ≥40 odd ones',
          '≥40 taken after dark, ~30 of those with flash',
          '~1 in 3 taken from an angle',
          '~1 in 5 taken from far back',
          '~20–30 close-ups covering **every letter and digit at least twice**',
          '`acquire import-captures --dry-run` shows **all OK**, no `--`',
        ],
      },
      {
        t: 'p',
        text: 'Then Phase 2 opens: the letters get extracted from your close-ups, and the plate generator gets built.',
      },
    ],
  },
];
