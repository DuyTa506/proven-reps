"""So các đầu ra ngắn trên vector ảnh: tra bảng, MLP ra 4 số, và cầu nối sang BamiBERT cho món chưa có ảnh. modal run heads.py"""
import json, re
from pathlib import Path
import modal
from train import image, vol, HELD
app = modal.App("vnfood-embed")
image = image.pip_install("transformers==4.55.4").add_local_python_source("train")

@app.function(image=image, volumes={"/v": vol}, gpu="T4", cpu=4, memory=24576, timeout=1200)
def heads(macro: dict, text: dict):
    import numpy as np, timm, torch, torch.nn as nn, torch.nn.functional as F
    from transformers import AutoModel, AutoTokenizer
    dev = "cuda"; D = {k: np.load(f"/v/{k}.npz") for k in ("train", "validation", "test")}; names = [str(n) for n in D["train"]["names"]]
    X = {k: torch.from_numpy(d["x"]).permute(0, 3, 1, 2) for k, d in D.items()}; Y = {k: torch.from_numpy(d["y"]).to(dev) for k, d in D.items()}
    def vecs(tag):
        sd = torch.load(f"/v/{tag}/student.pt", map_location=dev); net = timm.create_model("mobilenetv4_conv_small.e2400_r224_in1k", num_classes=0).to(dev).eval(); net.load_state_dict({k[4:]: v for k, v in sd.items() if k.startswith("net.")})
        with torch.no_grad(): f = lambda b: F.normalize(F.linear(net((F.interpolate(b.to(dev).float() / 255, (224, 224), mode="bilinear", antialias=True) - sd["m"]) / sd["d"]), sd["emb.weight"], sd["emb.bias"]), dim=1); return {k: torch.cat([f(b) for b in x.split(256)]) for k, x in X.items()}
    M = torch.tensor([macro[n] for n in names], device=dev); out = torch.tensor([names.index(n) for n in HELD], device=dev); isout = lambda y: torch.isin(y, out)
    def cents(e, y, ks): return torch.stack([F.normalize(e[y == k].mean(0), dim=0) for k in ks])
    def mae(p, y): d = (p - M[y]).abs(); return {"kcal": round(d[:, 0].mean().item()), "đạm": round(d[:, 1].mean().item(), 1), "tinh bột": round(d[:, 2].mean().item(), 1), "béo": round(d[:, 3].mean().item(), 1), "trong 20% kcal": round(100 * (d[:, 0] <= .2 * M[y][:, 0]).float().mean().item(), 1)}
    def mlp(e, t, ev, tv, dout, norm=False, seed=0):
        """MLP nhỏ, dừng ở chỗ tốt nhất trên validation"""
        torch.manual_seed(seed); m = nn.Sequential(nn.Linear(256, 256), nn.GELU(), nn.Dropout(.2), nn.Linear(256, dout)).to(dev); o = torch.optim.AdamW(m.parameters(), 1e-3, weight_decay=.05); best, keep = 9e9, None
        for ep in range(40):
            m.train()
            for b in torch.randperm(len(e), device=dev).split(256):
                p = m(e[b] + .02 * torch.randn_like(e[b])); l = (1 - F.cosine_similarity(p, t[b])).mean() if norm else F.smooth_l1_loss(p, t[b]); o.zero_grad(); l.backward(); o.step()
            m.eval()
            with torch.no_grad(): v = ((1 - F.cosine_similarity(m(ev), tv)).mean() if norm else F.l1_loss(m(ev), tv)).item()
            if v < best: best, keep = v, {k: x.clone() for k, x in m.state_dict().items()}
        m.load_state_dict(keep); return m.eval()
    R = {}
    for tag in ("full", "held"):
        E = vecs(tag); seen = [k for k in range(30) if tag == "full" or names[k] not in HELD]; tr, va = (torch.isin(Y[k], torch.tensor(seen, device=dev)) for k in ("train", "validation"))
        mu, sg = M[seen].mean(0), M[seen].std(0); C = cents(E["train"], Y["train"], seen); m = mlp(E["train"][tr], ((M[Y["train"]] - mu) / sg)[tr], E["validation"][va], ((M[Y["validation"]] - mu) / sg)[va], 4)
        groups = {"mọi món": torch.ones_like(Y["test"], dtype=bool)} if tag == "full" else {"món đã học": ~isout(Y["test"]), "món chưa từng thấy": isout(Y["test"])}
        for g, q in groups.items():
            e, y = E["test"][q], Y["test"][q]; s = e @ C.T; p = (s * 16).softmax(1)
            with torch.no_grad(): r = {"MLP ra 4 số": mae(m(e) * sg + mu, y)}
            r["tra món giống nhất"] = mae(M[seen][s.argmax(1)], y); r["tra bảng có trọng số"] = mae(p @ M[seen], y); r["đoán đại một số"] = mae(M[seen].median(0).values.expand(len(y), 4), y); R[f"{tag}: {g}"] = r
    tok = AutoTokenizer.from_pretrained("Qualcomm-AI-Research/BamiBERT"); bert = AutoModel.from_pretrained("Qualcomm-AI-Research/BamiBERT").to(dev).eval(); b = tok([text[n] for n in names], return_tensors="pt", padding=True).to(dev)
    with torch.no_grad(): h = bert(**b).last_hidden_state; w = b["attention_mask"][..., None]; T = (h * w).sum(1) / w.sum(1)
    seen = [k for k in range(30) if names[k] not in HELD]; T = F.normalize(T - T[seen].mean(0), dim=1); acc = []; q = isout(Y["test"]); y = Y["test"][q]
    for sd in range(3):
        m = mlp(E["train"][tr], T[Y["train"]][tr], E["validation"][va], T[Y["validation"]][va], T.shape[1], True, sd)
        with torch.no_grad(): s = F.normalize(m(E["test"][q]), dim=1) @ T.T
        acc.append([(out[s[:, out].argmax(1)] == y).float().mean().item(), (s.argmax(1) == y).float().mean().item(), (s.topk(5, 1).indices == y[:, None]).any(1).float().mean().item()])
    a = (100 * np.mean(acc, 0)).round(1).tolist(); R["BamiBERT, món chưa có ảnh"] = {"chọn trong 6 món lạ (đoán bừa 16,7)": a[0], "top1 trong 30": a[1], "top5 trong 30": a[2]}
    return R

@app.local_entrypoint()
def main():
    root = Path(__file__).parent.parent / "co-xuong"
    lab = dict((a or b, c) for a, b, c in re.findall(r"(?:'([^']+)'|(\w+)): '(\w+)'", (root / "src/lib/data/guess.ts").read_text().split("LABELS")[1].split("};")[0]))
    food = {f["id"]: f for f in json.loads((root / "src/lib/data/foods.json").read_text())}; raw = json.loads((root / "data/dishes.json").read_text()); d = {x["id"]: x for x in raw["dishes"]}
    text = {k: f"Món {food[v]['vi']}. Nguyên liệu: " + ", ".join(raw["ingredients"][p[0]]["vi"].lower() for p in d[v]["parts"]) + "." for k, v in lab.items()}
    print(json.dumps(heads.remote({k: food[v]["n"] for k, v in lab.items()}, text), ensure_ascii=False, indent=1))
