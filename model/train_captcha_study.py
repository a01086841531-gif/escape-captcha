"""Train and use a human-only CAPTCHA anomaly detector offline."""

import argparse
import json
from collections import Counter
from pathlib import Path
from tempfile import NamedTemporaryFile

import joblib
import sklearn
from sklearn.ensemble import IsolationForest
from sklearn.model_selection import StratifiedKFold, cross_val_predict


MODEL_DIR = Path(__file__).resolve().parent
DATA_DIR = MODEL_DIR.parent / "dataset" / "captcha-study" / "human"
MODEL_PATH = MODEL_DIR / "captcha_isolation_forest.joblib"
FEATURES = (
    "mouseMoves", "mouseDistance", "movingMs", "mousePresses", "touchPresses",
    "penPresses", "keyboardClicks", "clicks", "firstClickMs", "elapsedMs",
)
VARIANTS = {"standard", "accessible"}


def feature_row(features):
    row = []
    for name in FEATURES:
        value = features[name]
        if name == "firstClickMs" and value is None:
            row.append(-1)
        elif type(value) is int and value >= 0:
            row.append(value)
        else:
            raise ValueError(f"Invalid feature: {name}")

    if (features["movingMs"] > features["elapsedMs"] or
            features["keyboardClicks"] > features["clicks"]):
        raise ValueError("Inconsistent time or click counts")
    first_click = features["firstClickMs"]
    if ((first_click is None) != (features["clicks"] == 0) or
            (first_click is not None and first_click > features["elapsedMs"])):
        raise ValueError("Inconsistent first click time")
    return row


def read_sample(file):
    try:
        record = json.loads(file.read_text(encoding="utf-8"))
        if record["schemaVersion"] != 1:
            raise ValueError("Unsupported CAPTCHA session schema")
        session_id = record["sessionId"]
        variant = record.get("variant", "standard")
        if not isinstance(session_id, str) or not session_id or variant not in VARIANTS:
            raise ValueError("Invalid session ID or CAPTCHA variant")
        return session_id, variant, feature_row(record["features"])
    except (KeyError, TypeError, ValueError) as error:
        raise ValueError(f"{file}: {error}") from error


def train():
    rows, variants = [], []
    session_ids = set()
    for file in sorted(DATA_DIR.glob("*.json")):
        session_id, variant, row = read_sample(file)
        if session_id in session_ids:
            raise ValueError(f"{file}: Duplicate session ID")
        session_ids.add(session_id)
        rows.append(row)
        variants.append(variant)

    counts = Counter(variants)
    folds = min([4, *counts.values()]) if counts else 0
    if folds < 2:
        raise ValueError("At least two sessions per collected variant are needed for evaluation.")

    model = IsolationForest(n_estimators=300, contamination=0.05, random_state=42)
    splitter = StratifiedKFold(n_splits=folds, shuffle=True, random_state=42)
    splits = splitter.split(rows, variants)
    predictions = cross_val_predict(model, rows, cv=splits, method="predict")
    flagged = Counter(variant for variant, prediction in zip(variants, predictions) if prediction == -1)
    evaluation = {
        "human_sessions": dict(counts),
        "folds": folds,
        "human_sessions_flagged": {variant: flagged[variant] for variant in counts},
        "human_flag_rate": sum(flagged.values()) / len(rows),
    }

    model.fit(rows)
    artifact = {
        "model": model,
        "feature_names": FEATURES,
        "sklearn_version": sklearn.__version__,
        "evaluation": evaluation,
    }
    with NamedTemporaryFile(dir=MODEL_DIR, suffix=".tmp", delete=False) as temp:
        temporary_path = Path(temp.name)
    try:
        joblib.dump(artifact, temporary_path)
        temporary_path.replace(MODEL_PATH)
    finally:
        temporary_path.unlink(missing_ok=True)
    print(json.dumps(evaluation, indent=2))
    print(f"Saved model: {MODEL_PATH}")


def score_row(row):
    artifact = joblib.load(MODEL_PATH)
    if artifact["feature_names"] != FEATURES:
        raise ValueError("Model feature schema does not match the scoring script")
    decision = float(artifact["model"].decision_function([row])[0])
    print(json.dumps({"anomalous": decision < 0, "decision_score": decision}))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    scoring = parser.add_mutually_exclusive_group()
    scoring.add_argument("--score", type=Path, help="Score a single CAPTCHA session JSON")
    scoring.add_argument("--score-features", help="Score a JSON object containing CAPTCHA features")
    args = parser.parse_args()
    try:
        if args.score is not None:
            score_row(read_sample(args.score)[2])
        elif args.score_features is not None:
            score_row(feature_row(json.loads(args.score_features)))
        else:
            train()
    except (KeyError, OSError, TypeError, ValueError) as error:
        raise SystemExit(str(error)) from error
