import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { featureFields, readLoginFeatures } from '../loginFeatures.js';

export const runtime = 'nodejs';

export async function POST(request) {
  const features = await readLoginFeatures(request);
  if (features instanceof Response) return features;

  try {
    const file = path.join(process.cwd(), 'model', 'login_study_classifier.json');
    const model = JSON.parse(await readFile(file, 'utf8'));
    if (model.featureNames?.length !== featureFields.length ||
        !featureFields.every((name, index) => name === model.featureNames[index]) ||
        !model.classes?.includes('general') || !model.classes?.includes('digitally_vulnerable')) {
      throw new Error('Invalid login model schema');
    }

    const score = featureFields.reduce((sum, name, i) => {
      const value = features[name] ?? model.missingValue;
      return sum + (value - model.mean[i]) / model.scale[i] * model.coefficient[i];
    }, model.intercept);
    if (!Number.isFinite(score)) throw new Error('Invalid login model score');

    const predicted = model.classes[score > 0 ? 1 : 0];
    return Response.json({ challenge: predicted === 'general' ? 'escape-room' : 'accessible-escape-room' });
  } catch {
    return new Response(null, { status: 503 });
  }
}
