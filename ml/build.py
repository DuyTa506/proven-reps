"""Gói ảnh đã duyệt thành mảng 288 px, chia theo trang nguồn: khoảng 70% dạy, 10% chọn ngưỡng, 20% chấm. → crawl/new-<phần>.npz"""
import json,random,urllib.parse
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image,ImageOps
H=Path(__file__).parent/'crawl'; R=H/'raw'
# Loại ảnh lạ giữ hẳn cho phần chấm: model không được thấy kiểu này khi học
UNSEEN={'tacos','dimsum','quyển sách trên bàn','tạ tay phòng gym','cây cảnh trong nhà'}
def split(d,K):
    """Chia theo trang nguồn: trang nhiều ảnh nhất vào phần dạy, trang nhỏ rải vào phần chấm"""
    g=defaultdict(list)
    for x in K: g[urllib.parse.urlparse(x['page']).netloc].append(x)
    S=list(g.values()); random.Random(d).shuffle(S); S.sort(key=len); n=len(K); out={'test':[],'validation':[],'train':[]}
    for s in S:
        t='test' if len(out['test'])+len(s)<=max(10,.2*n) else 'validation' if len(out['validation'])+len(s)<=max(5,.1*n) else 'train'; out[t]+=s
    return out
def px(p): return np.asarray(ImageOps.fit(ImageOps.exif_transpose(Image.open(p)).convert('RGB'),(288,288),Image.BICUBIC),dtype=np.uint8)
if __name__=='__main__':
    J={'train':[],'validation':[],'test':[]}
    for d in json.loads((H/'loai.json').read_text()):
        s=split(d,json.loads((R/d/'keep.json').read_text())); print(d,*[len(s[k]) for k in J],end=' | ')
        a={urllib.parse.urlparse(x['page']).netloc for x in s['train']}; assert not a&{urllib.parse.urlparse(x['page']).netloc for x in s['test']+s['validation']}
        for k in J: J[k]+=[(d,R/d/x['f']) for x in s[k]]
    food=set(json.loads((H/'loai.json').read_text())); r=random.Random(0)
    for x in json.loads((R/'khong_biet/screen.json').read_text()):
        k='test' if x['q'] in UNSEEN else 'validation' if r.random()<.12 else 'train'; J[k].append(('khong_biet',R/'khong_biet'/x['f']))
    print()
    with ProcessPoolExecutor(4) as ex:
        for k,a in J.items():
            np.savez(H/f'new-{k}.npz',x=np.stack(list(ex.map(px,[p for _,p in a],chunksize=32))),y=np.array([d for d,_ in a])); print(k,len(a))
