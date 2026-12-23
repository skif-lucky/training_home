# animate.py <exercise> <folder with frames> <out folder>: <frames>/<exercise>-<view>-NN.png -> <out>/<exercise>-<view>.mp4 and .webp
# the movement goes there and back and plays in a loop; .webp is the first frame, shown while the video loads
import glob,subprocess,sys
import imageio_ffmpeg
from PIL import Image
ex,src,dst=sys.argv[1:4]
# ticks of 1/50 s: pause at the start, one frame there, pause at the end, one frame back
DOWN,UP=(25,4,22,3),(22,3,25,4)      # first lowering, then lifting - or the other way round
T={'plank':(30,4,120,4),'side-plank':(30,4,120,4),'dead-bug':(22,5,22,5),'squat-to-press':(18,4,25,4)}
for e in('floor-press','one-arm-row','bent-over-row','hammer-curl','floor-bridge'): T[e]=UP
a,go,b,back=T.get(ex,DOWN)
for v in('side','angle','front'):
    f=[Image.open(p).convert('RGB') for p in sorted(glob.glob(f'{src}/{ex}-{v}-??.png'))];n=len(f);w,h=f[0].size;out=f'{dst}/{ex}-{v}'
    there=[(i,go) for i in range(1,n-1)];home=[(i,back) for i in range(n-2,0,-1)]
    seq=[(n-1,b)]+home+[(0,a)]+there if 'plank' in ex else [(0,a)]+there+[(n-1,b)]+home      # planks start from the hold
    f[seq[0][0]].save(out+'.webp',quality=82,method=6)
    p=subprocess.Popen([imageio_ffmpeg.get_ffmpeg_exe(),'-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-r','50','-i','-',
     '-vf','scale=out_color_matrix=bt709:out_range=tv','-c:v','libx264','-profile:v','high','-crf','25','-preset','veryslow','-pix_fmt','yuv420p',
     '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart','-an',out+'.mp4'],stdin=subprocess.PIPE)
    for i,k in seq:
        for _ in range(k): p.stdin.write(f[i].tobytes())
    p.stdin.close()
    if p.wait(): sys.exit(1)
    print(out,w,h,flush=True)
