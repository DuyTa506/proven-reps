"""Chấm theo dinh dưỡng thay vì tên món: dinhduong.py <tag> [scale] [floor]. Coi khẩu phần chuẩn của món là đúng, chỉ đo sai số do nhận nhầm món."""
import io,sys,contextlib,numpy as np
from pathlib import Path
a=sys.argv[1:]; sys.argv=['report.py',a[0]]
with contextlib.redirect_stdout(io.StringIO()): exec(open(Path(__file__).parent/'report.py').read())
N=np.array([food[lab[n]] for n in names[:-1]]); t=y[food_m]; p=np.argsort(-s[food_m][:,:U],1)[:,0]; same=p==t
D=np.abs(N[p]-N[t]); rel=D[:,0]/N[t][:,0]
def line(n,m): print(f"{n}: {m.sum()} ảnh | đúng món {100*same[m].mean():.1f}% | kcal lệch <=10% {100*(rel[m]<=.1).mean():.1f}%, <=20% {100*(rel[m]<=.2).mean():.1f}%, >50% {100*(rel[m]>.5).mean():.1f}% | lệch TB kcal {D[m,0].mean():.0f}, đạm {D[m,1].mean():.1f} g, carb {D[m,2].mean():.1f} g, béo {D[m,3].mean():.1f} g")
line('tất cả',same|True); line('chỉ ảnh nhận nhầm',~same)
W=[names.index(n) for n in ('thit_xao','bo_xao','uc_ga','mi_goi','suon_xao','thit_kho','ga_kho')]
for k in W: line(names[k],t==k)
for u,v in (('thit_xao','bo_xao'),('bun-rieu','bun-bo-hue'),('banh-hoi','bun-thit-nuong'),('cha-lui','nem-nuong')): print(u,food[lab[u]],'|',v,food[lab[v]])
