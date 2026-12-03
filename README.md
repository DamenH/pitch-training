# Pitch Training

A local-first web app for practising **absolute pitch**: identifying notes by ear and singing notes
without a reference. It also teaches **reading music**: naming notes on the staff and sight-singing
written phrases from one given note. It runs entirely in the browser — no backend, no accounts, no network access
needed for exercises. Microphone audio is analysed in memory on your device and never leaves it.

**[Open Pitch Training](https://damenh.github.io/pitch-training/)** ·
[Sharing protocol and agent guide](https://damenh.github.io/pitch-training/agents.txt)

## Features

| Destination | What it does |
| --- | --- |
| **Reference** | Polyphonic piano (octaves 1–7): tap keys to hear full reference tones, including chords; hold a key to sustain it (synth sounds for as long as you hold, the piano until its note dies away). Shows note name, octave and frequency. Start the microphone to match your voice to the last selected key, using the same pitch feedback and scoring settings as Sing. Built-in examples and saved pieces sit below the piano on phones and alongside it on wide windows; play, save, share and download them. Computer keys `A W S E D F T G Y H U J` play C–B, `Z`/`X` change octave. A **Metronome** below the microphone: start/stop, −/+ (`Shift` for 5), a slider from 40 to 208 BPM, and *Tap* to set the tempo by tapping along. It shows the tempo as a metronome mark (♩ = 120) with its Italian term (*Allegro*); *Tempo terms* lists the terms with their meanings and usual ranges (tap one to hear it) and the words for a changing tempo. Clicks are scheduled ahead on the audio clock, so they stay steady, and a tempo change applies from the next beat. It stops when you leave the tab. |
| **Identify** | Tap *Play note* to hear a random note, choose its pitch class on a labeled piano (silent until you submit), submit. After submitting, play any piano key to compare notes in the target's octave. No timer. Shows the correct note, your answer and the octave played. Optional single-play mode, and an optional *random octave* replay that plays the same note in another octave each time. The mode pill next to the title switches between **Notes**, **Octaves** (the note name is given; choose its octave) and **Chroma** (two notes in different octaves: same note or different? “Different” pairs are far apart, a semitone, a fifth, or mixed, set in Settings). Each mode has its own link (`#/identify/notes`, `#/identify/octaves`, `#/identify/chroma`). In Chroma, tapping *Same note* or *Different* answers at once: the buttons turn green or red with a verdict underneath (without naming the notes, which would be a reference), and the next pair plays after a moment (`Enter` skips the wait). An optional *masker* (Settings) plays random notes between the two, and before the first on a replay, so the first can't be held in memory; numbered circles light up while each test note sounds. Keys: `R`/`Space` play, `C`–`B` choose or play comparison notes after submitting (`Shift` = sharp), digits choose an octave, `S`/`D` answer same/different, `Enter` submit / next. **Tempo** (`#/identify/tempo`) plays 8 clicks at a tempo from the range in Settings → Tempo (dots light with each beat; single-play and autoplay on *Next* apply, and the scramble plays uneven clicks). Answer with a term (one tap: the broad terms with room for a tempo in your range, such as Adagio, Andante, Moderato and Allegro; tempos are kept at least 4% inside a term's range, so none sits on a boundary) or, if set in Settings, with a number of BPM, scored in % against the tempo tolerance. Keys: `R`/`Space` play, digits choose a term, `Enter` submit / next. |
| **Tune** | Turn a sound until it matches one you remember. **Pitch** (`#/tune/pitch`) tunes to one remembered reference note, the *anchor note* (any of the 12, chosen under *Options*): a tone starts at a random pitch within an octave of the anchor note (C4 by default), at least 200¢ from the anchor in any octave; drag the wheel (or scroll, or use the arrow keys, `Shift` for 50¢ steps) until it is the anchor, then *Lock in*. At the *Any octave* level any octave counts; at *Exact octave* only the chosen one does, and landing an octave off says so. The wheel only moves the pitch relative to where it is, and its range reaches about two octaves either side of the anchor note with both ends moved at random each round, so the anchor octave and its neighbours are always in reach and neither position nor an end gives the anchor away. With the piano as your instrument the wheel is silent and you *Strike* (`Space`) to hear the current pitch, or let it strike by itself when you stop turning. The reveal shows the error in cents (perfect within 10¢, close within 25¢, found within your tolerance) and plays your note, then the real anchor. A scramble before each round (on by default) washes out the previous reveal. Rounds with nothing answered in the hour before are marked *cold*; History reports their average miss and bias separately. Tune plays the instrument chosen in Settings. *Options* also sets the tolerance. *Octave below* and *Octave above* (`[` and `]`) play the current pitch an octave down or up for the note length in Settings, for carrying the anchor into other octaves; a sustained tone goes quiet meanwhile. *Mute* silences a sustained tone while you keep turning. Keys: arrows tune, `Space` strike (piano), `M` mute, `[`/`]` octaves, `Enter` start / lock in / next. **Tempo** (`#/tune/tempo`): the same idea for tempo. A metronome starts at a random tempo at least 10% from the target, with the tempo hidden; turn the wheel (in proportion: 0.1% per pixel, arrows ±1%, `Shift` ±5%) until it matches, then *Lock in*. At the *Anchor tempo* level (the default) the target is one tempo you learn by heart (♩ = 120 unless changed in *Options*); at *Shown target* each round shows a new target as Settings → Tempo says. The reveal shows the error in % (perfect within 1%, close within 2.5%, found within the tempo tolerance; a term counts anywhere in its range), a ±20% meter, and plays 4 beats at your tempo, then 4 at the target. The scramble before each round plays uneven clicks. Tempo and pitch rounds are cold independently. Keys: arrows tune, `M` mute, `Enter` start / lock in / next. |
| **Read** | Read written music. **Name** (`#/read/name`): a note on a staff; tap its letter (`C`–`B` on a keyboard). A right answer plays the note and moves on after a moment (`Enter` skips the wait). A miss names the note and shows how to find it from the nearest *landmark* (treble G, C and middle C; bass F, C and middle C), counting the steps on the staff. Thirteen stages, each adding one thing: treble landmarks, lines, spaces and the whole staff; the same in bass; both clefs; ledger lines; sharps and flats (♭ ♮ ♯ beside the letters; `Shift`+letter for a sharp); key signatures; and the grand staff with octaves (C4, not just C; digits choose the octave). **Sing** (`#/read/sing`): sight-singing. A short phrase is written on a staff; *Start* plays the home chord (or home note) and the first note. Sing the first note back, then each note in turn at your own pace. A note stays open while you sing it, so you can take a moment to find the pitch; it ends when you pause or breathe (or, at Standard and Strict, when you hold the next note), and the cursor moves on. Only the settled end of a note is scored, and notes that took a while to find are mentioned without counting against you. Three strictness levels (in *Options*): *Relaxed* (±50¢, end of the note, a pause between notes), *Standard* (±40¢, end of the note; the default) and *Strict* (±25¢, the whole note averaged). While you sing, the app only shows that it's listening; afterwards each note turns green, amber or red by the interval from the note you actually sang before it, with a dot where your voice landed. Drift over the phrase is reported but never counts against reading, and a phrase sung an octave away is scored in your octave. *Hear it* plays the phrase as written, *Hear me* plays back the pitches you sang, *Hint* (`H`) plays the next note (that interval then counts as practice), and `R` replays the first note. Phrases are built from scale degrees in a key, in twelve stages from echoing one note, through steps and chord skips, to any leap, new keys, minor, eight-note phrases and chromatic passing notes. They are written in bass or treble clef to suit your vocal range and always played in your range. The microphone ignores the app's own playback. **Progress**: a stage is *mastered* at 90% over your last 20 answers (Name also needs a typical answer under 3 s), and the next stage is then offered, never forced; when a stage is going badly the previous one (or, in Sing, hints before leaps) is offered. Every stage can be chosen from the stage list at any time. About a fifth of the questions review earlier stages, and missed notes and intervals come back more often. Progress is kept on the device apart from History. |
| **Test** | **Sing** (`#/test/sing`): shows a target note. With *Live pitch* on, it's practice: live tuner-style feedback (detected note, cents, above/below/on target), nothing scored, never auto-advances, and a *Detector details* panel shows raw frequency, clarity, level and the reference note, so octave errors are visible. (Old `#/sing-practice` links open it this way.) With *Live pitch* off, it's a test: hold a steady note for about 800 ms to fill the progress bar and lock an answer. Re-record to replace it, or Check answer to score the frozen capture. Pitch and correctness remain hidden until checking. Keys: `Enter` check, `N` next. **Tap** (`#/test/tap`): a target tempo is shown (as 96 BPM, ♩ = 96, or an Italian term, set in Settings); tap it 8 times on the pad or with `Space`/`T`. Taps make no sound, so you can't correct your drift by ear. The tempo is the median of the 7 intervals, scored in % against the tolerance in Settings (a term counts anywhere in its range). The reveal shows your tempo, its term, how far off you were, a ±20% meter and how even your taps were; *Hear it* plays the target. Keys: `Space`/`T` tap, `Backspace` start over, `Enter` next. |
| **Scramble** (Identify, Test) | A per-exercise checkbox. When on, *Next note* first plays about three seconds of random, widely leaping notes (E2–E6, never ending on the new target) with no keys shown, so the next note can't be judged relative to the last. In Sing test the microphone ignores the scramble. Tempo exercises scramble with about 2.5 s of clicks at random, uneven gaps instead, so no steady pulse carries over. |
| **Import** (+ in Pieces) | Choose or drop a MIDI/JSON file, or paste a JSON score. Preview, edit the title, save to Reference, share, and download. |
| **Settings** (gear) | Enabled notes (all / naturals / custom, never empty), playback octave range, vocal range with presets, scoring policy, tolerance, replay policy, volume, duration, sound (sampled grand piano, soft synth, sine, triangle, warm), Chroma masker, sharps/flats, history on/off, reset, offline status and updates. *Tempo*: the range of target tempos (60–160 BPM by default), how targets are shown (number, metronome mark or term) and the tolerance in % (±5% by default). *Identify tempo: answer with* a term (default) or a number. *Read*: the clef for singing (auto from your vocal range, treble or bass), what plays before a phrase, singing strictness (Standard by default), playing the note after naming it, showing your voice on the staff while singing, and *Reset Read progress*. |
| **History** (chart) | Accuracy, totals, per-exercise and per-note accuracy, average response time, recent answers, *Clear history*. A *Reading* section shows naming accuracy and typical time per clef, the notes missed most, sung intervals (up and down separately) and average drift. Tempo results are listed by exercise once tried, with a *Tempo* section showing the average miss in % and whether you tend to rush or drag. |

Keyboard shortcuts are not spelled out in the interface; on desktop, hovering a button shows its key.

### Layout and platform integration

- **Phones:** a sticky title bar (History and Settings at the right), a bottom tab bar for the five
  tabs (Reference, Identify, Tune, Read, Test), and pushed screens (Settings, History, Import) with a Back button. Primary actions stay
  in the thumb zone above the tab bar. Phones on their side get an icon rail instead.
- **Desktop:** a persistent sidebar, and pages that lay out by their own width (container queries).
  The installed desktop app draws into the title bar area (Window Controls Overlay).
- Each tab keeps its place: an unanswered question and the session tally survive visiting other
  screens, and tabs reopen at their previous scroll position. Navigation uses the View Transitions API
  (a fade between tabs, a slide for pushed screens) and respects reduced motion.
- Sounds start on touch-down; the audio context unlocks on the first completed gesture.
- Safari's `navigator.audioSession` is set to *playback*, so notes are audible with the ringer
  switched off (*play-and-record* while the microphone is open).
- The screen stays awake while the microphone listens or a piece plays (Screen Wake Lock).
- Light haptics (Android) on answers and when a sung note locks.
- Share uses the system share sheet on touch devices and copies the link elsewhere; piece playback
  appears in system media controls (Media Session).
- Confirmations and the download menu are bottom sheets on phones and small dialogs on desktop.
- The manifest adds home-screen shortcuts, a maskable icon, `file_handlers` (open `.mid`/`.json`
  with the installed app) and a `share_target` (share a MIDI file to the app on Android; the
  service worker hands it to Import).

There are no streaks, goals, timers, or question limits: practise as long as you like.

## Piano pieces and links

### Compact sharing links

Custom **Copy piece link** URLs use `#/reference?p=...`: a versioned binary
score, optionally raw-DEFLATE compressed, then base64url encoded. Common duration
and velocity are stored once, notes share onset groups, and times use deltas.
Unedited built-ins use their existing short `?example=ID` links. Legacy `?score=`
JSON and `?midi=` links still open. Storage, text input and JSON exports keep their
original format and precision.

Sharing tradeoff: times/durations are rounded to milliseconds (minimum duration
1 ms; endpoints clamped to one hour) and velocities to 7 bits. Ordinary timing
error is at most 0.5 ms; endpoint/minimum-duration adjustments stay below 1 ms.
Decoded links must still pass all existing note/voice limits. The
[fflate](https://github.com/101arrowz/fflate) dependency is bundled locally.

Measured URL **fragment** sizes, excluding the common host/path:

| Piece | Previous JSON | MIDI | Compact | Reduction vs JSON |
| --- | ---: | ---: | ---: | ---: |
| C major chord | 277 | 143 | 48 | 83% |
| C major scale | 1,160 | 289 | 89 | 92% |
| Chromatic scale | 1,889 | 412 | 122 | 94% |
| Twinkle, Twinkle | 3,796 | 635 | 162 | 96% |
| Frère Jacques round | 4,740 | 912 | 214 | 95% |

Run `npm run benchmark:links` to reproduce the measurements, `npm run check &&
npm test` for checks, or `npm run test:pwa` for browser/offline checks. These
measurements use self-contained data; unchanged built-in references are shorter.

On the **Import** screen, choose/drop a `.mid` / `.midi` file,
choose/drop a JSON score file, or paste JSON under **Paste a score** (it starts
with a chord example). **Save** keeps any imported piece on
this device; **Share** embeds it in a URL fragment. **Download** saves a MIDI
file or a JSON backup. Links load a preview without automatically playing or saving.
Playback highlights sounding notes in the selected octave of the reference piano.

**Built-in MIDI examples** includes C major, A natural minor, C major pentatonic,
A minor pentatonic and chromatic scales,
octave leaps, and simple transcriptions of three public-domain melodies: Beethoven's
[Ode to Joy](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=528), the traditional
[Twinkle, Twinkle, Little Star](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2236)
tune, and a two-voice [Frère Jacques](https://noctavepiano.com/en/sheet-music/trad-frere-jacques/)
round. They are generated locally and work offline without a library save or network
fetch. The reference links identify the works; third-party MIDI performances or
modern arrangements are not bundled. Save a copy to edit; removing a saved copy
does not remove the built-in example. **Download MIDI** exports the current piece
as a standard piano-only `.mid` file (including imported or edited pieces).
Stable links such as `#/reference?example=c-major-scale` load examples directly;
all supported IDs are listed in `agents.txt`.

All imported tracks use the existing sampled piano, regardless of program number;
percussion is skipped. Type 0/1 PPQ MIDI timing (including tempo changes), velocity,
and CC64 sustain are supported. Type 2/SMPTE MIDI, other instrument sounds, bends,
and physical MIDI input are not supported yet. Long notes decay after approximately
four seconds because the bundled recordings are finite.

The versioned JSON format and raw-MIDI base64url encoding are documented in
[public/agents.txt](public/agents.txt). That file is shipped as a **real static file**
beside the built HTML, available at `APP_BASE/agents.txt` to browsers and `curl`
without JavaScript or a service worker. It is not the sharing host's root `/agents.txt`.
Legacy links use `#/reference?score=BASE64URL_UTF8_JSON` or
`#/reference?midi=BASE64URL_ORIGINAL_MIDI_BYTES`. These payloads are unpadded, not compressed,
and limited to 64,000 characters; use file export/import for larger pieces.

The library uses a path-namespaced IndexedDB database with localStorage fallback.
Settings/history keys are also path-namespaced; legacy values
are copied once without deleting origin-wide data. This prevents accidental
collisions between apps/paths, not access by other code on the same origin.
Quota and browser origin-clearing still apply to all apps at that origin.
[Storage Buckets](https://developer.chrome.com/docs/web-platform/storage-buckets)
can separate eviction management on supported browsers; they are not security
isolation. Separate origins are required for that. Export backups of saved pieces.

## Development

Requires Node.js 20.19+ (22 recommended).

```sh
npm install
npm run dev        # http://localhost:5173 (microphone works on localhost)
npm run check      # svelte-check + TypeScript (strict)
npm test           # Vitest unit tests for the music/scoring/detection logic
npm run build      # production build into dist/
npm run preview    # serve dist/ locally
npm run verify     # check + test + build
```

To test on a phone on your LAN, run `npm run dev -- --host`. Note that browsers only allow the
microphone on **https** or `localhost`, so for singing on a phone use the GitHub Pages deployment
(or an https tunnel).

## Deployment to GitHub Pages

For a portable single-file version, run `npm run build:single`. It creates
`dist-single/index.html` with JavaScript, CSS, the icon and all 28 piano samples
embedded (including sample attribution). Serve that file over HTTPS for microphone
access on phones. The HTML still works by itself; publish the entire `dist-single/`
directory to also provide installation and offline support. Both builds include a
manifest, app icons, and a service worker scoped to the app's directory.
The `dist-single/` directory can be published as a static site on the share service.
Rebuild it to update the published app; editing source files alone does not rebuild it.

Open **Settings → Install & offline use** and wait for **Ready offline** before
disconnecting. The first online visit saves every exercise and all piano sounds;
singing detects pitch locally after microphone permission is granted. Use **Install
Pitch Training** when offered, the browser's install menu, or Safari's **Share →
Add to Home Screen** on iPhone/iPad. Installation requires HTTPS or localhost
([browser requirements](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)).
Offline caching is disabled in the Vite development server. Settings and history
stay in local storage. Browser storage cleanup can remove offline files.
Updates download in the background and activate after all app windows close.
To apply an update immediately, use **Settings → Install & offline use → Update &
reload** while online. This checks the server, waits for the full offline download,
activates the new version even with other app windows open, and reloads the current
window. Settings, history, saved pieces and other apps' caches are preserved. A failed
download leaves the current offline version available.

To verify offline behavior in Chromium: `npx playwright install chromium`, then
`npm run test:pwa` (builds both variants and tests them under separate URL subpaths).
Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to use a system Chrome/Chromium instead.

The public repository is [DamenH/pitch-training](https://github.com/DamenH/pitch-training).
Pushes to `main` (or a manual workflow run) use `.github/workflows/deploy.yml` to
type-check, test, build and deploy `dist/` to GitHub Pages.

For your own fork, enable **Settings → Pages → Source → GitHub Actions** and
run the workflow on `main`. The included workflow requests the Pages permissions
needed to publish the build.

The build uses a relative base (`./`) and hash routing (`#/identify/notes`, `#/tune/tempo`, `#/test/tap`, `#/settings`, …), so it works
at a domain root or under any repository subpath such as `https://user.github.io/pitch-training/`
without server-side rewrites. To force an absolute base instead, build with
`BASE_PATH=/pitch-training/ npm run build`.

## Architecture

```
src/
  domain/          Pure, framework-free TypeScript (fully unit-tested)
    music.ts         MIDI ↔ frequency, pitch classes, naming, cents, octave equivalence
    pitch.ts         Observation reliability + StablePitchTracker (stable-note detection)
    pitchCapture.ts  Target-independent held-note progress and immutable answer capture
    exercise.ts      Question generation, pitch comparison, answer evaluation
    settings.ts      Settings model, defaults, validation
    anchor.ts        Tune pitch rounds, error in cents, grading, cold rounds
    tempo.ts         Tempo terms and marks, beat scheduling, tap analysis, tempo targets and scoring
    tempoTune.ts     Tune tempo rounds, proportional turning, grading
    history.ts       History entries and summaries
    notation.ts      Spelled notes, clefs, staff positions, key signatures and accidentals
    readName.ts      Read name stages, items, checking and landmark explanations
    readSing.ts      Read sing stages, phrase generation in scale degrees, voice placement and interval scoring
    noteSegmenter.ts Read sing: live pitch → sung notes (a note ends on a pause; its settled end is scored) and strictness levels
    mastery.ts       Stage mastery, struggling, and weights for missed items
    score.ts         MIDI/JSON import/export and score validation
    compactScore.ts  Compact binary sharing codec
    examples.ts      Generated practice patterns and public-domain melodies
  audio/           Browser APIs
    context.ts       Single shared AudioContext, resumed from user gestures
    synth.ts         Polyphonic sampled piano/oscillators, timelines, sustained tones, clicks and score scheduling
    metronome.ts     Look-ahead click scheduler whose tempo can change while it runs
    presets.ts       Synth voices as data (oscillator mix, filter, envelope)
    microphone.ts    getUserMedia + AnalyserNode + Pitchy (McLeod Pitch Method)
  lib/             Svelte 5 reactive stores (settings, history, mic, router, toast, Read progress) and helpers
    native.ts        Platform integrations: touch-down press, haptics, audio session, wake lock
  components/      Piano, PitchMeter, MicPanel, PiecePlayer, ScoreLibrary, Sheet, IdentifyQuestion, SingQuestion, TuneQuestion, Metronome, TempoMark, TempoMeter, TapQuestion, TuneWheel, TempoTuneQuestion, IdentifyTempoQuestion, Staff (SVG notation), StagePath, StagePrompt, ReadOptions
  pages/           ExercisePage (identify and sing modes), TunePitchPage, TuneTempoPage, TapPage, IdentifyTempoPage, ReadNamePage, ReadSingPage, Reference, Import, Settings, History
tests/             Vitest specs, including synthetic pitch-observation sequences
```

The exercise model keeps five things distinct:

1. **Question** — generated target (`createQuestion`), with the scoring policy captured at creation.
2. **Observation** — one raw detector frame `{time, frequency, clarity, rms}`.
3. **Stable pitch** — produced by `StablePitchTracker` only after a consistent run of reliable frames.
4. **Submission** — an immutable held-note capture from `PitchCapture` (or the chosen pitch class in Identify).
5. **Result** — `evaluateIdentify` / `evaluateSing` output.

Identify's note modes and Test → Sing render `ExercisePage` with one exercise kind.
Reference browsing and Import share `PiecePlayer`; parsing and storage remain separate
from playback and presentation. Old Mixed history entries remain readable.

## Artwork

The app icon adapts Font Awesome Free's
[music icon](https://github.com/FortAwesome/Font-Awesome/blob/7.x/svgs/solid/music.svg),
licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The treble and bass clefs on the staff are outlines from [Noto Music](https://fonts.google.com/noto/specimen/Noto+Music)
(Copyright 2018 Google Inc.), licensed under the [SIL Open Font License 1.1](https://openfontlicense.org)
(`public/notation-LICENSE.txt`). Note heads and accidentals are drawn by the app.

## Piano sound

The default sound is a sampled grand piano: the
[Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3) by Alexander Holm,
licensed [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) (credited in Settings and in
`public/samples/piano/LICENSE.txt`). The samples ship with the app (`public/samples/piano/`, ~0.8 MB),
so playback needs no third-party network access.

- 28 recordings, C1–A7, one every minor third, so any note is played from a recording at most one
  semitone away (B7 is two semitones).
- Each file is the 128 kbps MP3 distributed with Tone.js, shortened losslessly to 4.6 s by
  `scripts/trim-mp3.py` (cut at an MP3 frame boundary, no re-encoding). Notes are never held longer
  than the 4 s maximum duration, and the shorter files keep phone memory use low (~1.6 MB per decoded sample).
- **Tuning:** real pianos are stretch-tuned (the top of this one is up to 40¢ sharp). Each sample's
  measured deviation is stored in `src/audio/pianoSamples.ts` and compensated through `playbackRate`.
  When every note C1–B7 was rendered and measured, all were within ±5¢ of 12-TET A440 (mean ≈1.5¢).
  The lowest octave is the least certain, because the fundamental is weak there.
- Levels are peak-normalized per sample so registers play at similar loudness.
- Samples load on demand: the visible octave in Reference, and the configured octave range
  in Identify. If a sample can't load, that note falls back to a synthesized tone.

## Pitch detection and scoring details

- **Capture:** mono, with echo cancellation, noise suppression and auto-gain disabled where the browser
  honours it; falls back to default constraints if rejected. Analysis uses 2048-sample windows
  (~43 ms) once per animation frame.
- **Reliability filter:** a frame becomes a note candidate only if RMS ≥ 0.006, MPM clarity ≥ 0.85 and
  frequency is within 55–1600 Hz. Quiet frames are *silent*, low-clarity frames are *unclear*
  (background noise is never labelled as a note).
- **Stability:** a pitch is stable once voiced sound has lasted ≥ **250 ms** (dropouts < 90 ms
  tolerated), with ≥ 5 frames in that window and ≥ 80 % of them within ±35 cents of the window median.
  The stable value is the median of the consistent frames, so a stray octave jump is outvoted.
  Glides while exploring your range don't qualify.
- **Test capture:** `PitchCapture` accumulates about **800 ms** of steady singing, independent
  of the target note. A short progress bar shows the hold; silence or a sustained pitch change
  resets an unfinished capture. The median pitch is locked until Re-record or Next note.
  Locked answers do not expire and can be checked after stopping the microphone.
- **Scoring:** *Any octave* (default) measures cents against the nearest octave of the target pitch
  class (so A3/A4/A5 all count for A); *Exact note* measures against the exact target. Tolerance
  (default ±50 ¢, configurable 5–100 ¢) is inclusive.
- **Octave errors:** MPM can report an octave too high or low, especially for low or breathy voices.
  Practice mode exposes the detected octave and raw data; in any-octave scoring this does not affect
  the result.
- **History rules for singing:** the first checked capture is the scored answer for that
  question; later re-recordings/checks are feedback only. Recording and re-recording alone
  do not change history. Check answer is disabled until a capture is locked. Practice is never scored.
  Legacy failed-detection entries remain readable.

## Tradeoffs and limitations

- **Offline storage:** a service worker caches the app and all piano sounds. Updates activate
  after all app windows close, or immediately through Settings → Update & reload. Browser storage cleanup can remove offline files and saved data.
- **iOS:** the hardware silent switch mutes Web Audio playback on some iOS versions — turn it off if
  you hear nothing. While the microphone is active, iOS may route playback differently or lower its
  volume; the mic is released when you leave a singing page, press *Stop*, or the tab is hidden.
- Pitch-class selection is uniform across enabled notes, then the octave is uniform within range.
  Immediate repeats of the same pitch class are avoided when more than one note is enabled.
- Settings and history (capped at 5000 entries) live in path-namespaced
  `localStorage`; piano pieces use IndexedDB with a localStorage fallback. Clearing site data
  removes them. Music data and microphone recordings are never uploaded by the app.
