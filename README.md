# ALPR Capture

Expo (React Native) app for photographing and labelling Colombian plates in the
field. Built against `../capture_app_spec.md`. Three shooting sessions, then retired.

Nothing leaves the device: no accounts, no backend, no cloud upload, no GPS.

## Running it

```bash
npm install
npx expo start
```

Scan the QR code with the **Expo Go** app. No build, no App Store, no EAS
account needed. Keep the Mac and the phone on the same Wi-Fi; if that fails,
`npx expo start --tunnel`.

**The project is pinned to Expo SDK 54 on purpose.** The iOS App Store ships
Expo Go 54.0.2, which runs SDK 54 and nothing newer — Expo Go builds for SDK
55–57 exist but are not published to the App Store, so they need a development
build. Do not run `npx expo install --fix` against a newer SDK unless you are
also moving off Expo Go.

Nothing else to set up — no API keys, no `.env`, no signing certificate.

## Publishing this repo

The app has no secrets: no API keys, no accounts, no backend, no analytics, no
`.env`. Everything it needs is in `app.json` and every byte it produces stays on
the phone.

The one thing that must never reach a public repo is **captured data**.
`alpr_capture/`, `own_photos/` and `*.jsonl` are gitignored: those are
photographs of residents' vehicles, which is personal data under Ley 1581. The
app writes them to the device's document directory, so they can only land here
if a folder gets copied off the phone for testing — which the §11 rehearsal
tells you to do.

Before pushing, `git status` should show no `.jpg` and no `.jsonl`.

The code is proprietary — see [LICENSE](LICENSE). Public to read, not licensed
for reuse.

## The shooting guide

All 14 sections live in the app: **Session screen → Shooting guide**. A jump bar
across the top scrolls to any section; §2 (rhythm) and §9 (field card) are
marked with a dot because the guide says to keep those open while shooting.

Mid-shoot the field card is reachable from the **`?`** button in the camera's top
bar — it opens over the live preview, so the camera never unmounts and no state
is lost.

The §5 session table shows live counts against each session's target
(s1 120 · s2 80 · s3 70 · s4 25 close-ups), so you can see mid-session how far
through you are.

`src/content/guide.ts` is the only copy of the text — there is deliberately no
parallel markdown file to drift from it.

**Two number sets, both correct.** The guide's targets (~270 test-set, ~25
close-ups) sit above the spec's exit gate (240 / 200 positives / 40 negatives),
which is the margin it describes for discarding blurry frames. Coverage and
Session screens report against the gate; the guide screen reports against the
shooting plan.

## Shooting with two phones

Both phones scan the same QR code — Metro serves as many clients as you like.
The second phone needs Expo Go and the same Wi-Fi network (or `--tunnel`).

**Set a different device slot on each phone before the first shot** (Session
screen → Device slot). Each slot owns a disjoint block of the §2.2 sequence
number, so two phones shooting the same plate in the same second still produce
different filenames. Without this both phones start at `0001` and the two
`testset/` folders cannot be merged without losing images.

The slot only moves the counter forward, never back — §2.2 requires a monotonic
sequence, and reusing a number would overwrite an existing capture.

Merging afterwards:

```bash
# from each phone's exported alpr_capture/
cp phone1/testset/*.jpg   phone2/testset/*.jpg    merged/testset/
cp phone1/close_ups/*.jpg phone2/close_ups/*.jpg  merged/close_ups/
cat phone1/captures.jsonl phone2/captures.jsonl >  merged/captures.jsonl
```

Concatenation order does not matter: last-wins resolves per filename, and no
filename appears in both files. Run `acquire import-captures --dry-run` on the
merged folder — a "duplicate filenames" complaint means the slots were not set.

**Coverage does not combine.** Each phone counts only its own captures, so the
missing-character line steers each phone independently. Split the alphabet
between you, or have one phone be the reference and check it between rounds.

## Checking it before the shoot

```bash
npm run typecheck   # tsc over the app
npm run selfcheck   # 48 assertions over the output contract, off-device
```

`selfcheck` exercises the parts that decide whether the output is importable —
filename format, `captured_at` offsets, JSONL serialisation (byte-compared
against the §2.3 example), last-wins resolution, tombstones, coverage
arithmetic, plate validation, and the JPEG header reader (cross-checked against
`sips` on real files, plus synthesised EXIF orientation tags). It is not a
substitute for §8's on-device checklist.

## What it writes

`alpr_capture/` in the app's document directory:

```
alpr_capture/
├── testset/       s1_20260809_193042_0001.jpg
├── close_ups/     s1_20260809_194511_0003.jpg
└── captures.jsonl
```

`captures.jsonl` is append-only. An edit appends a new line with the same
filename (last wins); a delete appends `{"schema":1,"filename":"…","deleted":true}`
and leaves the image in place. The file is never rewritten or reordered, so a
killed app loses at most the line it was writing.

Thumbnails are generated into the **cache** directory, never into
`alpr_capture/` — they must not end up in the export.

## Getting it onto the Mac

Export → **Export folder to Files…**, pick a destination (On My iPhone, iCloud
Drive, a plugged-in drive), then in Finder copy `alpr_capture/` into
`data/raw/own_photos/` and run:

```bash
acquire import-captures --dry-run
acquire import-captures
acquire fetch own_photos
```

Run `--dry-run` against a handful of test captures **before** the real shoot.

## Layout

| Path | What |
|---|---|
| `src/spec.ts` | §2 constants — tags, plate types, consent values, targets |
| `src/lib/record.ts` | JSONL serialisation, last-wins resolution (pure) |
| `src/lib/jpegParse.ts` | JPEG SOF + EXIF orientation reader (pure) |
| `src/lib/capture.ts` | Orientation baking, mirror detection, file placement |
| `src/lib/coverage.ts` | §5 per-character tallies and slice percentages (pure) |
| `src/lib/integrity.ts` | §3.6 export report |
| `src/store/CaptureStore.tsx` | Records, sticky state, the monotonic sequence counter |
| `src/content/guide.ts` | The shooting guide — the single copy, no parallel `.md` |
| `src/screens/` | Session, Capture, Label, Coverage, Review, Export, Guide |
| `tools/selfcheck.ts` | Desktop assertions over the contract |

The four `lib` modules marked *pure* have no native imports, which is what lets
`selfcheck` run them on a laptop.

## The three camera settings that would ruin the shoot (§6)

- **Never mirror.** `facing="back"` is hard-coded, `mirror={false}` is explicit,
  and there is no camera-switch control anywhere in the UI. Every capture's EXIF
  orientation is read back from the file; orientations 2/4/5/7 (the mirrored
  ones) **abort the capture, delete the file and raise an alert**. Still do the
  §8 letter-by-letter check on the first photo.
- **Rotation baked into pixels.** If a capture carries an orientation tag other
  than 1, the image is re-rendered upright and re-encoded at quality 1.0, then
  the header is re-read to confirm. `image_width`/`image_height` always come from
  a raw header read of the final file, never from the camera's report — if the
  two disagree, the header wins and the label screen says so.
- **Full quality.** `quality: 1`. On Android the largest available picture size
  is selected explicitly; iOS already captures at full photo dimensions. No HDR
  stacking, night mode, portrait mode or filters are requested.

Re-encoding is skipped entirely when the camera already writes upright pixels,
so the common path has a single JPEG history.

## Deviations from the spec

- **Review uses tap-to-open, not swipe-to-delete.** Delete lives inside the
  label form, behind a confirmation. Same tombstone, one less gesture library.
- **Export writes a folder rather than a zip.** Zipping 240 full-resolution
  JPEGs in JavaScript would need the whole archive in memory. The Files
  directory picker copies the folder directly.
