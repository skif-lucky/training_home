# animate.py <strip a> <strip b> <out without extension>: even frames in strip a, odd in strip b
# out.mp4: 2 s down, short pause, 1.4 s up, short pause (plays in a loop); out.webp: first frame, shown while the video loads
import subprocess,sys
import imageio_ffmpeg
from PIL import Image
a,b=(Image.open(f).convert('RGB') for f in sys.argv[1:3]);out=sys.argv[3]
h=a.height;w=round(h*320/575);n=a.width//w+b.width//w
f=[(a if i%2==0 else b).crop((i//2*w,0,i//2*w+w,h)) for i in range(n)]
f[0].save(out+'.webp',quality=82,method=6)
seq=[(0,25)]+[(i,4) for i in range(1,n-1)]+[(n-1,22)]+[(i,3) for i in range(n-2,0,-1)]     # frame, how many ticks of 1/50 s
p=subprocess.Popen([imageio_ffmpeg.get_ffmpeg_exe(),'-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-r','50','-i','-',
 '-vf','scale=out_color_matrix=bt709:out_range=tv','-c:v','libx264','-profile:v','high','-crf','25','-preset','veryslow','-pix_fmt','yuv420p',
 '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart','-an',out+'.mp4'],stdin=subprocess.PIPE)
for i,k in seq:
    for _ in range(k): p.stdin.write(f[i].tobytes())
p.stdin.close();sys.exit(p.wait())
