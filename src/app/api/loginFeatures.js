const countFields = [
  'clicks', 'mousePresses', 'touchPresses', 'penPresses',
  'fieldFocuses', 'fieldRevisits', 'invalidFields',
];
export const featureFields = [...countFields, 'elapsedMs', 'firstClickMs'];


function integerBetween(value, max) {
  return Number.isSafeInteger(value) && value >= 0 && value <= max;
}

export async function readStudyJson(request) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    return new Response(null, { status: 403 });
  }
  if (request.headers.get('content-type') !== 'application/json' || !request.body) {
    return new Response(null, { status: 415 });
  }

  try {
    const reader = request.body.getReader();
    const decoder = new TextDecoder();
    let size = 0;
    let body = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 1024) {
        void reader.cancel().catch(() => {});
        return new Response(null, { status: 413 });
      }
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode());
  } catch {
    return new Response(null, { status: 400 });
  }
}

export async function readLoginFeatures(request) {
  const features = await readStudyJson(request);
  if (features instanceof Response) return features;

  if (!features || Object.keys(features).length !== featureFields.length ||
      !countFields.every((field) => integerBetween(features[field], 100_000)) ||
      !integerBetween(features.elapsedMs, 7 * 24 * 60 * 60 * 1000) ||
      (features.clicks === 0 ? features.firstClickMs !== null :
        !integerBetween(features.firstClickMs, features.elapsedMs)) ||
      features.fieldRevisits > features.fieldFocuses) {
    return new Response(null, { status: 400 });
  }

  return features;
}

