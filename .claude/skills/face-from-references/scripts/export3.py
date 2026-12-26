import cv2,json,struct,sys; from core import *; sys.path.insert(0,str(K/'src')); import garments as gm; SC='out/'
r=np.load('refined3.npz');X=r['X'].copy();T=r['T'];TU=r['TU'];UV=r['UV'];used=r['used'];V0,_,_,_,_,_=build();sk=np.load('skin.npz');skin=sk['skin'].astype(np.float32);have=sk['have']>0;tm=sk['tm'];TS=2048
OBJ=[];g='';hv={}
for l in open(MH/'base.obj'):
    s=l.split()
    if s and s[0]=='g':g=s[1]
    elif s and s[0]=='f' and g in('helper-l-eye','helper-r-eye'):hv.setdefault(g,set()).update(int(a.split('/')[0])-1 for a in s[1:])
B0=V0[used];eyes=[]
def simil(a,b):
    ca,cb=a.mean(0),b.mean(0);U,S,Vt=np.linalg.svd((b-cb).T@(a-ca));D=np.diag([1,1,np.sign(np.linalg.det(U@Vt))]);R=U@D@Vt;s=np.trace(np.diag(S)@D)/((a-ca)**2).sum();return lambda p:(p-ca)@R.T*s+cb,s
for g_ in('helper-l-eye','helper-r-eye'):
    e=V0[sorted(hv[g_])];c=(e.min(0)+e.max(0))/2;rad=(np.ptp(e[:,0])+np.ptp(e[:,1]))/4;d=np.linalg.norm(B0-c,axis=1);lid=(d<rad*1.35)&(B0[:,2]>c[2]);f_,s=simil(B0[lid],X[lid]);cn=f_(c[None])[0];R_=rad*s
    near=(np.linalg.norm(X-cn,axis=1)<R_*1.35)&(X[:,2]>cn[2]);fr_=X[near];dd=np.linalg.norm(fr_-cn,axis=1);print(g_,'centre',cn.round(3),'radius',round(R_,3),'scale',round(s,3),'lid distance/radius',np.percentile(dd/R_,[2,20,50]).round(2));eyes.append([cn,R_,g_])
# both eyes the same size and level where the lids allow it
Rm=np.mean([e[1] for e in eyes])
for e in eyes:e[1]=Rm
from scipy.spatial import cKDTree
E=np.unique(np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0);deg=np.maximum(np.bincount(E.ravel(),minlength=len(X)),1)
def smooth(X,w,k):
    for _ in range(k):
        for l in(.5,-.53):
            a=np.zeros_like(X);np.add.at(a,E[:,0],X[E[:,1]]);np.add.at(a,E[:,1],X[E[:,0]]);X=X+(l*w)[:,None]*(a/deg[:,None]-X)
    return X
ear=np.abs(X[:,0])>.72;w=np.where(ear,.0,.55);eyez=np.min([np.linalg.norm(X-e[0],axis=1) for e in eyes],0);w=np.where(eyez<.24,.15,w);X=smooth(X,w,4)
for c,R_,_ in eyes:
    d=X-c;l=np.linalg.norm(d,axis=1);q=(l<R_*1.035)&(l>1e-6)&(d[:,2]>-.02);X[q]=c+d[q]/l[q][:,None]*(R_*1.035)
def loop(X,T,UV,TU):
    e=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]);op=np.concatenate([T[:,2],T[:,0],T[:,1]]);es=np.sort(e,1);u,inv,cnt=np.unique(es,axis=0,return_inverse=True,return_counts=True);inv=inv.reshape(-1);n=len(X);so=np.zeros((len(u),3));np.add.at(so,inv,X[op]);mid=np.where((cnt==2)[:,None],3/8*(X[u[:,0]]+X[u[:,1]])+so/8,.5*(X[u[:,0]]+X[u[:,1]]))
    dg=np.bincount(u.ravel(),minlength=n);nb=np.zeros((n,3));np.add.at(nb,u[:,0],X[u[:,1]]);np.add.at(nb,u[:,1],X[u[:,0]]);be=np.where(dg==3,3/16,3/(8*np.maximum(dg,1)));Y=X*(1-dg*be)[:,None]+nb*be[:,None];bu=u[cnt==1];bv=np.unique(bu);bs=np.zeros((n,3));np.add.at(bs,bu[:,0],X[bu[:,1]]);np.add.at(bs,bu[:,1],X[bu[:,0]]);bd=np.bincount(bu.ravel(),minlength=n);k=bd==2;Y[bv]=X[bv];Y[k]=.75*X[k]+.125*bs[k]
    m=len(T);a,b,c=T.T;ab,bc,ca=n+inv[:m],n+inv[m:2*m],n+inv[2*m:];nT=np.concatenate([np.stack(q,1) for q in((a,ab,ca),(ab,b,bc),(ca,bc,c),(ab,bc,ca))])
    e=np.sort(np.concatenate([TU[:,[0,1]],TU[:,[1,2]],TU[:,[2,0]]]),1);uu,iv=np.unique(e,axis=0,return_inverse=True);iv=iv.reshape(-1);k=len(UV);nU=np.concatenate([UV,(UV[uu[:,0]]+UV[uu[:,1]])/2]);a,b,c=TU.T;ab,bc,ca=k+iv[:m],k+iv[m:2*m],k+iv[2*m:];return np.concatenate([Y,mid]),nT,nU,np.concatenate([np.stack(q,1) for q in((a,ab,ca),(ab,b,bc),(ca,bc,c),(ab,bc,ca))])
# --- skin picture: fill gaps, even out the crown, no blue in the beard
Zt,It,Bt_=raster(np.column_stack([UV[TU].reshape(-1,3,2).reshape(-1,2)*[TS,-TS]+[0,TS],np.ones(len(TU)*3)]),np.arange(len(TU)*3).reshape(-1,3),TS,TS);P3=np.zeros((TS,TS,3));P3[tm]=(X[T[It[tm]]]*Bt_[tm][...,None]).sum(1)
s8=np.clip(skin,0,255).astype(np.uint8);hole=tm&~cv2.erode(have.astype(np.uint8),np.ones((5,5))).astype(bool);out=~tm;big=cv2.inpaint(cv2.resize(s8,(1024,1024),interpolation=cv2.INTER_AREA),cv2.resize((hole|out).astype(np.uint8),(1024,1024),interpolation=cv2.INTER_NEAREST),4,cv2.INPAINT_TELEA) if 0 else None
def fill(im,ok):   # pull-push: smooth fill of everything without data
    im=im.astype(np.float32)*ok[...,None];w=ok.astype(np.float32);py=[(im,w)]
    while py[-1][0].shape[0]>2:a,b=py[-1];py.append((cv2.resize(a,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA),cv2.resize(b,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA)))
    o=py[-1][0]/np.maximum(py[-1][1],1e-6)[...,None]
    for a,b in py[-2::-1]:o=cv2.resize(o,(a.shape[1],a.shape[0]),interpolation=cv2.INTER_LINEAR);o=np.where(b[...,None]>1e-3,a/np.maximum(b,1e-6)[...,None]*np.minimum(b,1)[...,None]+o*(1-np.minimum(b,1)[...,None]),o)
    return o
ok=tm&~hole;S=fill(skin,ok);lum=S.mean(2)
beard=np.clip((95-cv2.GaussianBlur(lum,(0,0),3))/45,0,1)*(P3[...,1]<8.42)*(P3[...,1]>6.9)*tm;bs=cv2.GaussianBlur(beard.astype(np.float32),(0,0),3)[...,None]
gy=lum[...,None]*np.array([.86,.94,1.2]);S=S*(1-bs*.8)+np.maximum(gy,[13,15,20])*bs*.8
top=P3[...,1]-8.95;scalp=np.clip(top/.25,0,1)*tm;ref=np.array([np.median(S[(top>.05)&(top<.2)&(P3[...,2]>.9)][:,c]) for c in range(3)]);lowf=np.dstack([cv2.GaussianBlur(S[...,c].astype(np.float32),(0,0),28) for c in range(3)]);sc=(scalp*.8)[...,None].astype(np.float32);sc=cv2.GaussianBlur(sc,(0,0),12)[...,None];S=S*np.exp(sc*np.log(np.clip(ref/np.maximum(lowf,8),.5,2)))
S=np.clip(S,0,255);print('skin tone',ref[::-1].round())
# --- two uv boxes packed in one square picture
box=[((1300,325,2048,1765),(0,0),2048/1440),((400,0,1110,370),(1080,0),1.35),((0,690,300,880),(1080,560),1.)]
def pack(im):
    im=im.astype(np.float32);o=np.zeros((2048,2048)+im.shape[2:],np.float32);o[:]=im[1000,1500]
    for (x0,y0,x1,y1),(px,py),k in box:a=cv2.resize(im[y0:y1,x0:x1],None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC);h=min(a.shape[0],2048-py);w_=min(a.shape[1],2048-px);o[py:py+h,px:px+w_]=a[:h,:w_]
    return o
def uvp(UV,TU):
    p=np.stack([UV[:,0]*TS,(1-UV[:,1])*TS],1);o=np.zeros_like(p);d=np.zeros(len(p),bool)
    for (x0,y0,x1,y1),(px,py),k in box:
        q=(p[:,0]>=x0-1)&(p[:,0]<=x1+1)&(p[:,1]>=y0-1)&(p[:,1]<=y1+1)&~d;o[q]=(p[q]-[x0,y0])*k+[px,py];d|=q
    used_=np.unique(TU);print('uv outside the boxes',(~d[used_]).sum());return o/2048
A=np.clip(pack(S),0,255);rng=np.random.RandomState(3);nz=rng.randn(2048,2048).astype(np.float32);pore=cv2.GaussianBlur(nz,(0,0),1.6)-cv2.GaussianBlur(nz,(0,0),3.2);pore/=pore.std();L=np.log(np.maximum(A.mean(2),6)).astype(np.float32);hp=L-cv2.GaussianBlur(L,(0,0),7);bp=pack(cv2.GaussianBlur(beard.astype(np.float32),(0,0),2));st=cv2.GaussianBlur(nz,(0,0),sigmaX=1.,sigmaY=3.5);st/=st.std()
H=128+np.clip(hp*90,-60,60)+pore*6*(1-bp)+st*14*bp;A=A*(1+(pore*.012*(1-bp)+st*.10*bp))[...,None]
rough=np.clip(.55+.36*bp+pore*.015,0,1);cv2.imwrite(SC+'atlas.jpg',cv2.resize(np.hstack([A,np.dstack([H]*3)]),None,fx=.5,fy=.5))
OUT=K/'web/parts/face'
cv2.imwrite(str(OUT/'skin.webp'),np.clip(A,0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,92]);cv2.imwrite(str(OUT/'bump.webp'),cv2.resize(np.clip(H,0,255).astype(np.uint8),(2048,2048)),[cv2.IMWRITE_WEBP_QUALITY,88]);cv2.imwrite(str(OUT/'rough.webp'),cv2.resize(np.dstack([np.zeros_like(rough),rough,np.zeros_like(rough)])*255,(1024,1024)).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,88])
# --- cut the bust with a clean edge, refine the mesh
top_c=np.array([0,7.1,.1]);cy=X[T].mean(1);keep=(cy[:,1]>6.1)&(np.abs(cy[:,0])<2.2);T,TU=T[keep],TU[keep]
Xs,Ts,Us,TUs=loop(X,T,UV,TU);N=vnormal(Xs,Ts);uvq=uvp(Us,TUs);cor=np.stack([Ts.ravel(),TUs.ravel()],1);uq,ix=np.unique(cor,axis=0,return_inverse=True);ix=ix.reshape(-1);O=np.array([0,8.3,.3]);sc_=.1
mesh=dict(skin=(( Xs[uq[:,0]]-O)*sc_,N[uq[:,0]],uvq[uq[:,1]],ix))
# lashes follow the lids
G=gm.Garment(K/'work/mhassets/system/x/eyelashes/eyelashes01/eyelashes01.mhclo');lv=G.fit(V0);kt=cKDTree(B0);d,i=kt.query(lv,k=6);wt=1/(d+1e-3)**2;wt/=wt.sum(1,keepdims=True);lv=lv+((r['X'][i]-B0[i])*wt[...,None]).sum(1)
TRIL=G.tri
for c,R_,_ in eyes:
    q=np.abs(lv[:,0]-c[0])<.4;d_=lv[q]-c;l=np.linalg.norm(d_,axis=1);lv[q]=c+d_/l[:,None]*(R_*1.04+(l-R_*1.04)*.62)[:,None]
lowr=np.array([lv[t][:,1].mean()<[c for c,_,_ in eyes][int(lv[t][:,0].mean()<0)][1]-.02 for t in G.tri])
for c,R_,_ in eyes:
    dd=lv-c;l=np.linalg.norm(dd,axis=1);q=l<R_*1.05;lv[q]=c+dd[q]/l[q][:,None]*R_*1.05
mesh['lash']=((lv-O)*sc_,vnormal(lv,G.tri),np.column_stack([G.uv[:,0],1-G.uv[:,1]]),G.tri[~lowr].ravel());im=cv2.imread(str(G.dir/'eyelashes01.png'),-1);cv2.imwrite(str(OUT/'lash.webp'),cv2.resize(im,(512,512),interpolation=cv2.INTER_AREA))
J={'eyes':[dict(c=((c-O)*sc_).tolist(),r=float(R_*sc_)) for c,R_,_ in eyes],'parts':{}};buf=b''
for k,(p,n_,u,i) in mesh.items():
    d=dict(verts=len(p),tris=len(i)//3)
    for nm,a in(('p',p.astype('<f4')),('n',n_.astype('<f4')),('u',u.astype('<f4')),('i',i.astype('<u4'))):d[nm]=[len(buf),a.size];buf+=a.tobytes()
    J['parts'][k]=d;print(k,d['verts'],d['tris'])
(OUT/'face.bin').write_bytes(buf);(OUT/'face.json').write_text(json.dumps(J));np.savez('final.npz',X=X,O=O)
