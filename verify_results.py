"""Check the published snapshot using Python 3.10+."""
import json
from pathlib import Path

data = json.loads(Path("web/model.json").read_text(encoding="utf-8-sig"))

train, test = data["train"], data["test"]
auc, mae = data["risk"]["score"], data["minutes"]["score"]
assert train + test == 275813 and test == 67270
assert round(auc, 3) == 0.696 and round(mae, 1) == 20.3
for target in ("risk", "minutes"):
    assert len(data[target]["trees"]) > 0
    print(target, len(data[target]["trees"]), "trees")
print(f"Test share {test / (test + train):.1%}, recorded AUC {auc:.3f}, MAE {mae:.1f} min")
