"""Equalis: pyBKT yordamida mavzuni bilish ehtimolini hisoblash.
Kirish (stdin, JSON): {"rows": [{"user": 1, "skill": "12", "correct": 1}, ...], "min_answers": 200, "min_users": 20}
Chiqish (stdout, JSON): {"12": {"fitted": false, "users": {"1": 0.61}}, ...}
Ma'lumot kam bo'lsa, model o'rgatilmaydi: pyBKT belgilangan boshlang'ich parametrlar bilan ishlaydi."""
import json
import sys
import numpy as np
import pandas as pd
from pyBKT.models import Model

# Boshlang'ich parametrlar: adabiyotda odatda ishlatiladigan oraliqdagi taxminiy qiymatlar (o'lchangan emas)
START = {"prior": 0.3, "learns": 0.12, "guesses": 0.3, "slips": 0.1, "forgets": 0.0}


def skill_result(rows, min_answers, min_users):
    users = sorted({r["user"] for r in rows})
    fitted = len(rows) >= min_answers and len(users) >= min_users
    # Har o'quvchi oxiriga bitta yordamchi qator: undagi holat barcha haqiqiy javoblardan KEYINGI ehtimol
    data = [(r["user"], r["correct"]) for r in rows]
    frame = lambda d: pd.DataFrame({"order_id": range(1, len(d) + 1), "skill_name": "k", "user_id": [x[0] for x in d], "correct": [x[1] for x in d]})
    model = Model(seed=42, num_fits=5 if fitted else 1, parallel=False)
    if fitted:
        model.fit(data=frame(data))
    else:
        model.coef_ = {"k": {"prior": START["prior"], **{p: np.array([START[p]]) for p in ("learns", "guesses", "slips", "forgets")}}}
        model.fit(data=frame(data), fixed=True)
    out = model.predict(data=frame(data + [(u, 0) for u in users]))
    last = out.groupby("user_id")["state_predictions"].last()
    return {"fitted": fitted, "users": {str(u): round(float(last[u]), 4) for u in users}}


def main():
    req = json.load(sys.stdin)
    by = {}
    for r in req["rows"]:
        by.setdefault(str(r["skill"]), []).append(r)
    json.dump({s: skill_result(v, req.get("min_answers", 200), req.get("min_users", 20)) for s, v in by.items()}, sys.stdout)


if __name__ == "__main__":
    main()
