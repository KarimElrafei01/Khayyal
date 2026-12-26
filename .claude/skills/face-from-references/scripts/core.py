import numpy as np, ctypes, re, glob, os
from pathlib import Path
K=Path('../..'); MH=K/'vendor/makehuman'; MF=K/'vendor/makehuman-faces'
_l=ctypes.CDLL(str(Path(__file__).parent/'libras.dylib'))
def raster(P,F,w,h):
    P=np.ascontiguousarray(P,np.float32);F=np.ascontiguousarray(F,np.int32);Z=np.empty(w*h,np.float32);T=np.empty(w*h,np.int32);B=np.zeros((w*h,3),np.float32)
    p=lambda a:a.ctypes.data_as(ctypes.c_void_p);_l.ras(p(P),p(F),len(F),w,h,p(Z),p(T),p(B));return Z.reshape(h,w),T.reshape(h,w),B.reshape(h,w,3)
def load():
    V=[];VT=[];F=[];FT=[];g=''
    for l in open(MH/'base.obj'):
        s=l.split()
        if not s: continue
        if s[0]=='v':V.append([float(x) for x in s[1:4]])
        elif s[0]=='vt':VT.append([float(x) for x in s[1:3]])
        elif s[0]=='g':g=s[1]
        elif s[0]=='f' and g=='body':
            q=[a.split('/') for a in s[1:]];F.append([int(a[0])-1 for a in q]);FT.append([int(a[1])-1 for a in q])
    return np.array(V),np.array(VT),F,FT
def tgt(p,n):
    D=np.zeros((n,3))
    for l in open(p):
        s=l.split()
        if len(s)==4 and s[0]!='#':D[int(s[0])]=[float(x) for x in s[1:]]
    return D
def tri(F):return np.array([t for q in F for t in ([q[0],q[1],q[2]],[q[0],q[2],q[3]]) ]) if len(F[0])==4 else np.array(F)
def build():
    V,VT,F,FT=load();n=len(V);base=V+tgt(MH/'universal-male-young-averagemuscle-averageweight.target',n)+.5*tgt(MH/'caucasian-male-young.target',n)+.5*tgt(MH/'african-male-young.target',n)
    names=[];B=[]
    def add(nm,D):
        if np.abs(D).max()>1e-6:names.append(nm);B.append(D)
    add('ethnic',tgt(MH/'african-male-young.target',n)-tgt(MH/'caucasian-male-young.target',n)); add('neckd',tgt(MH/'neck-scale-depth-incr.target',n));add('neckw',tgt(MH/'neck-scale-horiz-incr.target',n))
    for p in sorted(MF.glob('*.target')):add(p.stem,tgt(p,n))
    return base,VT,F,FT,names,np.array(B)
def rot(yaw,pitch,roll=0):
    cy,sy,cp,sp,cr,sr=np.cos(yaw),np.sin(yaw),np.cos(pitch),np.sin(pitch),np.cos(roll),np.sin(roll)
    return np.array([[cr,-sr,0],[sr,cr,0],[0,0,1]])@np.array([[1,0,0],[0,cp,-sp],[0,sp,cp]])@np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])
# camera: X (y up, face to +z) -> pixels; cam looks along -z; depth = d - z
def proj(X,yaw,pitch,c,d,f,cx,cy):
    Q=(X-c)@rot(yaw,pitch).T;z=d-Q[:,2];return np.stack([cx+f*Q[:,0]/z,cy-f*Q[:,1]/z,z],1)
def vnormal(X,F):
    n=np.cross(X[F[:,1]]-X[F[:,0]],X[F[:,2]]-X[F[:,0]]);N=np.zeros_like(X)
    for i in range(3):np.add.at(N,F[:,i],n)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
