# animate.py <strip a> <strip b> <out.webp> [width] [quality]: even frames in strip a, odd in strip b
# 2 s down, short pause, 1.4 s up, short pause; plays in a loop
import sys
from PIL import Image
a,b=(Image.open(f).convert('RGB') for f in sys.argv[1:3]);out=sys.argv[3];W=int(sys.argv[4]) if len(sys.argv)>4 else 480;q=int(sys.argv[5]) if len(sys.argv)>5 else 70
h=a.height;w=round(h*320/575);n=a.width//w+b.width//w
f=[(a if i%2==0 else b).crop((i//2*w,0,i//2*w+w,h)).resize((W,round(h*W/w)),Image.LANCZOS) for i in range(n)]
seq=f+f[-2:0:-1];d=[80]*n+[58]*(n-2);d[0]=500;d[n-1]=450
seq[0].save(out,save_all=True,append_images=seq[1:],duration=d,loop=0,quality=q,method=6,minimize_size=False,allow_mixed=False)
