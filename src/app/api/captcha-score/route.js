import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import { validCaptchaFeatures } from '../captchaFeatures.js';
import { readStudyJson } from '../loginFeatures.js';

export const runtime = 'nodejs';
const run = promisify(execFile);
const maxConcurrentScores = 2;
let pendingScores = 0;

export async function POST(request) {
  const features = await readStudyJson(request);
  if (features instanceof Response) return features;
  if (!validCaptchaFeatures(features)) return new Response(null, { status: 400 });
  if (pendingScores >= maxConcurrentScores) return new Response(null, { status: 503 });

  pendingScores += 1;
  try {
    const script = path.join(process.cwd(), 'model', 'train_captcha_study.py');
    const { stdout } = await run(process.env.CAPTCHA_PYTHON || 'python', [
      '-B', script, '--score-features', JSON.stringify(features),
    ], { timeout: 12000, maxBuffer: 4096, windowsHide: true, signal: request.signal });
    const { anomalous } = JSON.parse(stdout);
    if (typeof anomalous !== 'boolean') return new Response(null, { status: 503 });
    return Response.json({ verification: anomalous ? 'bot' : 'passed' });
  } catch {
    return new Response(null, { status: 503 });
  } finally {
    pendingScores -= 1;
  }
}
