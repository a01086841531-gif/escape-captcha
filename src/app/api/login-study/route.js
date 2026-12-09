import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { featureFields, readLoginFeatures } from '../loginFeatures.js';

export const runtime = 'nodejs';

export async function POST(request) {
  if (process.env.NEXT_PUBLIC_LOGIN_STUDY !== '1') {
    return new Response(null, { status: 404 });
  }
  const features = await readLoginFeatures(request);
  if (features instanceof Response) return features;
  const collectionLabel = 'general';
  const sessionId = randomUUID();
  const directory = path.join(process.cwd(), 'dataset', 'login-study', collectionLabel);
  const record = {
    schemaVersion: 2,
    sessionId,
    label: collectionLabel,
    features: Object.fromEntries(featureFields.map((field) => [field, features[field]])),
  };
  try {
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, `${sessionId}.json`), JSON.stringify(record) + '\n', { flag: 'wx' });
  } catch {
    console.error('Could not save login study session');
    return new Response(null, { status: 500 });
  }
  return new Response(null, { status: 204 });
}

