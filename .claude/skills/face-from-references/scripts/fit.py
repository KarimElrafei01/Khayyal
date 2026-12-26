import cv2,torch,time,sys; from core import *; from scipy.spatial import cKDTree
torch.set_default_dtype(torch.float64); torch.set_num_threads(6); t0=time.time()
V,VT,F,FT,names,B=build(); C=np.load('corr.npz'); T=C['T']; used=np.unique(T); re=-np.ones(len(V),int); re[used]=range(len(used)); T=re[T]; V=V[used]; B=B[:,used]; Ltri=re[C['tri']]; Lb=C['bary']; Li=C['idx']; Nv=len(V)
ok=np.abs(B).max((1,2))>1e-6; B=B[ok]; names=[n for n,o in zip(names,ok) if o]
B=np.array(B); nb=len(B)
E=np.unique(np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0)
deg=np.bincount(E.ravel(),minlength=Nv); I=torch.tensor(np.concatenate([E,E[:,::-1]]).T.copy()); val=torch.tensor(1/deg[np.concatenate([E,E[:,::-1]])[:,0]]); Lap=torch.sparse_coo_tensor(I,val,(Nv,Nv)).coalesce()
def tt(a):return torch.tensor(np.asarray(a),dtype=torch.float64)
# --- landmark frames
L=[];vid=[];Y0=[];P0=[];fid=[]
for v,step in (('v1',9),('v2',9)):
    z=np.load(f'land_{v}.npz')
    for i in range(0,len(z['ids']),step):
        e=z['E'][i]
        if abs(e[0])>47 or abs(e[1])>36 or abs(e[2])>7: continue
        k=int(z['ids'][i])
        if v=='v2' and 66<k<142: continue
        L.append(z['P'][i][Li][:,:2]);vid.append(0 if v=='v1' else 1);Y0.append(np.radians(e[0]));P0.append(np.radians(e[1]));fid.append(k)
n=len(L);print('landmark frames',n)
# contours of video 1
def contour(k):
    im=cv2.imread(f'v1/{k:04d}.png').astype(int);d=np.abs(im-np.array([30,32,32])).max(2);m=(d>14).astype(np.uint8);m[:,328:]=0
    m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3)));c,l,s,_=cv2.connectedComponentsWithStats(m);
    j=1+np.argmax(s[1:,4]);m=(l==j).astype(np.uint8);m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5)));cs,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE);q=max(cs,key=len)[:,0].astype(float);t=np.roll(q,-3,0)-np.roll(q,3,0);nn=np.stack([t[:,1],-t[:,0]],1);nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-9);g=(q[:,0]<325)&(q[:,0]>2);return m,q[g],nn[g]
w=torch.zeros(nb,requires_grad=True);D=torch.zeros((Nv,3),requires_grad=True)
yaw=tt(Y0).requires_grad_();pit=tt(P0).requires_grad_()
cen=tt([[0,8.3,.3],[0,8.3,.3]]).requires_grad_();ld=tt([np.log(14.),np.log(14.)]).requires_grad_();ls=tt([np.log(62.),np.log(62.)]).requires_grad_();pc=tt([[190.,240.],[184.,190.]]).requires_grad_()
Bt=tt(B);Vt=tt(V);vidt=torch.tensor(vid);Lt=tt(np.array(L))
OV=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];OW=tt([.15 if i in OV else 1. for i in Li])
def shape():return Vt+torch.tensordot(w,Bt,1)+D
def cam(Q,y,p,v):  # Q frames*k*3
    q=Q-cen[v][:,None];cy,sy,cp,sp=[a[:,None] for a in(torch.cos(y),torch.sin(y),torch.cos(p),torch.sin(p))]
    x=cy*q[...,0]+sy*q[...,2];z=-sy*q[...,0]+cy*q[...,2];yy=cp*q[...,1]-sp*z;zz=sp*q[...,1]+cp*z;d=torch.exp(ld[v])[:,None];s=torch.exp(ls[v])[:,None]*d/(d-zz);return torch.stack([pc[v][:,None,0]+s*x,pc[v][:,None,1]-s*yy],-1)
def rob(r,s):return (s*s*(torch.sqrt(1+(r/s)**2)-1))
Lbt=tt(Lb);Ltr=torch.tensor(Ltri)
def lm():X=shape();Q=(X[Ltr]*Lbt[...,None]).sum(1);p=cam(Q[None].expand(n,-1,-1),yaw,pit,vidt);return p-Lt
def reg(a,b):d=D;return a*(w**2).sum()+b*((d-torch.sparse.mm(Lap,d))**2).sum()+.02*b*(d**2).sum()+3*((ld-np.log(14.))**2).sum()+1e-3*((pc-tt([[190.,240.],[184.,190.]]))**2).sum()
def opt(ps,loss,it,lr):
    o=torch.optim.Adam([{'params':[p],'lr':l*lr} for p,l in ps])
    for i in range(it):
        o.zero_grad();l=loss();l.backward();o.step()
        if i==int(it*.7):
            for g in o.param_groups:g['lr']*=.2
    return float(l)
cams=[(yaw,.02),(pit,.02),(cen,.03),(ld,.02),(ls,.02),(pc,1.)]
opt(cams,lambda:rob(lm(),3.).sum(-1).mean()+reg(0,0),300,1.);print('rigid px',float(lm().norm(dim=-1).median()))
opt(cams+[(w,.02)],lambda:rob(lm(),2.).sum(-1).mean()+reg(.004,0),500,.5);print('shape px',float(lm().norm(dim=-1).median()),round(time.time()-t0),'s')
print('dist',np.exp(ld.detach().numpy()),'scale',np.exp(ls.detach().numpy()),'c',cen.detach().numpy().round(2),'pc',pc.detach().numpy().round(1))
# --- frames without a face: find the angle from the outline
YN=6.95
def boundary(X,y,p,W=392,H=530):
    c=cen[0].detach().numpy();d=float(torch.exp(ld[0]));s=float(torch.exp(ls[0]));P=proj(X,y,p,c,d,s*d,*pc[0].detach().numpy());Z,I,b=raster(P,T,W,H);m=(I>=0).astype(np.uint8);e=m&(cv2.erode(m,np.ones((3,3)),borderValue=1)==0);yy,xx=np.nonzero(e);t=I[yy,xx];bc=b[yy,xx];X3=(X[T[t]]*bc[...,None]).sum(1);return m,xx,yy,t,bc,X3
def cost(X,k,y,p,cc):
    m,xx,yy,t,bc,X3=boundary(X,y,p);g=(X3[:,1]>YN)&(xx<322);_,q,_=cc[k];a,_=cKDTree(q).query(np.stack([xx[g],yy[g]],1).astype(float));return np.minimum(a,12).mean()
lk={fid[i]:i for i in range(n) if vid[i]==0};a0=max(k for k in lk if k<=100);a1=min(k for k in lk if k>=395)
ks=[k for k in range(a0+8,a1,14)];cc={k:contour(k) for k in ks+list(lk)}
X=shape().detach().numpy();ya=float(yaw[lk[a0]]);yb=float(yaw[lk[a1]])-2*np.pi;pp=float(pit[lk[a0]]);p1=float(pit[lk[a1]])
def cost2(k,y,p):
    m,xx,yy,t,bc,X3=boundary(X,y,p);g=(X3[:,1]>YN)&(xx<322);_,q,_=cc[k];P=np.stack([xx,yy],1).astype(float);a,_=cKDTree(q).query(P[g]);b,i=cKDTree(P).query(q);b=b[g[i]];return np.minimum(a,25).mean()+np.minimum(b,25).mean()
G=np.radians(np.arange(np.degrees(yb)-2,np.degrees(ya)+2,3.))[::-1];Cm=np.array([[cost2(k,y,pp+(p1-pp)*j/len(ks)) for y in G] for j,k in enumerate(ks)])
S=np.full(Cm.shape,1e9);bk=np.zeros(Cm.shape,int);S[0]=Cm[0]+.3*np.abs(np.degrees(G-ya))/3
for j in range(1,len(ks)):
    for g in range(len(G)):
        lo=max(0,g-14);pr=S[j-1,lo:g+1]+.01*(g-np.arange(lo,g+1)-4)**2;h=np.argmin(pr);S[j,g]=pr[h]+Cm[j,g];bk[j,g]=lo+h
S[-1]+=.3*np.abs(np.degrees(G-yb))/3;path=[int(np.argmin(S[-1]))]
for j in range(len(ks)-1,0,-1):path.append(bk[j,path[-1]])
path=path[::-1];Yb=[G[g] for g in path];Pb=[pp+(p1-pp)*j/len(ks) for j in range(len(ks))];print([(k,int(round(np.degrees(y))),round(float(Cm[j,path[j]]),1)) for j,(k,y) in enumerate(zip(ks,Yb))],'end',round(np.degrees(yb)),round(time.time()-t0),'s')
yaw2=tt(Yb).requires_grad_();pit2=tt(Pb).requires_grad_()
sil=[(k,0,lk[k]) for k in lk]+[(k,1,j) for j,k in enumerate(ks)]
def corr():
    X=shape().detach().numpy();fr=[];tr=[];bb=[];q0=[];nn=[]
    for k,g,j in sil:
        y,p=(yaw[j],pit[j]) if g==0 else (yaw2[j],pit2[j]);m,xx,yy,t,bc,X3=boundary(X,float(y),float(p));_,q,nr=cc[k];gd=(X3[:,1]>YN)&(xx<322);P=np.stack([xx,yy],1).astype(float)
        a,i=cKDTree(q).query(P);s=gd&(a<LIM)
        f=len(yaw)*g+j;fr+=[f]*s.sum();tr.append(t[s]);bb.append(bc[s]);q0.append(q[i[s]]);nn.append(nr[i[s]])
        a,i=cKDTree(P).query(q);s=gd[i]&(a<LIM);fr+=[f]*s.sum();tr.append(t[i[s]]);bb.append(bc[i[s]]);q0.append(q[s]);nn.append(nr[s])
    return torch.tensor(fr),torch.tensor(T[np.concatenate(tr)]),tt(np.concatenate(bb)),tt(np.concatenate(q0)),tt(np.concatenate(nn))
def sl(c):
    fr,tr,bb,q0,nn=c;X=shape();Q=(X[tr]*bb[...,None]).sum(1)[:,None];y=torch.cat([yaw,yaw2])[fr];p=torch.cat([pit,pit2])[fr];r=cam(Q,y,p,torch.zeros(len(fr),dtype=torch.long))[:,0]-q0;return (r*nn).sum(-1)
for it,(LIM,lr,a,b,steps) in enumerate([(16,.4,.01,1,120),(12,.4,.006,400,120),(9,.3,.005,200,120),(7,.2,.005,100,120),(5,.15,.004,60,120),(5,.1,.004,40,140)]):
    c=corr();ps=cams+[(yaw2,.02),(pit2,.02),(w,.02)]+([(D,.004)] if it>0 else [])
    opt(ps,lambda:1.2*(OW*rob(lm(),1.5).sum(-1)).mean()+2.*rob(sl(c),1.5).mean()+reg(a,b),steps,lr)
    print(it,'landmarks px',round(float(lm().norm(dim=-1).median()),2),'outline px',round(float(sl(c).abs().mean()),2),'pts',len(c[0]),round(time.time()-t0),'s')
X=shape().detach().numpy();np.savez('fit.npz',X=X,T=T,used=used,w=w.detach(),yaw=yaw.detach(),pit=pit.detach(),fid=fid,vid=vid,yaw2=yaw2.detach(),pit2=pit2.detach(),ks=ks,cen=cen.detach(),ld=ld.detach(),ls=ls.detach(),pc=pc.detach())
print('dist',np.exp(ld.detach().numpy()),'pc',pc.detach().numpy().round(1));j=np.argsort(-np.abs(w.detach().numpy()))[:14];print([(names[i],round(float(w[i]),2)) for i in j]);print('free move max',float(D.norm(dim=1).max()))
# --- pictures: outline and grey model beside the frame
def grey(k,v,y,p,W,H):
    c=cen[v].detach().numpy();d=float(torch.exp(ld[v]));s=float(torch.exp(ls[v]));P=proj(X,y,p,c,d,s*d,*pc[v].detach().numpy());Z,I,b=raster(P,T,W,H);N=vnormal(X,T);m=I>=0;nn=(N[T[I[m]]]*b[m][...,None]).sum(1)@rot(y,p).T;o=np.full((H,W,3),30.);o[m]=(40+200*np.clip(nn@np.array([-.35,.45,.82]),0,1))[:,None];return o.astype(np.uint8),m
rows=[]
pick=[(k,0,float(yaw[lk[k]]),float(pit[lk[k]])) for k in list(lk)[::max(1,len(lk)//7)][:8]]+[(k,0,float(yaw2[j]),float(pit2[j])) for j,k in enumerate(ks)][::max(1,len(ks)//7)][:8]
for k,v,y,p in pick:
    im=cv2.imread(f'v1/{k:04d}.png');o,m=grey(k,v,y,p,392,530);mx=im.copy();cs,_=cv2.findContours(m.astype(np.uint8),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE);cv2.drawContours(mx,cs,-1,(0,255,0),1);rows.append(np.vstack([mx[90:470,:330],o[90:470,:330]]))
S='out/';cv2.imwrite(S+'fit.jpg',np.vstack([np.hstack(rows[:8]),np.hstack(rows[8:16])]))
