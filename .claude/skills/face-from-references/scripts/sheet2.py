import cv2,numpy as np
S='out/';r=lambda n,k=640:cv2.resize(cv2.imread(S+n+'.jpg'),(k,k),interpolation=cv2.INTER_AREA);p=cv2.imread('ref_close.png');p=cv2.copyMakeBorder(p,34,0,0,0,cv2.BORDER_REPLICATE)
cv2.imwrite(S+'new.jpg',np.hstack([cv2.resize(p,(1200,1200)),r('m0',1200)]));cv2.imwrite(S+'new2.jpg',np.vstack([np.hstack([r(n) for n in('m1','m2','m5','m3')]),np.hstack([r(n) for n in('m4','m6','m7','m0')])]))
