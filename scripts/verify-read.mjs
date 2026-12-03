import assert from 'node:assert/strict';
import { expect } from '@playwright/test';

const LETTER_MIDI = { C: 60, D: 62, E: 64, F: 65, G: 67, A: 69, B: 71 };

/** The letter of a treble landmark from the staff's description. */
function trebleLandmark(label) {
  if (label.includes('the second line')) return 'G';
  if (label.includes('the third space') || label.includes('first ledger line below')) return 'C';
  throw new Error(`Unexpected landmark: ${label}`);
}

export async function verifyReadName(page, url) {
  await page.goto(`${url}#/read/name`);
  await expect(page.getByRole('heading', { name: 'Read', exact: true })).toBeVisible();
  const chip = page.getByRole('button', { name: /^Stage \d+: .* Choose a stage$/ });
  await expect(chip).toContainText('Treble landmarks');
  const staff = page.locator('svg.staff');
  const answers = page.getByRole('group', { name: 'Answer', exact: true });

  // D is never a treble landmark, so this is a miss: the landmark walk explains it.
  await answers.getByRole('button', { name: 'D', exact: true }).click();
  await expect(page.locator('.feedback .notice.bad')).toContainText('It’s');
  await expect(page.locator('.feedback .notice.bad')).toContainText('This is a landmark');
  await page.getByRole('button', { name: 'Next', exact: false }).click();

  // Twenty quick right answers master the stage and offer the next one.
  for (let i = 0; i < 20; i++) {
    const letter = trebleLandmark(await staff.getAttribute('aria-label'));
    await answers.getByRole('button', { name: letter, exact: true }).click();
    if (i < 19) {
      await expect(page.locator('.verdict-line.good')).toBeVisible();
      await page.keyboard.press('Enter');
    }
  }
  await expect(page.locator('.prompt')).toContainText('Treble landmarks mastered. Next: Treble lines.');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(chip).toContainText('Treble lines');

  // The path lists every stage; later stages change how you answer.
  await chip.click();
  await page.getByRole('button', { name: /Sharps and flats/ }).click();
  await expect(page.getByRole('radiogroup', { name: 'Accidental', exact: true })).toBeVisible();
  await chip.click();
  await page.getByRole('button', { name: /Grand staff and octaves/ }).click();
  await expect(page.getByRole('group', { name: 'Octave', exact: true })).toBeVisible();
  await expect(staff).toHaveAttribute('aria-label', /^Grand staff/);
  await chip.click();
  await page.getByRole('button', { name: /Treble landmarks/ }).click();
  await expect(chip).toContainText('Treble landmarks');
  console.log('  read name: landmark explanation on a miss, mastery offer, stage path and answer pads passed');
}

async function fakeMicrophone(page) {
  await page.evaluate(() => {
    const original = navigator.mediaDevices.getUserMedia;
    const audio = new AudioContext();
    const oscillator = audio.createOscillator();
    oscillator.frequency.value = 440;
    const gain = audio.createGain();
    gain.gain.value = 0;
    oscillator.connect(gain);
    oscillator.start();
    globalThis.readMic = { audio, oscillator, gain, original };
    navigator.mediaDevices.getUserMedia = async () => {
      const destination = audio.createMediaStreamDestination();
      gain.connect(destination);
      await audio.resume();
      return destination.stream;
    };
  });
  return {
    sing: (midi, volume = 0.3) => page.evaluate(([midi, volume]) => {
      globalThis.readMic.oscillator.frequency.value = 440 * 2 ** ((midi - 69) / 12);
      globalThis.readMic.gain.gain.value = volume;
    }, [midi, volume]),
    quiet: () => page.evaluate(() => { globalThis.readMic.gain.gain.value = 0; }),
    restore: () => page.evaluate(async () => {
      navigator.mediaDevices.getUserMedia = globalThis.readMic.original;
      await globalThis.readMic.audio.close();
      delete globalThis.readMic;
    }),
  };
}

/** The phrase's letters, from the staff's description ("Treble clef, C major. 3 notes: C, D, E."). */
async function phraseLetters(page) {
  const label = await page.locator('svg.staff').getAttribute('aria-label');
  const names = label.split(': ')[1].replace(/\.$/, '').split(', ');
  for (const n of names) assert(/^[A-G]$/.test(n), `C major phrases have no accidentals: ${label}`);
  return names;
}

/** MIDI notes for letters, each in the octave nearest the one before. */
function nearest(letters, start = 48) {
  let previous = start;
  return letters.map((l) => {
    const pc = LETTER_MIDI[l] % 12;
    const midi = pc + 12 * Math.round((previous - pc) / 12);
    previous = midi;
    return midi;
  });
}

/** Sings each note and pauses after it. `search` first sings this far off the note, as if finding it. */
async function singPhrase(page, mic, midis, search = 0) {
  for (const [i, midi] of midis.entries()) {
    if (search) {
      await mic.sing(midi + search);
      await page.waitForTimeout(350);
    }
    await mic.sing(midi);
    // A note stays open while it is sung; pausing ends it and the status moves on to the next note.
    await expect(page.locator('.listen .hearing')).toHaveText('Hearing you', { timeout: 3000 });
    await page.waitForTimeout(700);
    await expect(page.locator('.listen .status')).toHaveText('Pause, or hold the next note, when you’re on it');
    await mic.quiet();
    if (i + 1 < midis.length) await expect(page.locator('.listen .status')).toHaveText(`Sing note ${i + 2} of ${midis.length}`, { timeout: 3000 });
    else await expect(page.locator('.feedback .verdict')).toBeVisible({ timeout: 3000 });
    await page.waitForTimeout(150);
  }
}

export async function verifyReadSing(page, url) {
  await page.goto(`${url}#/read/sing`);
  const mic = await fakeMicrophone(page);
  const chip = page.getByRole('button', { name: /^Stage \d+: .* Choose a stage$/ });
  await expect(chip).toContainText('Echo');
  const status = page.locator('.listen .status');

  // Echo: the given note sung back, in any octave.
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(status).toHaveText('Sing the note back', { timeout: 15000 });
  const [given] = await phraseLetters(page);
  await mic.sing(nearest([given], 48)[0]);
  await page.waitForTimeout(800);
  await expect(page.locator('.feedback .verdict')).toHaveCount(0);
  await mic.quiet();
  await expect(page.locator('.feedback .verdict')).toContainText('On the note', { timeout: 3000 });

  // Steps from home: two intervals, both right, then again with the last one a semitone sharp.
  await chip.click();
  await page.getByRole('button', { name: /Steps from home/ }).click();
  await expect(chip).toContainText('Steps from home');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(status).toHaveText('Sing the given note back', { timeout: 15000 });
  const letters = await phraseLetters(page);
  assert.equal(letters.length, 3);
  assert.equal(letters[0], 'C', 'Steps from home starts on the home note');
  const midis = nearest(letters, 48);
  // Capture must ignore sound while the app plays the given note again.
  await page.getByRole('button', { name: 'First note', exact: true }).click();
  await expect(status).toHaveText('Listening paused while the app plays');
  await mic.sing(midis[0] + 7);
  await page.waitForTimeout(600);
  await mic.quiet();
  await expect(status).toHaveText('Sing the given note back', { timeout: 6000 });
  await singPhrase(page, mic, midis);
  await expect(page.locator('.feedback .verdict')).toContainText('2 of 2 intervals right');
  await expect(page.locator('svg.staff .note.good')).toHaveCount(2);

  await page.getByRole('button', { name: 'Again', exact: true }).click();
  await expect(status).toHaveText('Sing the given note back', { timeout: 15000 });
  await singPhrase(page, mic, [midis[0], midis[1], midis[2] + 1]);
  await expect(page.locator('.feedback .verdict')).toContainText('1 of 2 intervals right');
  await expect(page.locator('svg.staff .note.bad')).toHaveCount(1);
  await expect(page.locator('.feedback .verdict')).toContainText('you sang');

  // Finding each note from a little below counts: only the settled end of a note is scored.
  await page.getByRole('button', { name: 'Again', exact: true }).click();
  await expect(status).toHaveText('Sing the given note back', { timeout: 15000 });
  await singPhrase(page, mic, midis, -0.7);
  await expect(page.locator('.feedback .verdict')).toContainText('2 of 2 intervals right');

  // Strictness is chosen in Options and shown beside the key when it isn't Standard.
  await page.getByRole('button', { name: 'Options', exact: true }).click();
  await page.getByRole('radio', { name: 'Relaxed' }).check({ force: true });
  await expect(page.getByText('Take your time to find each note.')).toBeVisible();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(page.locator('.stage-area .key')).toContainText('Relaxed');
  await mic.restore();

  await page.goto(`${url}#/history`);
  const reading = page.getByRole('region', { name: 'Reading' });
  await expect(reading).toContainText('Naming, treble clef');
  await expect(reading.getByRole('list', { name: 'Sung intervals' })).toContainText('up');
  await expect(page.locator('.recent')).toContainText('Read sing');
  console.log('  read sing: echo, notes ending on a pause, finding the note, capture paused during playback, interval scoring, strictness and history passed');
}
