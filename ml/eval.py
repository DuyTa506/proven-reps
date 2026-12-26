"""Chấm đúng file đã nén sẽ đưa vào app. Ngưỡng chọn trên validation, kết quả báo trên test. ./m.sh run eval.py --tag v2s"""
import json
from pathlib import Path
import modal
from train import image, vol, load, UNK
app = modal.App("vnfood-embed")
HERE = Path(__file__).parent
image = image.add_local_python_source("train")

@app.function(image=image, volumes={"/v": vol}, cpu=16, memory=24576, timeout=900)
def vectors(model: bytes, extra: list):
    """Vector của ảnh validation, test và vài ảnh thật gửi kèm"""
    import io, numpy as np, onnxruntime as ort, torch, torch.nn.functional as F
    from PIL import Image, ImageOps
    from concurrent.futures import ThreadPoolExecutor
    o = ort.SessionOptions(); o.intra_op_num_threads = 1; s = ort.InferenceSession(model, o, providers=["CPUExecutionProvider"])
    flat = lambda x: F.interpolate(torch.from_numpy(x).permute(0, 3, 1, 2).float() / 255, (224, 224), mode="bilinear", antialias=True, align_corners=False).numpy()
    def run(x):
        with ThreadPoolExecutor(16) as ex: e = np.concatenate(list(ex.map(lambda i: s.run(None, {"image": flat(x[i:i + 32])})[0], range(0, len(x), 32))))
        return e / np.linalg.norm(e, axis=1, keepdims=True)
    D, names = load(); r = {"names": np.array(names)}
    for k in ("validation", "test"): r[k + "_e"], r[k + "_y"], r[k + "_old"] = run(D[k][0]).astype("float32"), D[k][1], np.arange(len(D[k][1])) < D[k][2]
    if extra: r["extra_e"] = run(np.stack([np.asarray(ImageOps.fit(Image.open(io.BytesIO(b)).convert("RGB"), (288, 288), Image.BICUBIC)) for b in extra]))
    b = io.BytesIO(); np.savez(b, **r); return b.getvalue()

@app.local_entrypoint()
def main(tag: str, extra: str = ""):
    d = HERE / "out" / f"{tag}-packed"; f = [Path(p) for p in extra.split(",") if p]
    (d / "vec.npz").write_bytes(vectors.remote((d / "food.onnx").read_bytes(), [p.read_bytes() for p in f])); (d / "extra.json").write_text(json.dumps([str(p) for p in f]))
    print("xong", tag)
