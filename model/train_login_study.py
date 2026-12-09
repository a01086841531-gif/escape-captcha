"""Train an offline classifier for the two labeled login study cohorts."""

import json
from collections import Counter
from pathlib import Path

import joblib
import sklearn
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, balanced_accuracy_score, confusion_matrix
from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler


MODEL_DIR = Path(__file__).resolve().parent
DATA_DIR = MODEL_DIR.parent / "dataset" / "login-study"
MODEL_PATH = MODEL_DIR / "login_study_classifier.joblib"
SERVER_MODEL_PATH = MODEL_DIR / "login_study_classifier.json"
LABELS = ("general", "digitally_vulnerable")
FEATURES = (
    "clicks", "mousePresses", "touchPresses", "penPresses", "fieldFocuses",
    "fieldRevisits", "invalidFields", "elapsedMs", "firstClickMs",
)


def feature_row(features):
    row = []
    for key in FEATURES:
        value = features[key]
        if key == "firstClickMs" and value is None:
            row.append(float("nan"))
            continue
        if type(value) is not int or value < 0:
            raise ValueError(f"Invalid feature: {key}")
        row.append(value)
    return row


def load_dataset():
    rows, targets = [], []
    session_ids = set()
    for label in LABELS:
        for file in sorted((DATA_DIR / label).glob("*.json")):
            try:
                record = json.loads(file.read_text(encoding="utf-8"))
                if record["schemaVersion"] != 2 or record["label"] != label:
                    raise ValueError("Unexpected schema or cohort label")
                session_id = record["sessionId"]
                if not isinstance(session_id, str) or not session_id or session_id in session_ids:
                    raise ValueError("Missing or duplicate session ID")
                rows.append(feature_row(record["features"]))
            except (KeyError, TypeError, ValueError) as error:
                raise ValueError(f"{file}: {error}") from error
            session_ids.add(session_id)
            targets.append(label)
    return rows, targets


def main():
    rows, targets = load_dataset()
    counts = Counter(targets)
    folds = min(5, *(counts[label] for label in LABELS))
    if folds < 2:
        raise ValueError("At least two sessions per cohort are required for cross-validation.")

    model = make_pipeline(
        SimpleImputer(strategy="constant", fill_value=-1, keep_empty_features=True),
        StandardScaler(),
        LogisticRegression(class_weight="balanced", max_iter=1000),
    )
    splitter = StratifiedKFold(n_splits=folds, shuffle=True, random_state=42)
    predicted = cross_val_predict(model, rows, targets, cv=splitter)
    evaluation = {
        "session_counts": dict(counts),
        "folds": folds,
        "accuracy": accuracy_score(targets, predicted),
        "balanced_accuracy": balanced_accuracy_score(targets, predicted),
        "confusion_matrix_label_order": LABELS,
        "confusion_matrix": confusion_matrix(targets, predicted, labels=LABELS).tolist(),
    }

    model.fit(rows, targets)
    scaler = model.named_steps["standardscaler"]
    classifier = model.named_steps["logisticregression"]
    server_model = {
        "featureNames": FEATURES,
        "classes": classifier.classes_.tolist(),
        "missingValue": model.named_steps["simpleimputer"].fill_value,
        "mean": scaler.mean_.tolist(),
        "scale": scaler.scale_.tolist(),
        "coefficient": classifier.coef_[0].tolist(),
        "intercept": classifier.intercept_[0],
    }
    temporary_path = SERVER_MODEL_PATH.with_suffix(".tmp")
    temporary_path.write_text(json.dumps(server_model, allow_nan=False), encoding="utf-8")
    temporary_path.replace(SERVER_MODEL_PATH)
    joblib.dump({
        "model": model,
        "feature_names": FEATURES,
        "sklearn_version": sklearn.__version__,
        "evaluation": evaluation,
    }, MODEL_PATH)
    print(json.dumps(evaluation, indent=2))
    print(f"Saved model: {MODEL_PATH}")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError) as error:
        raise SystemExit(str(error)) from error
