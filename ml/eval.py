"""Chấm đúng file đã nén sẽ đưa vào app. Chọn ngưỡng trên validation, báo kết quả trên test. Dùng: modal run eval.py --tag full"""
import json
from pathlib import Path
import modal
from train import image, vol, HELD, DATA
app = modal.App("vnfood-embed")
HERE = Path(__file__).parent
image = image.add_local_python_source("train")

@app.function(image=image, volumes={"/v": vol}, cpu=16, memory=16384, timeout=900)
def score(model: bytes, bank: dict, kcal: dict, held: bool):
    import numpy as np, onnxruntime as ort, torch, torch.nn.functional as F
    from concurrent.futures import ThreadPoolExecutor
    o = ort.SessionOptions(); o.intra_op_num_threads = 1
    s = ort.InferenceSession(model, o, providers=["CPUExecutionProvider"])
    flat = lambda x: F.interpolate(torch.from_numpy(x).permute(0, 3, 1, 2).float() / 255, (224, 224), mode="bilinear", antialias=True, align_corners=False)
    def run(x, f):
        with ThreadPoolExecutor(16) as ex: e = np.concatenate(list(ex.map(lambda i: f(flat(x[i:i + 32])), range(0, len(x), 32))))
        return e / np.linalg.norm(e, axis=1, keepdims=True)
    D = {k: np.load(f"{DATA}/{k}.npz") for k in ("validation", "test")}; names = [str(n) for n in D["test"]["names"]]
    assert names == bank["names"]
    C = np.array(bank["vec"]); X = {k: d["x"] for k, d in D.items()}; Y = {k: d["y"] for k, d in D.items()}
    S = {k: run(X[k], lambda b: s.run(None, {"image": b.numpy()})[0]) @ C.T for k in D}
    def prob(sc, a): z = np.exp((sc - sc.max(1, keepdims=True)) * a); return z / z.sum(1, keepdims=True)
    nll = {a: float(-np.log(prob(S["validation"], a)[np.arange(len(Y["validation"])), Y["validation"]] + 1e-12).mean()) for a in (6, 8, 10, 12, 14, 16, 20, 24, 28, 32, 40, 50, 60)}
    a = min(nll, key=nll.get); K = np.array([kcal[n] for n in names]); R = {"scale": a, "nll": nll}
    for k in ("validation", "test"):
        p, y = prob(S[k], a), Y[k]; r = np.argsort(-p, 1); top = p.max(1); ok = r[:, 0] == y
        R[k] = {"top1/3/5": [round(100 * float((r[:, :n] == y[:, None]).any(1).mean()), 1) for n in (1, 3, 5)]}
        for t in (.4, .5, .6, .7, .8):
            sure = top >= t; r5 = np.take_along_axis(p, r[:, :5], 1); est = np.where(sure, K[r[:, 0]], (r5 * K[r[:, :5]]).sum(1) / r5.sum(1)); err = np.abs(est - K[y])
            R[k][f"sure>={t}"] = {"tỉ lệ chắc %": round(100 * float(sure.mean()), 1), "đúng khi chắc %": round(100 * float(ok[sure].mean()), 1) if sure.any() else None, "lệch kcal trung bình": round(float(err.mean())), "trong 20% kcal": round(100 * float((err <= .2 * K[y]).mean()), 1)}
        R[k]["giống nhất, phân vị 1/5/10/50"] = np.percentile(S[k].max(1), [1, 5, 10, 50]).round(3).tolist()
    R["đoán đại một số"] = round(float(np.abs(np.median(K[Y["test"]]) - K[Y["test"]]).mean()))
    pr = S["test"].argmax(1); R["nhầm nhiều nhất"] = [f"{names[i]} → {names[j]}: {c}" for c, i, j in sorted(((int(((Y['test'] == i) & (pr == j)).sum()), i, j) for i in range(len(names)) for j in range(len(names)) if i != j), reverse=True)[:8]]
    if held:  # món model chưa từng học thì điểm giống cao tới đâu
        import timm, torch.nn as nn
        sd = torch.load("/v/held/student.pt", map_location="cpu"); net = timm.create_model("mobilenetv4_conv_small.e2400_r224_in1k", num_classes=0).eval()
        net.load_state_dict({k[4:]: v for k, v in sd.items() if k.startswith("net.")})
        def f(b):
            with torch.no_grad(): return F.linear(net((b - sd["m"]) / sd["d"]), sd["emb.weight"], sd["emb.bias"]).numpy()
        torch.set_num_threads(1); E = {k: run(X[k], f) for k in D}; out = [names.index(n) for n in HELD]; seen = [i for i in range(len(names)) if i not in out]
        c = np.stack([E["validation"][Y["validation"] == i].mean(0) for i in seen]); c /= np.linalg.norm(c, axis=1, keepdims=True); m = (E["test"] @ c.T).max(1); un = np.isin(Y["test"], out)
        R["ngưỡng lạ (tỉ lệ bị chặn %: món lạ, món đã học)"] = {str(t): [round(100 * float((m[un] < t).mean()), 1), round(100 * float((m[~un] < t).mean()), 1)] for t in (.3, .4, .5, .6, .7, .8)}
    return R

@app.local_entrypoint()
def main(tag: str = "full", held: bool = False):
    import re
    d = HERE / "out" / f"{tag}-packed"; root = HERE.parent / "co-xuong"
    lab = dict((a or b, c) for a, b, c in re.findall(r"(?:'([^']+)'|([\w]+)): '(\w+)'", (root / "src/lib/data/guess.ts").read_text().split("LABELS")[1].split("};")[0]))
    food = {f["id"]: f["n"][0] for f in json.loads((root / "src/lib/data/foods.json").read_text())}
    print(json.dumps(score.remote((d / "food.onnx").read_bytes(), json.loads((d / "vectors.json").read_text()), {k: food[v] for k, v in lab.items()}, held), ensure_ascii=False, indent=1))
