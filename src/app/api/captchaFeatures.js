const countFields = ['mouseMoves', 'mousePresses', 'touchPresses', 'penPresses', 'keyboardClicks', 'clicks'];
const fields = [...countFields, 'elapsedMs', 'movingMs', 'mouseDistance', 'firstClickMs'];

export function integerBetween(value, max) {
  return Number.isSafeInteger(value) && value >= 0 && value <= max;
}

export function validCaptchaFeatures(features) {
  return Boolean(features && Object.keys(features).length === fields.length &&
    countFields.every((name) => integerBetween(features[name], 1_000_000)) &&
    integerBetween(features.elapsedMs, 24 * 60 * 60 * 1000) &&
    integerBetween(features.movingMs, features.elapsedMs) &&
    integerBetween(features.mouseDistance, 1_000_000_000) &&
    (features.clicks === 0 ? features.firstClickMs === null : integerBetween(features.firstClickMs, features.elapsedMs)) &&
    features.keyboardClicks <= features.clicks);
}
