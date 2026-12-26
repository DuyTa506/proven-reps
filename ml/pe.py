"""Thử nền Perception Encoder: thầy PE-Core L, trò PE-Core T, cùng bộ ảnh và cùng ảnh thử với v2m.
./m.sh run --detach pe.py --what do|thay|tro"""
import json, modal
from train import DIM, K_UNK, UNK, kmeans, load
app = modal.App("vnfood-embed"); vol = modal.Volume.from_name("vnfood-embed", create_if_missing=True)
image = (modal.Image.debian_slim(python_version="3.12").apt_install("curl")
    .pip_install("torch==2.7.1", "torchvision==0.22.1", "timm==1.0.19", "huggingface_hub==0.34.4", "safetensors", "onnx==1.18.0", "onnxruntime==1.22.1", "pillow", "numpy<2.3", "pyarrow==20.0.0")
    .env({"HF_HOME": "/v/hf"}).add_local_python_source("train"))
PE_L, PE_T, MN = "vit_pe_core_large_patch14_336.fb", "vit_pe_core_tiny_patch16_384.fb", "mobilenetv4_conv_medium.e500_r224_in1k"


def topk(sc, y): r = (sc.argsort(1, descending=True) == y[:, None]).float().argmax(1); return [round(100 * (r < k).float().mean().item(), 1) for k in (1, 3, 5)]


def aug(x, size, strong=True):
    """Như train.aug nhưng cho chọn cỡ ảnh ra"""
    import torch, torch.nn.functional as F
    n, dev = len(x), x.device; x = x.float() / 255; U = lambda lo, hi, *s: torch.empty(n, *s, device=dev).uniform_(lo, hi)
    s = torch.sqrt(U(.3 if strong else .6, 1)); r = torch.exp(U(-.25, .25)); sx, sy = (s * r).clamp(max=1), (s / r).clamp(max=1); a = U(-.3, .3); f = torch.sign(torch.rand(n, device=dev) - .5)
    tx, ty = (1 - sx) * U(-1, 1), (1 - sy) * U(-1, 1)
    th = torch.stack([torch.stack([sx * a.cos() * f, -sy * a.sin(), tx], 1), torch.stack([sx * a.sin() * f, sy * a.cos(), ty], 1)], 1)
    x = F.grid_sample(x, F.affine_grid(th, (n, 3, size, size), align_corners=False), mode="bilinear", padding_mode="reflection", align_corners=False)
    x = x * U(.65, 1.35, 1, 1, 1); m = x.mean((1, 2, 3), keepdim=True); x = (x - m) * U(.7, 1.3, 1, 1, 1) + m
    g = x.mean(1, keepdim=True); x = g + (x - g) * U(.6, 1.4, 1, 1, 1); return (x * U(.9, 1.1, 3, 1, 1)).clamp(0, 1)


def fit(x, size):
    import torch.nn.functional as F
    x = x.float() / 255 if x.dtype.is_floating_point is False else x
    return x if x.shape[-1] == size else F.interpolate(x, (size, size), mode="bilinear", antialias=True, align_corners=False)


def net(arch, size=None, **k):
    import timm
    return timm.create_model(arch, num_classes=0, **({"img_size": size} if size and "vit" in arch else {}), **k)


def student(arch, size, pre=True):
    import torch, torch.nn as nn, torch.nn.functional as F
    class S(nn.Module):
        """Nhận ảnh RGB 0–1, trả vector đơn vị"""
        def __init__(s):
            super().__init__(); s.net = net(arch, size, pretrained=pre); pe = "vit" in arch
            s.emb = nn.Linear(s.net.num_features if pe else s.net.head_hidden_size, DIM)
            s.register_buffer("m", torch.tensor([.5] * 3 if pe else [.485, .456, .406]).view(1, 3, 1, 1)); s.register_buffer("d", torch.tensor([.5] * 3 if pe else [.229, .224, .225]).view(1, 3, 1, 1))
        def forward(s, x): return F.normalize(s.emb(s.net((x - s.m) / s.d)), dim=1)
    return S()


def teacher(kind, n):
    import torch.nn as nn
    arch, size = (PE_L, 336) if kind == "pe" else ("vit_base_patch16_siglip_224.v2_webli", 224)
    class T(nn.Module):
        def __init__(s): super().__init__(); s.size = size; s.net = net(arch, pretrained=kind == "pe"); s.head = nn.Linear(s.net.num_features, n)
        def forward(s, x): e = s.net((fit(x, size) - .5) / .5); return e, s.head(e)
    return T()


def data(dev, extra=""):
    """extra: "them" = thêm ảnh món yếu, "them+tho" = thêm cả ảnh thô không nhãn (nhãn -1, chỉ học theo thầy)"""
    import io, tarfile, numpy as np, torch, torch.nn.functional as F
    from concurrent.futures import ThreadPoolExecutor
    from PIL import Image
    D, names = load(); X = {s: torch.from_numpy(d[0]).permute(0, 3, 1, 2).contiguous().to(dev) for s, d in D.items()}; Y = {s: torch.from_numpy(d[1]).to(dev) for s, d in D.items()}
    z = np.load("/v/new/them-test.npz"); X["them"] = torch.from_numpy(z["x"]).permute(0, 3, 1, 2).contiguous().to(dev); Y["them"] = torch.tensor([names.index(str(n)) for n in z["y"]], device=dev)
    small = lambda x: torch.cat([F.normalize(F.interpolate(b.float(), (16, 16), mode="area").flatten(1) - 128, dim=1) for b in x.split(512)]); T = torch.cat([small(X[s]) for s in ("test", "them", "validation")])
    def add(x, y):
        x = torch.from_numpy(x).permute(0, 3, 1, 2).contiguous().to(dev); ok = torch.cat([(q @ T.T).max(1).values for q in small(x).split(1024)]) < .97
        X["train"] = torch.cat([X["train"], x[ok]]); Y["train"] = torch.cat([Y["train"], y.to(dev)[ok]]); print("thêm", int(ok.sum()), "bỏ vì giống ảnh chấm", int((~ok).sum()), flush=True)
    ok = (small(X["them"]) @ small(X["train"]).T).max(1).values < .97; X["them"], Y["them"] = X["them"][ok], Y["them"][ok]
    if "them" in extra: z = np.load("/v/new/them-train.npz"); add(z["x"], torch.tensor([names.index(str(n)) for n in z["y"]]))
    if "tho" in extra:
        t = tarfile.open("/v/new/tho.tar"); B = [t.extractfile(m).read() for m in t.getmembers()]
        with ThreadPoolExecutor(8) as ex: x = np.stack(list(ex.map(lambda b: np.asarray(Image.open(io.BytesIO(b)).convert("RGB")), B)))
        add(x, torch.full((len(x),), -1))
    y = Y["train"]; n = len(names); lb = y >= 0; cnt = torch.bincount(y[lb], minlength=n).float(); rep = (150 / cnt).clamp(1, 3).round().long(); i = lb.nonzero()[:, 0]; idx = i.repeat_interleave(rep[y[i]])
    f = torch.bincount(y[idx], minlength=n).float(); return X, Y, names, torch.cat([idx, (~lb).nonzero()[:, 0]]), (f / f.sum()).log(), {s: d[2] for s, d in D.items()}


def emb(f, x, size, bs=128):
    import torch
    with torch.no_grad(), torch.autocast("cuda", torch.bfloat16): return torch.cat([f(fit(b, size)).float() for b in x.split(bs)])


@app.function(image=image, volumes={"/v": vol}, cpu=4, memory=8192, timeout=900)
def measure():
    """Trước khi tốn tiền dạy: xuất ra ONNX được không, bao nhiêu phép tính, chạy một nhân mất bao lâu"""
    import os, time, numpy as np, onnxruntime as ort, torch
    out = []
    for arch, size in [(MN, 224), (PE_T, 224), (PE_T, 288), (PE_T, 384)]:
        s = student(arch, size).eval(); p = f"/tmp/{size}{arch[:6]}.onnx"
        torch.onnx.export(s, torch.rand(1, 3, size, size), p, input_names=["image"], output_names=["vec"], dynamic_axes={"image": {0: "n"}, "vec": {0: "n"}}, opset_version=17, dynamo=False)
        o = ort.SessionOptions(); o.intra_op_num_threads = 1; q = ort.InferenceSession(p, o, providers=["CPUExecutionProvider"]); x = np.random.rand(1, 3, size, size).astype("float32")
        with torch.no_grad(): err = float(np.abs(q.run(None, {"image": x})[0] - s(torch.from_numpy(x)).numpy()).max())
        t = []
        for _ in range(25): a = time.perf_counter(); q.run(None, {"image": x}); t.append(time.perf_counter() - a)
        out.append({"nền": arch[:24], "ảnh": size, "tham số M": round(sum(v.numel() for v in s.parameters()) / 1e6, 2), "ms một nhân": round(1000 * float(np.median(t)), 1), "lệch ONNX": err})
    vol.commit(); return out


@app.function(image=image, volumes={"/v": vol}, gpu="A100-40GB", cpu=4, memory=49152, timeout=7200)
def teach(tag="pe-l", epochs=4, lr=1e-5, extra=""):
    """Đo đường cong theo số ảnh bằng PE-L giữ nguyên, rồi tinh chỉnh PE-L làm thầy"""
    import math, os, time, torch, torch.nn as nn, torch.nn.functional as F
    torch.manual_seed(0); dev, t0 = "cuda", time.time(); X, Y, names, idx, adj, cut = data(dev, extra); n, unk = len(names), names.index(UNK); T = teacher("pe", n).to(dev); te = Y["test"]; m = te != unk; new = torch.arange(len(te), device=dev) >= cut["test"]
    R = {"tag": tag, "đường cong": {}}
    T.eval(); a, b = [F.normalize(emb(lambda v: T(v)[0], X[s], 336), dim=1) for s in ("train", "test")]; print("đặc trưng", round(time.time() - t0), flush=True)
    for fr in ((1,) if extra else (.1, .25, .5, 1)):
        acc = []
        for sd in range(1 if fr == 1 else 3):
            g = torch.Generator(device=dev).manual_seed(sd); k = torch.cat([(lambda j: j[torch.randperm(len(j), generator=g, device=dev)[:max(2, round(len(j) * fr))]])((Y["train"] == c).nonzero()[:, 0]) for c in range(n)])
            h = nn.Linear(a.shape[1], n).to(dev); o = torch.optim.AdamW(h.parameters(), lr=3e-2, weight_decay=1e-4); ce = torch.bincount(Y["train"][k], minlength=n).float(); w = (ce / ce.sum()).log()
            sch = torch.optim.lr_scheduler.CosineAnnealingLR(o, 600)
            for _ in range(600):
                j = k[torch.randint(len(k), (2048,), device=dev)]; F.cross_entropy(20 * h(a[j]) + w, Y["train"][j], label_smoothing=.05).backward(); o.step(); o.zero_grad(); sch.step()
            with torch.no_grad(): s = h(b); acc.append([topk(s[q], te[q])[0] for q in (m, m & ~new, m & new)])
        R["đường cong"][f"{round(100 * fr)}% ảnh"] = [round(sum(v) / len(acc), 1) for v in zip(*acc)]; print(R["đường cong"], flush=True)
    T.net.set_grad_checkpointing(True); bs = 32; steps = epochs * (len(idx) // bs)
    o = torch.optim.AdamW([{"params": T.net.parameters(), "lr": lr}, {"params": T.head.parameters(), "lr": 1e-3}], weight_decay=.05); sch = torch.optim.lr_scheduler.LambdaLR(o, lambda i: min(1, (i + 1) / 300) * .5 * (1 + math.cos(math.pi * i / max(1, steps))))
    for ep in range(epochs):
        T.train(); perm = idx[torch.randperm(len(idx), device=dev)]
        for z in perm[: len(perm) // bs * bs].split(bs):
            with torch.autocast(dev, torch.bfloat16): _, lo = T(aug(X["train"][z], 336, False))
            loss = F.cross_entropy(lo.float() + adj, Y["train"][z], label_smoothing=.1); o.zero_grad(set_to_none=True); loss.backward(); nn.utils.clip_grad_norm_(T.parameters(), 1.); o.step(); sch.step()
        T.eval(); v = Y["validation"] != unk; print(f"thầy {ep + 1}/{epochs}", topk(emb(lambda q: T(q)[1], X["validation"], 336)[v], Y["validation"][v]), round(time.time() - t0), flush=True)
    s = emb(lambda q: T(q)[1], X["test"], 336); R["thầy"] = {"mọi món": topk(s[m], te[m]), "món cũ": topk(s[m & ~new], te[m & ~new]), "món mới": topk(s[m & new], te[m & new])}
    q = emb(lambda v: T(v)[1], X["them"], 336); R["thầy"]["ảnh thử thêm"] = topk(q, Y["them"]); p = s.argmax(1); R["từng món"] = {names[c]: round(100 * (p[te == c] == c).float().mean().item()) for c in range(n)}
    os.makedirs(f"/v/{tag}", exist_ok=True); torch.save({k: v.half() if v.is_floating_point() else v for k, v in T.state_dict().items()}, f"/v/{tag}/teacher.pt"); json.dump(R, open(f"/v/{tag}/report.json", "w"), ensure_ascii=False); vol.commit(); return R


@app.function(image=image, volumes={"/v": vol}, gpu="A100-40GB", cpu=4, memory=49152, timeout=10800, max_containers=3)
def distil(tag, arch, size, kind, src, epochs=40, lr=5e-4, extra=""):
    import copy, math, os, time, torch, torch.nn as nn, torch.nn.functional as F
    torch.manual_seed(0); torch.backends.cudnn.benchmark = True; dev, t0 = "cuda", time.time(); X, Y, names, idx, adj, cut = data(dev, extra); n, unk = len(names), names.index(UNK)
    T = teacher(kind, n); T.load_state_dict(torch.load(f"/v/{src}/teacher.pt", map_location="cpu")); T = T.to(dev).eval().requires_grad_(False)
    S = student(arch, size).to(dev); W = nn.Parameter(torch.randn(n, DIM, device=dev)); P = nn.Linear(DIM, T.net.num_features, bias=False).to(dev); ema = copy.deepcopy(S).eval(); vit = "vit" in arch
    bs = 256; steps = epochs * (len(idx) // bs); i = 0; big = max(size, 224)
    fresh = [*S.emb.parameters(), *P.parameters()]
    o = torch.optim.AdamW([{"params": S.net.parameters(), "lr": lr if vit else 2e-3, "weight_decay": .05}, {"params": fresh, "lr": 2e-3, "weight_decay": .05}, {"params": [W], "lr": 2e-3, "weight_decay": 0}])
    sch = torch.optim.lr_scheduler.LambdaLR(o, lambda i: min(1, (i + 1) / 300) * .5 * (1 + math.cos(math.pi * i / max(1, steps)))); v = Y["validation"] != unk
    for ep in range(epochs):
        S.train(); perm = idx[torch.randperm(len(idx), device=dev)]
        for b in perm[: len(perm) // bs * bs].split(bs):
            x = aug(X["train"][b], big); y = Y["train"][b]
            with torch.autocast(dev, torch.bfloat16):
                with torch.no_grad(): te, tl = T(x)
                e = S(fit(x, size))
            e = e.float(); lo = 16 * e @ F.normalize(W, dim=1).T
            loss = F.cross_entropy(lo + adj, y, label_smoothing=.1, ignore_index=-1) + 8 * F.kl_div(F.log_softmax(lo / 2, 1), F.log_softmax(tl.float() / 2, 1), log_target=True, reduction="batchmean") + 2 * (1 - F.cosine_similarity(P(e), te.float())).mean()
            o.zero_grad(set_to_none=True); loss.backward(); nn.utils.clip_grad_norm_(S.parameters(), 5.); o.step(); sch.step(); i += 1
            with torch.no_grad():
                k = min(.999, i / (i + 20))
                for p, q in zip(ema.state_dict().values(), S.state_dict().values()): p.lerp_(q, 1 - k) if p.dtype.is_floating_point else p.copy_(q)
        if ep % 5 == 4 or ep == epochs - 1 or ep == 0: print(f"[{tag}] trò {ep + 1}/{epochs} loss {loss.item():.3f} val {topk((emb(ema, X['validation'], size) @ F.normalize(W, dim=1).detach().T)[v], Y['validation'][v])} {time.time() - t0:.0f}s", flush=True)
    te = Y["test"]; m = te != unk; new = torch.arange(len(te), device=dev) >= cut["test"]; et, er = emb(ema, X["test"], size), emb(ema, X["train"], size)
    C = F.normalize(torch.stack([F.normalize(er[Y["train"] == k], dim=1).mean(0) for k in range(n)]), dim=1); U = kmeans(er[Y["train"] == unk], K_UNK); s = et @ C.T; p = s.argmax(1)
    R = {"tag": tag, "tham số M": round(sum(q.numel() for q in S.parameters()) / 1e6, 2), "đầu phân loại": topk((et @ F.normalize(W, dim=1).detach().T)[m], te[m]), "vector": {"mọi món": topk(s[m], te[m]), "món cũ": topk(s[m & ~new], te[m & ~new]), "món mới": topk(s[m & new], te[m & new])}, "từng món": {names[c]: round(100 * (p[te == c] == c).float().mean().item()) for c in range(n)}}
    eh = emb(ema, X["them"], size); sh = eh @ C.T; R["vector"]["ảnh thử thêm"] = topk(sh, Y["them"])
    d = f"/v/{tag}"; os.makedirs(d, exist_ok=True); import numpy as np; ev = emb(ema, X["validation"], size)
    np.savez(f"{d}/vec.npz", names=np.array(names), **{f"{a}_{b}": t.cpu().numpy() for a, b, t in (("test", "e", et), ("test", "y", te), ("them", "e", eh), ("them", "y", Y["them"]), ("validation", "e", ev), ("validation", "y", Y["validation"]))}, test_old=(~new).cpu().numpy(), validation_old=np.arange(len(ev)) < cut["validation"])
    torch.save(ema.state_dict(), f"{d}/student.pt")
    torch.onnx.export(ema.cpu().float(), torch.rand(1, 3, size, size), f"{d}/food.onnx", input_names=["image"], output_names=["vec"], dynamic_axes={"image": {0: "n"}, "vec": {0: "n"}}, opset_version=17, dynamo=False)
    json.dump({"names": names[:-1] + [UNK] * len(U), "vec": torch.cat([C[:-1], U]).cpu().numpy().round(4).tolist()}, open(f"{d}/vectors.json", "w"), ensure_ascii=False)
    R["giây"] = round(time.time() - t0); json.dump(R, open(f"{d}/report.json", "w"), ensure_ascii=False); vol.commit(); return R


@app.local_entrypoint()
def main(what: str = "do", jobs: str = ""):
    if what == "do":
        for r in measure.remote(): print(r)
    elif what == "thay": print(json.dumps(teach.remote(), ensure_ascii=False))
    elif what == "thay2": print(json.dumps(teach.remote("pe-l2", 4, 1e-5, "them"), ensure_ascii=False))
    elif what == "tro":
        for r in distil.starmap([tuple(json.loads(j)) for j in jobs.split(";")], return_exceptions=True): print(r if isinstance(r, Exception) else json.dumps(r, ensure_ascii=False), flush=True)
