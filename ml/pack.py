"""Nén model cho trình duyệt: chỉ trọng số thành int8 (từng kênh), phép tính vẫn là số thực. Dùng: pack.py <thư mục nguồn> <thư mục đích>"""
import json, sys
from pathlib import Path
import numpy as np, onnx, onnxruntime as ort
from onnx import helper, numpy_helper as nh
src, dst = Path(sys.argv[1]), Path(sys.argv[2]); dst.mkdir(parents=True, exist_ok=True)
m = onnx.load(src / "food.onnx"); g = m.graph
use = {n.input[1]: n for n in g.node if n.op_type in ("Conv", "Gemm", "MatMul") and len(n.input) > 1}
for t in list(g.initializer):
    a = nh.to_array(t)
    if t.name not in use or a.dtype != np.float32 or a.size < 512: continue
    n = use[t.name]; ax = 0 if n.op_type == "Conv" or any(x.name == "transB" and x.i for x in n.attribute) else 1
    sh = [1] * a.ndim; sh[ax] = -1
    s = np.maximum(np.abs(a).max(axis=tuple(i for i in range(a.ndim) if i != ax)), 1e-8) / 127
    q = np.clip(np.round(a / s.reshape(sh)), -127, 127).astype(np.int8)
    g.initializer.remove(t); g.initializer.extend([nh.from_array(q, t.name + "_q"), nh.from_array(s.astype(np.float32), t.name + "_s"), nh.from_array(np.zeros(len(s), np.int8), t.name + "_z")])
    g.node.insert(0, helper.make_node("DequantizeLinear", [t.name + "_q", t.name + "_s", t.name + "_z"], [t.name], axis=ax))
onnx.checker.check_model(m); onnx.save(m, dst / "food.onnx")
x = np.random.default_rng(0).random((16, 3, 224, 224), np.float32)
a, b = (ort.InferenceSession(str(p / "food.onnx"), providers=["CPUExecutionProvider"]).run(None, {"image": x})[0] for p in (src, dst))
v = json.loads((src / "vectors.json").read_text()); json.dump({"names": v["names"], "vec": [[round(z, 3) for z in r] for r in v["vec"]]}, open(dst / "vectors.json", "w"), separators=(",", ":"))
print("cos nhỏ nhất", (a * b).sum(1).min().round(5), {p.name: round(p.stat().st_size / 1e6, 2) for p in dst.iterdir()})
