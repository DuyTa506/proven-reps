"""Chấm một model đã nén trên bộ món yếu thêm vào: so.py <tag> (đọc out/<tag>-packed)"""
import json,sys
import numpy as np,onnxruntime as ort
from PIL import Image
d=f'out/{sys.argv[1]}-packed/'; z=np.load('crawl/them-test.npz'); B=json.load(open(d+'vectors.json')); bank=np.array(B['vec'],np.float32); nm=np.array(B['names'])
o=ort.SessionOptions(); o.intra_op_num_threads=4; s=ort.InferenceSession(d+'food.onnx',o); i=s.get_inputs()[0]; S=int(sys.argv[2]) if len(sys.argv)>2 else 224
x=np.stack([np.asarray(Image.fromarray(a).resize((S,S),Image.BILINEAR),np.float32).transpose(2,0,1)/255 for a in z['x']])
e=np.concatenate([s.run(None,{i.name:x[k:k+1]})[0] for k in range(len(x))]); e/=np.linalg.norm(e,axis=1,keepdims=True)
u=np.array(sorted(set(nm)-{'khong_biet'})); q=np.stack([(e@bank[nm==n].T).max(1) for n in u],1); r=u[np.argsort(-q,1)[:,:5]]; y=z['y'].astype(str)
print(sys.argv[1],len(y),'top1/3/5',[round(100*float((r[:,:k]==y[:,None]).any(1).mean()),1) for k in (1,3,5)],{n:round(100*float((r[y==n,0]==n).mean())) for n in np.unique(y)})
