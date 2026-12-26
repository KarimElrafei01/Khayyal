// z-buffer rasteriser: P = n*3 (x px, y px, depth), F = m*3; out tri id and barycentrics (perspective-correct)
#include <math.h>
void ras(const float*P,const int*F,int m,int w,int h,float*Z,int*T,float*B){
 for(int i=0;i<w*h;i++){Z[i]=1e30f;T[i]=-1;}
 for(int t=0;t<m;t++){const float*a=P+3*F[3*t],*b=P+3*F[3*t+1],*c=P+3*F[3*t+2]; if(a[2]<=0||b[2]<=0||c[2]<=0)continue;
  float A=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]); if(fabsf(A)<1e-9f)continue;
  int x0=fmaxf(0,floorf(fminf(a[0],fminf(b[0],c[0])))),x1=fminf(w-1,ceilf(fmaxf(a[0],fmaxf(b[0],c[0])))),y0=fmaxf(0,floorf(fminf(a[1],fminf(b[1],c[1])))),y1=fminf(h-1,ceilf(fmaxf(a[1],fmaxf(b[1],c[1]))));
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){float u=((b[0]-x)*(c[1]-y)-(b[1]-y)*(c[0]-x))/A,v=((c[0]-x)*(a[1]-y)-(c[1]-y)*(a[0]-x))/A,s=1-u-v; if(u<0||v<0||s<0)continue;
   float iz=u/a[2]+v/b[2]+s/c[2],z=1/iz;int k=y*w+x; if(z<Z[k]){Z[k]=z;T[k]=t;B[3*k]=u/a[2]*z;B[3*k+1]=v/b[2]*z;B[3*k+2]=s/c[2]*z;}}}}
