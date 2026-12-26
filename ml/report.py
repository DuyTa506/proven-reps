"""Đọc vector từ eval.py, áp đúng luật của app (guess.ts) rồi in kết quả: report.py <tag>"""
import json,re,sys
from pathlib import Path
import numpy as np
H=Path(__file__).parent; A=H.parent/'co-xuong'; d=H/'out'/f'{sys.argv[1]}-packed'; Z=np.load(d/'vec.npz'); B=json.loads((d/'vectors.json').read_text())
names=[str(n) for n in Z['names']]; U=len(names)-1; bank=np.array(B['vec']); who=np.array([names.index(n) for n in B['names']])
src=(A/'src/lib/data/guess.ts').read_text().split('LABELS')[1].split('};')[0]; lab={a or b:c for a,b,c in re.findall(r"(?:'([^']+)'|(\w+)): '(\w+)'",src)}
food={f['id']:np.array(f['n']) for f in json.loads((A/'src/lib/data/foods.json').read_text())}
cook=[(m[0],re.findall(r": '(\w+)'",m[1])) for m in re.findall(r"food\('(\w+)', '[^']+', \{(.*?)\}\)",(A/'src/lib/data/cook.ts').read_text())]; g={x:i for i,(_,w) in enumerate(cook) for x in w}
miss=[n for n in names[:-1] if lab.get(n) not in food]; assert not miss,miss
G=np.array([g.get(lab.get(n),100+i) for i,n in enumerate(names)]); K=np.array([food[lab[n]][0] for n in names[:-1]])
def sims(e): s=e@bank.T; return np.stack([s[:,who==k].max(1) for k in range(len(names))],1)
def app(s,scale,floor,sure):
    """Trả (loại, nhãn đoán, chắc theo nguyên liệu, kcal)"""
    best=s.max(1); p=np.exp((s-best[:,None])*scale); p/=p.sum(1,keepdims=True); q=p[:,:U]; r=np.argsort(-q,1); out=[]
    for i in range(len(s)):
        if best[i]<floor or p[i,U]>q[i,r[i,0]]: out.append(('none',U,-1,0)); continue
        gs={}
        for k in range(U):
            if G[k]<100: gs[G[k]]=gs.get(G[k],0)+q[i,k]
        f=max(gs,key=gs.get)
        if gs[f]>=sure: k=next(k for k in r[i] if G[k]==f); out.append(('sure',k,f,K[k])); continue
        t=r[i,:5]; w=q[i,t]/q[i,t].sum(); out.append(('sure' if q[i,t[0]]>=sure else 'maybe',t[0],G[t[0]],K[t[0]] if q[i,t[0]]>=sure else (w*K[t]).sum()))
    return out
S={k:sims(Z[k+'_e']) for k in ('validation','test')}; Y={k:Z[k+'_y'] for k in S}; O={k:Z[k+'_old'] for k in S}
def nll(a): z=S['validation']*a; z=z-z.max(1,keepdims=True); p=np.exp(z)/np.exp(z).sum(1,keepdims=True); return -np.log(p[np.arange(len(z)),Y['validation']]+1e-12).mean()
scale=min((6,8,10,12,14,16,18,20,24,28),key=nll); R={'scale':scale}
y=Y['test']; s=S['test']; r=np.argsort(-s,1); top=lambda m,n:round(100*float((r[m][:,:n]==y[m,None]).any(1).mean()),1); food_m=y!=U; old=O['test']&food_m; new=~O['test']&food_m
for n,m in (('món cũ (72)',old),('món mới (47)',new),('mọi món',food_m)): R[n]={'ảnh':int(m.sum()),'top1/3/5':[top(m,k) for k in (1,3,5)],'đúng nguyên liệu':round(100*float((G[r[m][:,0]]==G[y[m]]).mean()),1)}
for floor in (.5,.6,.65,.7,.75):
    a=app(S['validation'],scale,floor,.7); yv=Y['validation']; no=np.array([x[0]=='none' for x in a]); R[f'validation sàn {floor}']={'món thật bị từ chối %':round(100*float(no[yv!=U].mean()),1),'ảnh lạ bị từ chối %':round(100*float(no[yv==U].mean()),1)}
FL=float(sys.argv[2]) if len(sys.argv)>2 else .65
for sure in (.6,.7,.8):
    a=app(s,scale,FL,sure); kind=np.array([x[0] for x in a]); k=np.array([x[1] for x in a]); kc=np.array([x[3] for x in a]); c=(kind=='sure')&food_m; an=(kind!='none')&food_m; err=np.abs(kc[an]-K[y[an]])
    R[f'test chắc>={sure}, sàn {FL}']={'nói chắc %':round(100*float(c.sum()/food_m.sum()),1),'chắc và đúng món %':round(100*float((k[c]==y[c]).mean()),1),'chắc và đúng nguyên liệu %':round(100*float((G[k[c]]==G[y[c]]).mean()),1),'món thật bị từ chối %':round(100*float((kind[food_m]=='none').mean()),1),'lệch kcal trung bình':round(float(err.mean())),'món hiếm chưa học: từ chối, nói chắc %':[round(100*float((kind[(y==U)&O['test']]==t).mean()),1) for t in ('none','sure')],'đồ vật lạ: từ chối, nói chắc %':[round(100*float((kind[(y==U)&~O['test']]==t).mean()),1) for t in ('none','sure')]}
R['yếu nhất']=sorted(((round(100*float((r[y==k,0]==k).mean())),names[k],int((y==k).sum())) for k in range(U)))[:16]
c={}
for i in np.flatnonzero(food_m&(r[:,0]!=y)): c[(names[y[i]],names[r[i,0]])]=c.get((names[y[i]],names[r[i,0]]),0)+1
R['nhầm nhiều nhất']=[f'{a} → {b}: {n}' for (a,b),n in sorted(c.items(),key=lambda t:-t[1])[:14]]
if 'extra_e' in Z:
    for p,e in zip(json.loads((d/'extra.json').read_text()),Z['extra_e']): q=sims(e[None]); o=np.argsort(-q[0])[:3]; x=app(q,scale,FL,.7)[0]; R['ảnh '+Path(p).name]=[x[0],names[x[1]],[(names[k],round(float(q[0,k]),2)) for k in o]]
print(json.dumps(R,ensure_ascii=False,indent=1))
