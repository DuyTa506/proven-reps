"""Chưng cất SigLIP 2 thành model nhỏ biến ảnh món ăn thành vector 256 chiều. Chạy trên Modal: modal run --detach train.py"""
import modal

app = modal.App("vnfood-embed")
vol = modal.Volume.from_name("vnfood-embed", create_if_missing=True)
image = (modal.Image.debian_slim(python_version="3.12").apt_install("curl")
    .pip_install("torch==2.7.1", "torchvision==0.22.1", "timm==1.0.19", "huggingface_hub==0.34.4", "safetensors", "onnx==1.18.0", "onnxruntime==1.22.1", "pillow", "numpy<2.3", "pyarrow==20.0.0"))
SIZE, DIM = 288, 256
HELD = ["banh-xeo", "com-tam", "bun-rieu", "goi-cuon", "banh-cuon", "cao-lau"]


SRC = "https://huggingface.co/datasets/jeandeanny/vn-food-combined-2026/resolve/main/data/"
PARTS = {"train": 8, "validation": 2, "test": 2}
DATA = "/v/vn103"
# Món hiếm gặp trong bữa ăn thường ngày: không nhận nữa, dùng làm ví dụ "không biết"
RARE = """baba-nau-chuoi-dau nam-pia khau-nhuc tiet-canh thit-trau-gac-bep goi-ca-chich com-lam cha-com kho-quet luon-om-chuoi-dau luon-xao-xa-ot mam-chung mam-tep-chung-thit
oc-buou-hap oc-huong-xao oc-len-xao-dua cua-hap-bia muc-nhoi-thit kho-muc-nuong cut-lon-xao-me ga-hap-la-chanh banh-cong banh-la banh-tai-heo banh-tom-ho-tay banh-gai banh-giay banh-u banh-can banh-da-lon""".split()
UNSEEN = ["tiet-canh", "com-lam", "banh-u", "oc-huong-xao", "kho-muc-nuong"]  # món hiếm không cho học, chỉ để chấm
UNK, K_UNK = "khong_biet", 24


def load():
    """Ghép VN103 (bỏ món hiếm) với ảnh tự gom. Trả {phần: (x, y)} và tên; 'không biết' luôn đứng cuối."""
    import numpy as np
    old = {s: np.load(f"{DATA}/{s}.npz") for s in PARTS}; new = {s: np.load(f"/v/new/new-{s}.npz") for s in PARTS}
    on = [str(n) for n in old["train"]["names"]]; assert not set(RARE + UNSEEN) - set(on)
    names = [n for n in on if n not in RARE] + sorted(set(new["train"]["y"].tolist()) - {UNK}) + [UNK]; at = {n: i for i, n in enumerate(names)}; D = {}; rng = np.random.default_rng(0)
    for s in PARTS:
        y = old[s]["y"]; keep = []
        for k, n in enumerate(on):
            j = np.flatnonzero(y == k)
            if n in RARE:
                if (n in UNSEEN) != (s == "test"): continue
                j = rng.permutation(j)[:40 if s == "train" else 15]
            keep.append(j)
        keep = np.concatenate(keep); D[s] = (np.concatenate([old[s]["x"][keep], new[s]["x"]]), np.array([at.get(on[k], at[UNK]) for k in y[keep]] + [at[str(n)] for n in new[s]["y"]]), len(keep))
    return D, names


SAME = {"bo-nuong-la-lot": "bo-la-lot"}  # hai thư mục cùng một món


@app.function(image=image, volumes={"/v": vol}, cpu=16, memory=49152, timeout=1800)
def prepare():
    """Tải ảnh, cắt vuông, thu về 288 px, lưu thành mảng để GPU đọc thẳng."""
    import json, os, subprocess
    from concurrent.futures import ProcessPoolExecutor
    import numpy as np, pyarrow.parquet as pq
    if os.path.exists(f"{DATA}/test.npz"):
        return "có sẵn"
    files = [f"{s}-{i:05d}-of-{n:05d}.parquet" for s, n in PARTS.items() for i in range(n)]
    ps = [subprocess.Popen(["curl", "-sSfL", "--retry", "5", "-o", f"/tmp/{f}", SRC + f]) for f in files]
    assert all([p.wait() == 0 for p in ps]), "tải lỗi"
    raw = json.loads(pq.read_schema(f"/tmp/{files[0]}").metadata[b"huggingface"])["info"]["features"]["label"]["names"]
    names = sorted({SAME.get(n, n) for n in raw}); to = np.array([names.index(SAME.get(n, n)) for n in raw]); out = {}
    os.makedirs(DATA, exist_ok=True)
    jobs = [(f, k) for f in files for k in range(4)]
    with ProcessPoolExecutor(16) as ex: n = dict(zip(jobs, ex.map(decode, *zip(*jobs))))
    for s in PARTS:
        z = [np.load(f"/tmp/{f}.{k}.npz") for f, k in jobs if f.startswith(s + "-")]
        x, y = np.concatenate([q["x"] for q in z]), to[np.concatenate([q["y"] for q in z])]
        np.savez(f"{DATA}/{s}.npz", x=x, y=y, names=np.array(names)); out[s] = (sum(v for (f, _), v in n.items() if f.startswith(s + "-")), len(y), int(np.bincount(y, minlength=len(names)).min()))
    vol.commit()
    return out


def decode(f, k):
    import io
    import numpy as np, pyarrow.parquet as pq
    from PIL import Image, ImageOps
    t = pq.read_table(f"/tmp/{f}"); xs, ys, all_ = [], [], range(k, len(t), 4)
    im_, lab = t["image"], t["label"]
    for i in all_:
        try:
            im = ImageOps.exif_transpose(Image.open(io.BytesIO(im_[i].as_py()["bytes"]))).convert("RGB")
            xs.append(np.asarray(ImageOps.fit(im, (SIZE, SIZE), Image.BICUBIC), dtype=np.uint8)); ys.append(lab[i].as_py())
        except Exception as e:
            print("bỏ", f, i, e)
    np.savez(f"/tmp/{f}.{k}.npz", x=np.stack(xs), y=np.array(ys, dtype=np.int64))
    return len(all_)


@app.function(image=image, volumes={"/v": vol}, gpu="A10G", cpu=4, memory=49152, timeout=7200, max_containers=2)
def train(tag: str = "full", held: bool = False, t_epochs: int = 6, s_epochs: int = 40, arch: str = "mobilenetv4_conv_small.e2400_r224_in1k"):
    import copy, json, math, os, time
    import numpy as np, timm, torch, torch.nn as nn, torch.nn.functional as F
    torch.manual_seed(0); np.random.seed(0); torch.backends.cudnn.benchmark = True
    dev, t0 = "cuda", time.time()
    D, names = load()
    X = {s: torch.from_numpy(d[0]).permute(0, 3, 1, 2).contiguous().to(dev) for s, d in D.items()}
    Y = {s: torch.from_numpy(d[1]).to(dev) for s, d in D.items()}
    out = [names.index(n) for n in HELD] if held else []
    seen = [k for k in range(len(names)) if k not in out]
    remap = torch.full((len(names),), -1, device=dev); remap[seen] = torch.arange(len(seen), device=dev)
    idx = (remap[Y["train"]] >= 0).nonzero()[:, 0]
    # Món ít ảnh được xem lặp lại (tối đa 3 lần mỗi vòng, mỗi lần cắt và đổi sáng khác nhau)
    cnt = torch.bincount(remap[Y["train"][idx]], minlength=len(seen)).float(); rep = (150 / cnt).clamp(1, 3).round().long(); idx = idx.repeat_interleave(rep[remap[Y["train"][idx]]])
    print(f"[{tag}] {len(names)} nhãn, ảnh dạy {len(Y['train'])}, sau khi lặp {len(idx)}, ít nhất {int(cnt.min())} ảnh", flush=True)
    freq = torch.bincount(remap[Y["train"][idx]], minlength=len(seen)).float()

    def flat(x): return F.interpolate(x.float() / 255, (224, 224), mode="bilinear", antialias=True, align_corners=False)
    def aug(x, strong=True):
        """Cắt, xoay, lật và đổi sáng ngay trên GPU"""
        n = len(x); x = x.float() / 255
        s = torch.sqrt(torch.empty(n, device=dev).uniform_(0.3 if strong else 0.6, 1)); r = torch.exp(torch.empty(n, device=dev).uniform_(-.25, .25))
        sx, sy = (s * r).clamp(max=1), (s / r).clamp(max=1); a = torch.empty(n, device=dev).uniform_(-.3, .3); f = torch.sign(torch.rand(n, device=dev) - .5)
        tx, ty = (1 - sx) * torch.empty(n, device=dev).uniform_(-1, 1), (1 - sy) * torch.empty(n, device=dev).uniform_(-1, 1)
        th = torch.stack([torch.stack([sx * a.cos() * f, -sy * a.sin(), tx], 1), torch.stack([sx * a.sin() * f, sy * a.cos(), ty], 1)], 1)
        x = F.grid_sample(x, F.affine_grid(th, (n, 3, 224, 224), align_corners=False), mode="bilinear", padding_mode="reflection", align_corners=False)
        u = lambda lo, hi: torch.empty(n, 1, 1, 1, device=dev).uniform_(lo, hi)
        x = x * u(.65, 1.35); x = (x - x.mean((1, 2, 3), keepdim=True)) * u(.7, 1.3) + x.mean((1, 2, 3), keepdim=True)
        g = x.mean(1, keepdim=True); x = g + (x - g) * u(.6, 1.4); x = x * torch.empty(n, 3, 1, 1, device=dev).uniform_(.9, 1.1)
        return x.clamp(0, 1)

    class Teacher(nn.Module):
        def __init__(s):
            super().__init__(); s.net = timm.create_model("vit_base_patch16_siglip_224.v2_webli", pretrained=True, num_classes=0); s.head = nn.Linear(s.net.num_features, len(seen))
        def forward(s, x): e = s.net((x - .5) / .5); return e, s.head(e)
    class Student(nn.Module):
        """Nhận ảnh RGB 0–1, trả vector đơn vị"""
        def __init__(s):
            super().__init__(); s.net = timm.create_model(arch, pretrained=True, num_classes=0); s.emb = nn.Linear(s.net.head_hidden_size, DIM)
            s.register_buffer("m", torch.tensor([.485, .456, .406]).view(1, 3, 1, 1)); s.register_buffer("d", torch.tensor([.229, .224, .225]).view(1, 3, 1, 1))
        def forward(s, x): return F.normalize(s.emb(s.net((x - s.m) / s.d)), dim=1)

    def embed(f, x, bs=256):
        with torch.no_grad(), torch.autocast(dev, torch.bfloat16): return torch.cat([f(flat(b)).float() for b in x.split(bs)])
    def topk(sc, y): r = (sc.argsort(1, descending=True) == y[:, None]).float().argmax(1); return [round(100 * (r < k).float().mean().item(), 1) for k in (1, 3, 5)]
    def cents(e, y, n): return F.normalize(torch.stack([F.normalize(e[y == k], dim=1).mean(0) for k in range(n)]), dim=1)

    T = Teacher().to(dev); bs = 64; steps = t_epochs * (len(idx) // bs)
    opt = torch.optim.AdamW([{"params": T.net.parameters(), "lr": 2e-5}, {"params": T.head.parameters(), "lr": 1e-3}], weight_decay=.05)
    sch = torch.optim.lr_scheduler.LambdaLR(opt, lambda i: min(1, (i + 1) / 200) * .5 * (1 + math.cos(math.pi * i / max(1, steps))))
    adj = (freq / freq.sum()).log()  # bù lệch số ảnh giữa các món
    for ep in range(t_epochs):
        T.train(); perm = idx[torch.randperm(len(idx), device=dev)]
        for b in perm[: len(perm) // bs * bs].split(bs):
            with torch.autocast(dev, torch.bfloat16): _, lo = T(aug(X["train"][b], False)); loss = F.cross_entropy(lo.float() + adj, remap[Y["train"][b]], label_smoothing=.1)
            opt.zero_grad(set_to_none=True); loss.backward(); nn.utils.clip_grad_norm_(T.parameters(), 1.); opt.step(); sch.step()
        print(f"[{tag}] thầy {ep + 1}/{t_epochs} loss {loss.item():.3f} {time.time() - t0:.0f}s", flush=True)
    T.eval().requires_grad_(False)

    S = Student().to(dev); W = nn.Parameter(torch.randn(len(seen), DIM, device=dev)); P = nn.Linear(DIM, T.net.num_features, bias=False).to(dev); ema = copy.deepcopy(S).eval()
    bs = 256; steps = s_epochs * (len(idx) // bs); i = 0
    opt = torch.optim.AdamW([{"params": [*S.parameters(), *P.parameters()], "weight_decay": .05}, {"params": [W], "weight_decay": 0}], lr=2e-3)
    sch = torch.optim.lr_scheduler.LambdaLR(opt, lambda i: min(1, (i + 1) / 300) * .5 * (1 + math.cos(math.pi * i / max(1, steps))))
    for ep in range(s_epochs):
        S.train(); perm = idx[torch.randperm(len(idx), device=dev)]
        for b in perm[: len(perm) // bs * bs].split(bs):
            v = aug(X["train"][b]); y = remap[Y["train"][b]]
            with torch.autocast(dev, torch.bfloat16):
                with torch.no_grad(): te, tl = T(v)
                e = S(v)
            e = e.float(); lo = 16 * e @ F.normalize(W, dim=1).T
            # Đáp án đúng + phân bố của thầy + vector của thầy (giữ khả năng nhận món chưa học)
            loss = F.cross_entropy(lo + adj, y, label_smoothing=.1) + 2 * 4 * F.kl_div(F.log_softmax(lo / 2, 1), F.log_softmax(tl.float() / 2, 1), log_target=True, reduction="batchmean") + 2 * (1 - F.cosine_similarity(P(e), te.float())).mean()
            opt.zero_grad(set_to_none=True); loss.backward(); nn.utils.clip_grad_norm_(S.parameters(), 5.); opt.step(); sch.step(); i += 1
            with torch.no_grad():
                k = min(.999, i / (i + 20))
                for p, q in zip(ema.state_dict().values(), S.state_dict().values()): p.lerp_(q, 1 - k) if p.dtype.is_floating_point else p.copy_(q)
        if ep % 5 == 4 or ep == s_epochs - 1:
            m = remap[Y["validation"]] >= 0; sc = embed(ema, X["validation"][m]) @ F.normalize(W, dim=1).detach().T
            print(f"[{tag}] trò {ep + 1}/{s_epochs} loss {loss.item():.3f} val top1/3/5 {topk(sc, remap[Y['validation'][m]])} {time.time() - t0:.0f}s", flush=True)

    os.makedirs(f"/v/{tag}", exist_ok=True); torch.save(ema.state_dict(), f"/v/{tag}/student.pt"); torch.save(T.state_dict(), f"/v/{tag}/teacher.pt")
    vol.commit()
    R = {"tag": tag, "arch": arch, "held": HELD if held else [], "n_train": len(idx), "n_test": len(Y["test"]), "params_M": round(sum(p.numel() for p in S.parameters()) / 1e6, 2)}
    te, m = Y["test"], remap[Y["test"]] >= 0
    tt, tr = embed(lambda x: T(x)[0], X["test"]), embed(lambda x: T(x)[0], X["train"])
    dup = (F.normalize(tt, dim=1) @ F.normalize(tr, dim=1).T).max(1).values; et, er = embed(ema, X["test"]), embed(ema, X["train"])
    R["teacher"] = topk(T.head(tt[m]), remap[te[m]]); R["student_head"] = topk((et @ F.normalize(W, dim=1).detach().T)[m], remap[te[m]])
    small = lambda x: torch.cat([F.normalize(F.interpolate(b.float(), (16, 16), mode="area").flatten(1) - 128, dim=1) for b in x.split(512)])
    near = (small(X["test"]) @ small(X["train"]).T).max(1).values > .985; R["test_near_duplicates"] = int(near.sum()); R["student_head_no_dup"] = topk((et @ F.normalize(W, dim=1).detach().T)[m & ~near], remap[te[m & ~near]])
    C = cents(er, Y["train"], len(names)); U = kmeans(er[Y["train"] == names.index(UNK)], K_UNK); R["student_vectors"] = topk((et @ C.T)[m], te[m])
    if held:
        for shots in (3, 8, 20):
            acc = []
            for sd in range(20):
                g = torch.Generator(device=dev).manual_seed(sd); C2 = C.clone()
                for k in out: j = (Y["train"] == k).nonzero()[:, 0]; C2[k] = F.normalize(er[j[torch.randperm(len(j), generator=g, device=dev)[:shots]]].mean(0), dim=0)
                acc.append(topk((et @ C2.T)[~m], te[~m]) + topk((et @ C2.T)[m], te[m]))
            R[f"new_dish_{shots}_photos"] = {"món mới": np.mean(acc, 0)[:3].round(1).tolist(), "món cũ": np.mean(acc, 0)[3:].round(1).tolist()}
    else:
        pr = (et @ C.T).argmax(1); R["per_dish"] = {n: round(100 * (pr[te == k] == k).float().mean().item()) for k, n in enumerate(names)}
        R.update(export(ema, X, Y, C, U, names, flat, topk, tag))
    R["seconds"] = round(time.time() - t0); json.dump(R, open(f"/v/{tag}/report.json", "w"), ensure_ascii=False, indent=1); vol.commit()
    return R


def kmeans(e, k):
    """Ảnh lạ rất khác nhau nên cần nhiều vector mẫu thay vì một"""
    import torch, torch.nn.functional as F
    g = torch.Generator(device=e.device).manual_seed(0); c = e[torch.randperm(len(e), generator=g, device=e.device)[:k]]
    for _ in range(40): a = (e @ c.T).argmax(1); c = torch.stack([F.normalize(e[a == i].mean(0), dim=0) if (a == i).any() else c[i] for i in range(k)])
    return c


def export(net, X, Y, C, U, names, flat, topk, tag):
    """Xuất ONNX thường và bản nén int8, rồi đo lại chính file sẽ đưa vào trình duyệt"""
    import json, os
    import numpy as np, onnxruntime as ort, torch
    from onnxruntime.quantization import CalibrationDataReader, CalibrationMethod, QuantFormat, QuantType, quant_pre_process, quantize_static
    d = f"/v/{tag}"; os.makedirs(d, exist_ok=True)
    torch.onnx.export(net.cpu().float().eval(), torch.rand(1, 3, 224, 224), f"{d}/food.onnx", input_names=["image"], output_names=["vec"], dynamic_axes={"image": {0: "n"}, "vec": {0: "n"}}, opset_version=17, dynamo=False)
    quant_pre_process(f"{d}/food.onnx", "/tmp/pre.onnx")
    pick = torch.randperm(len(X["train"]))[:384]; cal = [flat(X["train"][i:i + 1]).cpu().numpy() for i in pick.tolist()]
    class Reader(CalibrationDataReader):
        def __init__(s): s.it = iter(cal)
        def get_next(s): v = next(s.it, None); return None if v is None else {"image": v}
    quantize_static("/tmp/pre.onnx", f"{d}/food.int8.onnx", Reader(), quant_format=QuantFormat.QDQ, per_channel=True, activation_type=QuantType.QUInt8, weight_type=QuantType.QInt8, calibrate_method=CalibrationMethod.MinMax)
    r = {}
    for f in ("food.onnx", "food.int8.onnx"):
        s = ort.InferenceSession(f"{d}/{f}", providers=["CPUExecutionProvider"]); run = lambda x: torch.from_numpy(np.concatenate([s.run(None, {"image": flat(b).cpu().numpy()})[0] for b in x.split(64)]))
        e = run(X["test"]); e = e / e.norm(dim=1, keepdim=True); r[f] = {"MB": round(os.path.getsize(f"{d}/{f}") / 1e6, 2), "top1/3/5": topk(e @ C.cpu().T, Y["test"].cpu())}
    json.dump({"names": names[:-1] + [UNK] * len(U), "vec": torch.cat([C[:-1], U]).cpu().numpy().round(4).tolist()}, open(f"{d}/vectors.json", "w"), ensure_ascii=False)
    return {"files": r}


@app.local_entrypoint()
def main(quick: bool = False):
    import json
    print("ảnh:", prepare.remote())
    if quick:
        print(json.dumps(train.remote("quick2", False, 1, 1), ensure_ascii=False)); return
    jobs = [("v2s", False), ("v2m", False, 6, 40, "mobilenetv4_conv_medium.e500_r224_in1k")]
    for r in train.starmap(jobs):
        print(json.dumps(r, ensure_ascii=False, indent=1), flush=True)
