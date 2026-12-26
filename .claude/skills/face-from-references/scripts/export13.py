UPL,LOL=8.,3.
COL_A,COL_B=7.25,-.42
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
Xc=X.copy()
for c,R_,_ in eyes:
    d=X-c;l=np.linalg.norm(d,axis=1);el=np.arctan2(d[:,1],np.maximum(d[:,2],1e-6));fr_=(d[:,2]>.02)&(np.abs(d[:,0])<R_*1.5)&(l<R_*2.6);side_=np.clip(1-(np.abs(d[:,0])/(R_*1.3))**4,0,1);near=np.clip(1-(l/R_-1.05)/.95,0,1)
    up=np.radians(UPL)*np.clip(el/.30,0,1)*np.clip(1-(el-.42)/.55,0,1);dn=np.radians(LOL)*np.clip(-el/.25,0,1)*np.clip(1-(-el-.34)/.5,0,1);th=(-up+dn)*side_*near*fr_
    cs,sn=np.cos(th),np.sin(th);X[:,1]=c[1]+cs*d[:,1]+sn*d[:,2];X[:,2]=c[2]-sn*d[:,1]+cs*d[:,2]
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
import scipy.interpolate as si
cl=np.load('close.npz');pic=cv2.imread('ref_close.png').astype(np.float32);hh,ww=pic.shape[:2];qv=cl['q'];CC=np.load('corr.npz');re_=-np.ones(int(used.max())+1,int);re_[used]=range(len(used));LP=(Xc[re_[CC['tri']]]*CC['bary'][...,None]).sum(1);li=CC['idx']
def camp(Y):
    Q=(Y-[0,8.35,.9])@rot(qv[0],qv[1],0).T;c_,s_=np.cos(qv[2]),np.sin(qv[2]);a_=c_*Q[:,0]-s_*Q[:,1];b_=s_*Q[:,0]+c_*Q[:,1];d=np.exp(qv[6]);k=np.exp(qv[3])*d/(d-Q[:,2]);return np.stack([qv[4]+k*a_,qv[5]-k*b_,d-Q[:,2]],1)
OVL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];f2=(li<468)&~np.isin(li,OVL);src2=camp(LP[f2])[:,:2];dst=cl['L'][li[f2]];tps=si.RBFInterpolator(src2,dst-src2,kernel='thin_plate_spline',smoothing=60.,neighbors=None)
Pc=camp(Xc);Zc,Ic,Bc_=raster(Pc,r['T'],ww,hh);Ptex=(Xc[r['T'][It[tm]]]*Bt_[tm][...,None]).sum(1);pt=camp(Ptex);xi=np.clip(pt[:,0].round().astype(int),0,ww-1);yi=np.clip(pt[:,1].round().astype(int),0,hh-1);Nn=vnormal(Xc,r['T']);nt=(Nn[r['T'][It[tm]]]*Bt_[tm][...,None]).sum(1);nt/=np.linalg.norm(nt,axis=1,keepdims=True);cz=(nt@rot(qv[0],qv[1],0).T)[:,2];vis=(pt[:,2]<Zc[yi,xi]+.06)&(cz>.3)
g8=np.stack(np.meshgrid(np.arange(0,ww+8,8),np.arange(0,hh+8,8)),-1).reshape(-1,2).astype(float);off=tps(g8).reshape(hh//8+(hh%8>0)+1,-1,2) if 0 else tps(g8).reshape(len(np.arange(0,hh+8,8)),len(np.arange(0,ww+8,8)),2);hull=cv2.convexHull(src2.astype(np.float32));hm=np.full((hh,ww),255,np.uint8);cv2.fillConvexPoly(hm,hull.astype(np.int32),0);dh=cv2.distanceTransform(hm,cv2.DIST_L2,5)
offx=si.RegularGridInterpolator((np.arange(0,hh+8,8),np.arange(0,ww+8,8)),off,bounds_error=False,fill_value=0)
o_=offx(np.stack([pt[:,1],pt[:,0]],1));sx,sy=pt[:,0]+o_[:,0],pt[:,1]+o_[:,1]
def rmap(im,x,y,mode=cv2.INTER_CUBIC):
    n=len(x);k=16384;q=-(-n//k);a=np.full((q,k),-9,np.float32);b=a.copy();a.ravel()[:n]=x;b.ravel()[:n]=y;return cv2.remap(im,a,b,mode).reshape((q*k,)+im.shape[2:])[:n]
# small remaining shifts: compare our skin seen from there with the picture
own=np.zeros((hh,ww,3),np.float32);mI=Ic>=0;uvI=(UV[TU[Ic[mI]]]*Bc_[mI][...,None]).sum(1);own[mI]=rmap(S.astype(np.float32),uvI[:,0]*TS,(1-uvI[:,1])*TS,cv2.INTER_LINEAR);yy,xx=np.mgrid[0:hh,0:ww].astype(np.float32);of=cv2.resize(off.astype(np.float32),None,fx=8,fy=8,interpolation=cv2.INTER_LINEAR)[:hh,:ww];wp=cv2.remap(pic,xx+of[...,0],yy+of[...,1],cv2.INTER_LINEAR)
def nrm(a):g=cv2.GaussianBlur(a.mean(2),(0,0),2.2);m_=cv2.GaussianBlur(g,(0,0),22);sd=np.sqrt(cv2.GaussianBlur((g-m_)**2,(0,0),22))+5;return np.clip((g-m_)/sd*45+128,0,255).astype(np.uint8)
dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM);fl=dis.calc(nrm(own),nrm(wp),None);fl=cv2.GaussianBlur(np.clip(fl,-12,12),(0,0),9);fx_=rmap(fl,pt[:,0],pt[:,1],cv2.INTER_LINEAR);print('picture shift px',np.abs(fl[dh<1]).mean().round(2))
lp=np.log(np.clip(pic,4,255));w8=np.clip(1-rmap(dh.astype(np.float32),pt[:,0],pt[:,1],cv2.INTER_LINEAR)/90,0,1)**1.5*np.clip((cz-.45)/.35,0,1)*vis
det_=np.zeros((TS,TS,3),np.float32);det_[tm]=rmap(lp,sx,sy);Wd=np.zeros((TS,TS),np.float32);Wd[tm]=w8;Wd=cv2.GaussianBlur(cv2.erode(Wd,np.ones((5,5))),(0,0),4)
eyr=np.min([np.linalg.norm(P3-e[0],axis=2) for e in eyes],0);Wd*=np.clip((eyr-Rm*1.06)/.03,0,1)
wbl=lambda a,s_:np.dstack([cv2.GaussianBlur(a[...,c]*Wd,(0,0),s_)/np.maximum(cv2.GaussianBlur(Wd,(0,0),s_),1e-3) for c in range(a.shape[2])])
ls_=np.log(np.clip(S,6,255)).astype(np.float32);hi_p=det_-wbl(det_,26);hi_s=ls_-wbl(ls_,26);lumd=hi_p.mean(2,keepdims=True);lo_=np.where((P3[...,1]>8.48)&(P3[...,1]<9.05),-.5,-.22)[...,None];hi_p=np.minimum(np.maximum(hi_p,hi_s+lo_),hi_s+.12);bw=np.clip(cv2.GaussianBlur(beard.astype(np.float32),(0,0),3),0,1)
pl=np.exp(cv2.GaussianBlur(det_.mean(2),(0,0),2));ol=np.exp(cv2.GaussianBlur(ls_.mean(2),(0,0),2));chk=(P3[...,1]<8.36)&(np.abs(P3[...,0])>.36)
bad=((pl<ol*.62)&chk&(Wd>.01)).astype(np.uint8);bad=cv2.dilate(cv2.morphologyEx(bad,cv2.MORPH_OPEN,np.ones((3,3),np.uint8)),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(41,41)));print('beard-on-cheek part',round(float(bad[tm].mean()),4));Wd=Wd*(1-cv2.GaussianBlur(bad.astype(np.float32),(0,0),12))
W3=(Wd*(1-bw*.55))[...,None];S=np.exp(ls_-hi_s*W3+hi_p*W3);S0det=(lumd[...,0]*Wd*(1-bw));print('picture used on',round(float((Wd[tm]>.5).mean()),2),'of the map')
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
er_=cv2.GaussianBlur(((np.abs(P3[...,0])>.77)&(P3[...,1]>7.8)&tm).astype(np.float32),(0,0),4)[...,None];el_=S.mean(2,keepdims=True);em_=np.median(S[(er_[...,0]>.9)&(S.mean(2)>70)],0) if ((er_[...,0]>.9)&(S.mean(2)>70)).any() else np.array([70,95,150.]);fl_=np.clip(.62*em_.mean()/np.maximum(el_,5),1,8);S=S*(1-er_)+er_*np.where(fl_>1,em_*.62,S);LY=float(LP[[int(np.where(li==i)[0][0]) for i in(13,14)]][:,1].mean());print('lips at',LY)
bf=beard.astype(np.float32);bq=(bf>.5)&tm;print('beard y',np.percentile(P3[...,1][bq],[1,10,50,90,99]).round(2),'x',np.percentile(np.abs(P3[...,0][bq]),[50,95]).round(2))
ss=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
def fade(x,y,z):   # 1 = full beard, 0 = bare skin
    side=ss(.42,.60,np.abs(x));up=ss(7.72,8.42,y);neck=ss(7.16,7.46,y+.25*np.clip(z-.9,0,1));return (1-side*up)**1.35*(1-(1-neck)*.9)
FD=fade(P3[...,0],P3[...,1],P3[...,2]).astype(np.float32);bs=np.clip(cv2.GaussianBlur(bf,(0,0),4)*1.15,0,1)
bare=fill(S.astype(np.float32),tm&(cv2.dilate(bf,np.ones((25,25)))<.5));sk_=np.median(S[tm&(P3[...,1]>8.05)&(P3[...,1]<8.4)&(P3[...,2]>1.1)&(np.abs(P3[...,0])>.25)&(bf<.5)],0);bare=.35*bare+.65*sk_
rn=np.random.RandomState(8);nz=cv2.GaussianBlur(rn.rand(TS,TS).astype(np.float32),(0,0),.9);nz=(nz-nz.mean())/nz.std()
dens=np.clip(FD+.07*nz*4*FD*(1-FD),0,1)*.93;ssm=np.dstack([cv2.GaussianBlur(S[...,c].astype(np.float32),(0,0),7) for c in range(3)]);ssm=np.minimum(ssm,np.array([48,58,74.]));fw=FD[...,None]**2;hairc=(S*fw+ssm*(1-fw))*1.28+np.array([5,8,13.]);dots=np.clip((nz-1.1)/1.2,0,1)*bs*np.clip(1-FD,0,1)*np.clip(FD*6,0,1)*.45;faded=bare*np.array([.93,.92,.91])*(1-dens[...,None])+hairc*dens[...,None];S=S*(1-bs[...,None])+faded*bs[...,None];S=S*(1-dots[...,None])+np.array([38,48,66.])*dots[...,None]
A=np.clip(pack(S),0,255);rng=np.random.RandomState(3);nz=rng.randn(2048,2048).astype(np.float32);pore=cv2.GaussianBlur(nz,(0,0),1.6)-cv2.GaussianBlur(nz,(0,0),3.2);pore/=pore.std();pd=pack(np.clip(S0det,-.35,.2));L=np.log(np.maximum(A.mean(2),6)).astype(np.float32);hp=L-cv2.GaussianBlur(L,(0,0),7);bp=pack(cv2.GaussianBlur(beard.astype(np.float32),(0,0),2)*FD**1.5*(1-er_[...,0]));st=cv2.GaussianBlur(nz,(0,0),sigmaX=1.,sigmaY=3.5);st/=st.std()
H=128+np.clip(hp*70,-45,45)*(1-.88*pack((bs*(1-FD)).astype(np.float32)))+cv2.GaussianBlur(pd,(0,0),1.5)*300+pore*6*(1-bp)+st*14*bp;A=A*(1+(pore*.012*(1-bp)+st*.10*bp))[...,None]
lipm=pack(np.exp(-(((P3[...,0])/.27)**4+((P3[...,1]-LY)/.12)**4)).astype(np.float32)*(P3[...,2]>1.2)*np.clip((S[...,2]-S[...,1]*1.35)/25,0,1).astype(np.float32));lipm=cv2.GaussianBlur(lipm,(0,0),3)
rough=np.clip(.455-.2*lipm+.39*bp+pore*.015,0,1);cv2.imwrite(SC+'atlas.jpg',cv2.resize(np.hstack([A,np.dstack([H]*3)]),None,fx=.5,fy=.5))
OUT=K/'web/parts/face'
cv2.imwrite(str(OUT/'skin.webp'),np.clip(A,0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,92]);cv2.imwrite(str(OUT/'bump.webp'),cv2.resize(np.clip(H,0,255).astype(np.uint8),(2048,2048)),[cv2.IMWRITE_WEBP_QUALITY,88]);cv2.imwrite(str(OUT/'rough.webp'),cv2.resize(np.dstack([np.zeros_like(rough),rough,np.zeros_like(rough)])*255,(1024,1024)).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,88])
# --- cut the bust with a clean edge, refine the mesh
top_c=np.array([0,7.1,.1]);cy=X[T].mean(1);keep=(cy[:,1]>6.1)&(np.abs(cy[:,0])<2.2);T,TU=T[keep],TU[keep]
Xs,Ts,Us,TUs=loop(X,T,UV,TU)
# eyelids: reshape each opening to an almond (peak nearer the nose, tapered corners)
def opening(V,c,R_):
    n=700;k=n/(3*R_);P=np.stack([(V[:,0]-c[0])*k+n/2,n/2-(V[:,1]-c[1])*k,10-V[:,2]],1);Z,I,_=raster(P,Ts,n,n);yy,xx=np.mgrid[0:n,0:n];gx=(xx-n/2)/k;gy=(n/2-yy)/k;r2=gx**2+gy**2;zb=10-(c[2]+np.sqrt(np.maximum(R_*R_-r2,0)));op=((r2<R_*R_)&((I<0)|(zb<Z))).astype(np.uint8);q,lb,st,_=cv2.connectedComponentsWithStats(op);op=lb==1+st[1:,4].argmax();xs=np.where(op.sum(0)>2)[0]
    return (xs-n/2)/k,np.array([(n/2-np.where(op[:,x])[0].min())/k for x in xs]),np.array([(n/2-np.where(op[:,x])[0].max())/k for x in xs])
rims=[]
def almond(t,y0,W):   # t: 0 at the nose, 1 at the temple
    u=np.clip(t,0,1);a=np.sin(np.pi*u**.86);return y0+.165*W*np.maximum(a,0)**.80-.012*W*u,y0-.075*W*np.maximum(np.sin(np.pi*u**1.15),0)**.8-.012*W*u
for c,R_,_ in eyes:
    sg=np.sign(c[0])
    for it in range(4):
        x,U,Lo=opening(Xs,c,R_)
        if it==0:x0,x1=x[0],x[-1];W=x1-x0;m_=len(x)//2;y0=(U[m_]+Lo[m_])/2-.045*W;print('opening',round(W/R_,2),'height',round((U-Lo).max()/W,3))
        tt=lambda q:(q-x0)/W if sg>0 else (x1-q)/W
        TUp,TLo=almond(tt(x),y0,W);d=Xs-c;px=np.clip(d[:,0],x[0],x[-1]);u=np.interp(px,x,U);l=np.interp(px,x,Lo);dU=np.interp(px,x,TUp-U);dL=np.interp(px,x,TLo-Lo);y=d[:,1];f=np.clip((y-l)/np.maximum(u-l,.01),0,1);dy=dU*f+dL*(1-f);far=np.where(y>u,np.exp(-((y-u)/(.42*R_))**2),np.where(y<l,np.exp(-((l-y)/(.5*R_))**2),1));sx_=np.exp(-(np.maximum(np.abs(d[:,0]-px),0)/(.25*R_))**2);w=far*sx_*(d[:,2]>.0)*(np.linalg.norm(d,axis=1)<2.4*R_);ny=y+dy*w*.9;rr=d[:,1]**2+d[:,2]**2;Xs[:,2]=np.where(w>.01,c[2]+np.sqrt(np.maximum(rr-ny**2,1e-6)),Xs[:,2]);Xs[:,1]=np.where(w>.01,c[1]+ny,Xs[:,1])
        dd=Xs-c;ll=np.linalg.norm(dd,axis=1);q=(w>.3)&(ll<R_*1.03);Xs[q]=c+dd[q]/ll[q][:,None]*R_*1.03
    x,U,Lo=opening(Xs,c,R_);print('  now height',round((U-Lo).max()/W,3));rims.append((c,R_,sg,x,U,Lo,x0,x1,W))
N=vnormal(Xs,Ts);uvq=uvp(Us,TUs);cor=np.stack([Ts.ravel(),TUs.ravel()],1);uq,ix=np.unique(cor,axis=0,return_inverse=True);ix=ix.reshape(-1);O=np.array([0,8.3,.3]);sc_=.1
mesh=dict(skin=(( Xs[uq[:,0]]-O)*sc_,N[uq[:,0]],uvq[uq[:,1]],ix))
# lashes follow the lids
G=gm.Garment(K/'work/mhassets/system/x/eyelashes/eyelashes01/eyelashes01.mhclo');lv=G.fit(V0);kt=cKDTree(B0);d,i=kt.query(lv,k=6);wt=1/(d+1e-3)**2;wt/=wt.sum(1,keepdims=True);lv=lv+((r['X'][i]-B0[i])*wt[...,None]).sum(1)
TRIL=G.tri
for c,R_,_ in eyes:
    q=np.abs(lv[:,0]-c[0])<.4;d_=lv[q]-c;l=np.linalg.norm(d_,axis=1);lv[q]=c+d_/l[:,None]*(R_*1.04+(l-R_*1.04)*.62)[:,None]
lowr=np.array([lv[t][:,1].mean()<[c for c,_,_ in eyes][int(lv[t][:,0].mean()<0)][1]-.02 for t in G.tri])
for c,R_,_ in eyes:
    dd=lv-c;l=np.linalg.norm(dd,axis=1);q=l<R_*1.05;lv[q]=c+dd[q]/l[q][:,None]*R_*1.05
lash_old=((lv-O)*sc_,vnormal(lv,G.tri),np.column_stack([G.uv[:,0],1-G.uv[:,1]]),G.tri[~lowr].ravel());im=cv2.imread(str(G.dir/'eyelashes01.png'),-1);cv2.imwrite(str(OUT/'lash.webp'),cv2.resize(im,(512,512),interpolation=cv2.INTER_AREA))

rg=np.random.RandomState(5);uT=UV_=None
def hairs(maskimg,n,length,dirf,width,lift,segs=3,seed=5,dens=1.,rnd=(.22,.65,.7)):
    rg=np.random.RandomState(seed);tr=Xs[Ts];ar=np.linalg.norm(np.cross(tr[:,1]-tr[:,0],tr[:,2]-tr[:,0]),axis=1);uc=Us[TUs].mean(1);mv=maskimg[np.clip(((1-uc[:,1])*TS).astype(int),0,TS-1),np.clip((uc[:,0]*TS).astype(int),0,TS-1)];p=ar*np.clip(mv,0,1);t=rg.choice(len(Ts),n,p=p/p.sum());a=rg.rand(n,2);fl_=a.sum(1)>1;a[fl_]=1-a[fl_];b3=np.column_stack([1-a.sum(1),a]);P=(tr[t]*b3[...,None]).sum(1);Nm=(N[Ts[t]]*b3[...,None]).sum(1);Nm/=np.linalg.norm(Nm,axis=1,keepdims=True)
    D=dirf(P)+rg.randn(n,3)*rnd[0];D-=(D*Nm).sum(1,keepdims=True)*Nm;D/=np.linalg.norm(D,axis=1,keepdims=True);Le=length(P)*(np.clip(.22+.78*fade(P[:,0],P[:,1],P[:,2]),0,1) if n>5000 else 1)*(rnd[1]+rnd[2]*rg.rand(n))*np.where(rg.rand(n)<.04,1.35,1);tip=P+D*Le[:,None];Le=np.where((np.abs(tip[:,0])<.36)&(tip[:,1]<LY+.085)&(P[:,1]>LY),Le*.35,Le);Le=np.where((np.abs(P[:,0])<.30)&(P[:,1]<LY+.095)&(P[:,1]>LY-.07),0.,Le);lf=lift*(.5+rg.rand(n));curl=rg.randn(n,3)*.16;S_=np.cross(D,Nm);pts=[];
    for k in range(segs+1):
        s_=k/segs;pts.append(P-Nm*.012+D*(Le*s_)[:,None]+Nm*(Le*lf*(s_-.42*s_*s_))[:,None]+curl*(Le*s_*s_)[:,None])
    V_=[];NN_=[];I_=[];U_=[];base=0;sh_=rg.rand(n)
    for k in range(segs+1):
        w=width*(1-(k/segs)**1.6)*.5;nn=Nm*.75+D*.0
        for sg in(-1,1) if k<segs else(0,):V_.append(pts[k]+S_*(sg*w));NN_.append(nn+S_*(sg*.55));U_.append(np.column_stack([np.full(n,k/segs),sh_]))
    m=len(V_);V_=np.stack(V_,1).reshape(-1,3);NN_=np.stack(NN_,1).reshape(-1,3);U_=np.stack(U_,1).reshape(-1,2);q=[]
    for k in range(segs-1):q+=[[2*k,2*k+1,2*k+2],[2*k+1,2*k+3,2*k+2]]
    q.append([2*segs-2,2*segs-1,2*segs]);I_=(np.arange(n)[:,None,None]*m+np.array(q)[None]).reshape(-1,3);NN_/=np.linalg.norm(NN_,axis=1,keepdims=True);return (V_-O)*sc_,NN_,U_,I_.ravel()
rl=np.random.RandomState(3);LP_,LN_,LU_,LI_=[],[],[],[];nb_=0
def strand(P,D1,D2,Le,w,sh):   # P root, leaves along D1, curls to D2
    global nb_
    sd=np.cross(D1,D2);sd=np.where(np.linalg.norm(sd,axis=1,keepdims=True)>1e-4,sd,[1,0,0]);sd/=np.linalg.norm(sd,axis=1,keepdims=True)
    for a_ in range(len(P)):
        b0=nb_
        for k in range(4):
            s_=k/3;q=P[a_]+Le[a_]*(D1[a_]*s_*(1-.5*s_)+D2[a_]*.6*s_*s_);ww=w*(1-s_**1.5)*.5
            for g_ in((-1,1) if k<3 else(0,)):LP_.append(q+sd[a_]*g_*ww);LN_.append([0,.3,.95]);LU_.append([s_*.5,sh]);nb_+=1
        LI_.extend([b0,b0+1,b0+2,b0+1,b0+3,b0+2,b0+2,b0+3,b0+4,b0+3,b0+5,b0+4,b0+4,b0+5,b0+6])
for c,R_,sg,x,U,Lo,x0,x1,W in rims:
    for up,n in((1,300),(0,70)):
        t=rl.rand(n)*.94+.03;xq=x0+t*W;yq=np.interp(xq,x,U if up else Lo)+(.004 if up else -.003);zq=np.sqrt(np.maximum((R_*1.045)**2-xq**2-yq**2,1e-4));P=np.stack([xq,yq,zq],1)+c;o_t=(t if sg>0 else 1-t);out=np.stack([sg*(o_t-.35)*.9+rl.randn(n)*.12,np.full(n,-.30 if up else -.35),np.full(n,.75)],1);out/=np.linalg.norm(out,axis=1,keepdims=True);cu=np.stack([sg*(o_t-.35)*.6,np.full(n,.42 if up else -.35),np.full(n,.25)],1);strand(P,out,cu,(.044+.022*o_t if up else np.full(n,.026))*(.7+.5*rl.rand(n)),.0042 if up else .0026,.2)
mesh['lashes']=((np.array(LP_)-O)*sc_,np.array(LN_),np.array(LU_),np.array(LI_))
bm=cv2.GaussianBlur(beard.astype(np.float32),(0,0),2)*(P3[...,2]>.15);bm=np.clip((bm-.3)/.5,0,1)*(1-np.exp(-((P3[...,0]/.36)**6+((P3[...,1]-LY-.015)/.19)**6)))
def bdir(P):   # down, swept back on the cheeks, away from the middle under the nose
    d=np.zeros_like(P);d[:,1]=-1;x=P[:,0];mo=(P[:,1]>LY+.02)&(P[:,2]>1.25)&(np.abs(x)<.42);d[:,0]=np.where(mo,np.sign(x)*np.clip(np.abs(x)/.12,.15,1)*2.2,np.where(P[:,1]<LY-.1,x*.55,x*.12));d[:,2]=np.where(P[:,2]<1.,.25,.2);return d
def blen(P):lo=np.clip((LY+.05-P[:,1])/.75,0,1);sb=np.clip((P[:,1]-LY)/.5,0,1)*(P[:,2]<1.2);mo=(P[:,1]>LY+.02)&(P[:,2]>1.2);return np.where(mo,.066,.06+.095*lo+.02*(P[:,2]>1.25)-.03*sb)
bm=bm*(np.abs(P3[...,0])<.75)*np.clip(FD,0,1)**1.2;mesh['beard']=hairs(bm,14000,blen,bdir,.0046,.36,rnd=(.16,.84,.3))
bl_=np.log(np.clip(cv2.GaussianBlur(S.mean(2).astype(np.float32),(0,0),2),5,255));EY=np.mean([e[0][1] for e in eyes]);brm=np.clip((np.log(82)-bl_)/.45,0,1)*(P3[...,1]>EY+.12)*(P3[...,1]<EY+.46)*(np.abs(P3[...,0])>.08)*(np.abs(P3[...,0])<.72)*(P3[...,2]>.95)*tm
def brdir(P):d=np.zeros_like(P);d[:,0]=np.sign(P[:,0]);d[:,1]=np.where(np.abs(P[:,0])<.2,.55,.0);return d
mesh['brow']=hairs(brm.astype(np.float32),1500,lambda P:np.full(len(P),.068),brdir,.0030,.10,seed=9)
# black T-shirt: a shell over the shoulders with a ribbed collar, cut clean
def clip(V,Tq,f):   # keep f<0
    V=list(map(tuple,V));f=list(f);o=[];cut={}
    def mid(a,b):
        k=(min(a,b),max(a,b))
        if k not in cut:t=f[a]/(f[a]-f[b]);cut[k]=len(V);V.append(tuple(np.array(V[a])*(1-t)+np.array(V[b])*t));f.append(0.)
        return cut[k]
    for t in Tq:
        ins=[f[i]<0 for i in t];n=sum(ins)
        if n==3:o.append(list(t))
        elif n:
            while not(ins[0] and not ins[2]) :t=np.roll(t,-1);ins=[f[i]<0 for i in t]
            a,b,c=t
            if n==1:o.append([a,mid(a,b),mid(a,c)])
            else:o.append([a,b,mid(b,c)]);o.append([a,mid(b,c),mid(a,c)])
    V=np.array(V);o=np.array(o);u,iv=np.unique(o,return_inverse=True);return V[u],iv.reshape(-1,3)
hf=lambda V:V[:,1]-(COL_A+COL_B*V[:,2]);T1=r['T'];cyy=X[T1].mean(1);k_=(hf(cyy)<.5)&(cyy[:,1]<7.6);u_,iv=np.unique(T1[k_],return_inverse=True);sv=X[u_].copy();st=iv.reshape(-1,3)
def lapl(V,Tq,it,l=.5):
    E_=np.unique(np.sort(np.concatenate([Tq[:,[0,1]],Tq[:,[1,2]],Tq[:,[2,0]]]),1),axis=0);dg=np.maximum(np.bincount(E_.ravel(),minlength=len(V)),1)
    for _ in range(it):a=np.zeros_like(V);np.add.at(a,E_[:,0],V[E_[:,1]]);np.add.at(a,E_[:,1],V[E_[:,0]]);V=V+l*(a/dg[:,None]-V)
    return V
n0=vnormal(sv,st);sv=lapl(sv+n0*.05,st,6,.4);nk,nn_=sv.copy(),lapl(vnormal(sv,st),st,3,.5);z2=np.zeros((len(sv),2));sv,st,_,_=loop(sv,st,z2,st);sv,st=clip(sv,st,hf(sv));sv,st=clip(sv,st,6.42-sv[:,1]);sv,st=clip(sv,st,np.abs(sv[:,0])-1.72)
d_,i_=cKDTree(nk).query(sv,k=6);w_=1/(d_+.02);n0=(nn_[i_]*w_[...,None]).sum(1);n0/=np.linalg.norm(n0,axis=1,keepdims=True);g_=np.array([0,1,-COL_B]);gt=np.linalg.norm(g_-(n0@g_)[:,None]*n0,axis=1);h_=hf(sv)/np.maximum(gt,.3);band=np.clip((h_+.17)/.03,0,1);sv=sv+n0*(.012+.026*band)[:,None]
e=np.concatenate([st[:,[0,1]],st[:,[1,2]],st[:,[2,0]]]);es=np.sort(e,1);_,iv,ct=np.unique(es,axis=0,return_inverse=True,return_counts=True);be=e[ct[iv.reshape(-1)]==1];be=be[(h_[be]>-.01).all(1)];bv=np.unique(be);mp_={int(a):len(sv)+i for i,a in enumerate(bv)};sv=np.concatenate([sv,sv[bv]-n0[bv]*.075]);st=np.concatenate([st,[[b_,a_,mp_[int(a_)]] for a_,b_ in be],[[b_,mp_[int(a_)],mp_[int(b_)]] for a_,b_ in be]]);h_=np.concatenate([h_,h_[bv]])
ang=np.arctan2(sv[:,0],sv[:,2]-.1);mesh['shirt']=((sv-O)*sc_,vnormal(sv,st),np.column_stack([ang/6.283*1.,h_]),st.ravel())
J={'eyes':[dict(c=((c-O)*sc_).tolist(),r=float(R_*sc_)) for c,R_,_ in eyes],'parts':{}};buf=b''
for k,(p,n_,u,i) in mesh.items():
    d=dict(verts=len(p),tris=len(i)//3)
    for nm,a in(('p',p.astype('<f4')),('n',n_.astype('<f4')),('u',u.astype('<f4')),('i',i.astype('<u4'))):d[nm]=[len(buf),a.size];buf+=a.tobytes()
    J['parts'][k]=d;print(k,d['verts'],d['tris'])
(OUT/'face.bin').write_bytes(buf);(OUT/'face.json').write_text(json.dumps(J));np.savez('final.npz',X=X,O=O)
