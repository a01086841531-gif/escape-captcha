import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { readStudyJson } from '../loginFeatures.js';
import { integerBetween, validCaptchaFeatures } from '../captchaFeatures.js';

export const runtime = 'nodejs';

const puzzles = ['bottles', 'flashlight', 'letter', 'keys'];

export async function POST(request) {
  const mode = process.env.NEXT_PUBLIC_CAPTCHA_STUDY;
  if (mode !== '1' && mode !== 'accessible') return new Response(null, { status: 404 });
  const expectedVariant = mode === 'accessible' ? 'accessible' : 'standard';
  const payload = await readStudyJson(request);
  if (payload instanceof Response) return payload;
  const { variant, puzzle, outcome, attempts, features } = payload ?? {};
  if (!payload || Object.keys(payload).length !== 5 || variant !== expectedVariant || !puzzles.includes(puzzle) ||
      !['passed', 'failed'].includes(outcome) || !integerBetween(attempts, 3) || attempts === 0 ||
      (outcome === 'failed' && attempts !== 3) || !validCaptchaFeatures(features)) {
    return new Response(null, { status: 400 });
  }

  const sessionId = randomUUID();
  const directory = path.join(process.cwd(), 'dataset', 'captcha-study', 'human');
  try {
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, `${sessionId}.json`), JSON.stringify({
      schemaVersion: 1, sessionId, variant, puzzle, outcome, attempts, features,
    }) + '\n', { flag: 'wx' });
  } catch {
    console.error('Could not save CAPTCHA study session');
    return new Response(null, { status: 500 });
  }
  return new Response(null, { status: 204 });
}
