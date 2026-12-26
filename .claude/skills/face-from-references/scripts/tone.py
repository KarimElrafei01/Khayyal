import cv2,numpy as np,mediapipe as mp; from mediapipe.tasks.python import vision,BaseOptions
S='out/';det=vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_path='model/face_landmarker.task'),num_faces=1,min_face_detection_confidence=.3));o=[]
for n in('ref_close.png',S+'m0.jpg'):
    im=cv2.imread(n);h,w=im.shape[:2];L=det.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(im,cv2.COLOR_BGR2RGB))).face_landmarks[0];f=((im/255.)**2.2)[...,::-1];v=[]
    for i in(151,9,108,337,50,280,5):x,y=int(L[i].x*w),int(L[i].y*h);r=w//70;v.append(np.median(f[y-r:y+r,x-r:x+r].reshape(-1,3),0))
    o.append(np.mean(v,0));print('tone',n[-12:],(o[-1]**(1/2.2)*255).round())
print('tone ratio rgb linear',(o[0]/o[1]).round(3))
