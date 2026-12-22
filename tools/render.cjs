// Малює схеми: node tools/render.cjs [вправа] [папка]. Потрібен Playwright.
const { chromium } = require('playwright');
const { writeFileSync, mkdirSync } = require('fs');
(async () => {
  const { body, glsl } = await import('./body.mjs'), { POSES, VIEWS } = await import('./poses.mjs');
  const only = process.argv[2], dir = process.argv[3] || __dirname + '/../schemes', K = Number(process.env.SCALE || 1);
  mkdirSync(dir, { recursive: true });
  const W = 340 * K, H = 460 * K;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const jobs = [];
  for (const [id, pair] of Object.entries(POSES)) if (!only || only === id) for (const [view, cam] of Object.entries(VIEWS)) jobs.push([id, view, cam, pair]);
  await Promise.all(jobs.map(async ([id, view, cam, pair]) => {
    const page = await browser.newPage();
    page.on('pageerror', e => console.log(e.message));
    const url = await page.evaluate(async ({ W, H, cam, codes }) => {
      const out = document.createElement('canvas'); out.width = W * 2; out.height = H;
      const ctx = out.getContext('2d');
      for (let n = 0; n < 2; n++) {
        const c = document.createElement('canvas'), A = 2; c.width = W * A; c.height = H * A;
        const gl = c.getContext('webgl', { preserveDrawingBuffer: true, antialias: false });
        const FS = `precision highp float;uniform vec2 R;uniform vec2 cam;
float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float rc(vec3 p,vec3 a,vec3 b,float r1,float r2){vec3 ba=b-a;float l2=dot(ba,ba),rr=r1-r2,a2=l2-rr*rr,il2=1./l2;vec3 pa=p-a;float y=dot(pa,ba),z=y-l2;vec3 q=pa*l2-ba*y;float x2=dot(q,q),y2=y*y*l2,z2=z*z*l2,k=sign(rr)*rr*rr*x2;if(sign(z)*a2*z2>k)return sqrt(x2+z2)*il2-r2;if(sign(y)*a2*y2<k)return sqrt(x2+y2)*il2-r1;return (sqrt(x2*a2*il2)+y*rr)*il2-r1;}
float el(vec3 q,vec3 u,vec3 w,vec3 s,vec3 r){vec3 p=vec3(dot(q,u),dot(q,w),dot(q,s));float k0=length(p/r),k1=length(p/(r*r));return k1<1e-5?-min(r.x,min(r.y,r.z)):k0*(k0-1.)/k1;}
float cy(vec3 q,vec3 u,float h,float r){float y=dot(q,u);vec2 d=vec2(length(q-u*y)-r+.5,abs(y)-h+.5);return min(max(d.x,d.y),0.)+length(max(d,0.))-.5;}
${codes[n]}
// Промені, що не проходять крізь коробку довкола тіла, не рахуємо: так швидше.
const vec3 B0=vec3(-52.,-1.,-46.),B1=vec3(56.,186.,46.);
vec2 box(vec3 o,vec3 d){vec3 a=(B0-o)/d,b=(B1-o)/d,mn=min(a,b),mx=max(a,b);return vec2(max(mn.x,max(mn.y,mn.z)),min(mx.x,min(mx.y,mx.z)));}
vec3 nor(vec3 p){vec2 e=vec2(.05,-.05);return normalize(e.xyy*body(p+e.xyy).x+e.yyx*body(p+e.yyx).x+e.yxy*body(p+e.yxy).x+e.xxx*body(p+e.xxx).x);}
void main(){vec2 uv=(gl_FragCoord.xy-.5*R)/R.y;float a=cam.x,b=cam.y;
vec3 dir=vec3(sin(a)*cos(b),sin(b),cos(a)*cos(b)),T=vec3(0.,85.,0.),ro=T+dir*900.,ww=-dir,uu=normalize(cross(ww,vec3(0.,1.,0.))),vv=cross(uu,ww);
vec3 rd=normalize(ww+(uv.x*uu+uv.y*vv)*.2115);float tf=rd.y<0.?-ro.y/rd.y:1e5,t=min(tf,1200.);vec2 h=vec2(0.,9.),bx=box(ro,rd);
if(bx.x<bx.y){float q=bx.x;for(int i=0;i<110;i++){vec2 k=body(ro+rd*q);if(k.x<.02){if(q<tf){t=q;h=k;}break;}q+=k.x*.92;if(q>bx.y||q>tf)break;}}
vec3 bg=vec3(.129,.137,.153),col=bg;
if(t<1150.){vec3 p=ro+rd*t;bool fl=h.y>8.5;vec3 n=fl?vec3(0.,1.,0.):nor(p);
vec3 L=normalize(uu*-.55+vec3(0.,.95,0.)+dir*.75);
float sh=1.,s=1.5;vec2 lb=box(p,L);if(lb.x<lb.y&&lb.y>0.)for(int i=0;i<34;i++){float d=body(p+n*.3+L*s).x;sh=min(sh,7.*d/s);s+=clamp(d,.8,9.);if(sh<.01||s>170.)break;}sh=clamp(sh,0.,1.);
float ao=0.,w=1.;if(!fl||(abs(p.x)<66.&&abs(p.z)<60.))for(int i=1;i<6;i++){float q=float(i)*2.2;ao+=w*(q-body(p+n*q).x);w*=.62;}ao=clamp(1.-ao*.055,.0,1.);
if(fl){float r=length(p.xz-vec2(0.,0.));vec3 g=mix(vec3(.21,.225,.25),bg,smoothstep(38.,62.,r));col=mix(bg*.45,g,min(mix(.35,1.,sh),ao*1.1));col=mix(col,bg,smoothstep(55.,72.,r));}
else{vec3 m=h.y<.5?vec3(.80,.53,.40):h.y<1.5?vec3(.30,.50,.78):h.y<2.5?vec3(.13,.15,.20):h.y<3.5?vec3(.86,.86,.84):h.y<4.5?vec3(.13,.085,.06):h.y<5.5?vec3(.05,.04,.04):h.y<6.5?vec3(.55,.57,.6):vec3(1.,.30,.16);
if(h.y>3.5-1.&&h.y<3.5&&p.y<2.2)m=vec3(1.,.42,.29);
float df=clamp(dot(n,L),0.,1.)*mix(.25,1.,sh),am=.5+.5*n.y,rm=pow(1.-max(dot(n,-rd),0.),3.),sp=pow(max(dot(reflect(rd,n),L),0.),24.)*sh;
col=m*(df*vec3(1.05,1.,.94)*.95+am*ao*vec3(.40,.44,.52)+.10*ao)+rm*ao*vec3(.20,.24,.30)+sp*(h.y>5.5?.35:.06);col=pow(clamp(col,0.,1.),vec3(.86));}}
gl_FragColor=vec4(col,1.);}`;
        const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
        const P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); gl.useProgram(P);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.uniform2f(gl.getUniformLocation(P, 'R'), c.width, c.height); gl.uniform2f(gl.getUniformLocation(P, 'cam'), cam[0] * Math.PI / 180, cam[1] * Math.PI / 180);
        gl.enable(gl.SCISSOR_TEST); // малюємо смугами, щоб не перевантажувати відеопрограму
        const step = 40; for (let y = 0; y < c.height; y += step) { gl.scissor(0, y, c.width, step); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); await new Promise(r => setTimeout(r)); }
        ctx.imageSmoothingQuality = 'high'; ctx.drawImage(c, n * W, 0, W, H);
      }
      return out.toDataURL('image/webp', 0.86);
    }, { W, H, cam, codes: pair.map(p => glsl(body(p))) });
    const buf = Buffer.from(url.split(',')[1], 'base64');
    writeFileSync(`${dir}/${id}-${view}.webp`, buf);
    console.log(`${id}-${view}: ${Math.round(buf.length / 1024)} КБ`);
  }));
  await browser.close();
})().catch(e => { console.error(e.message); process.exit(1); });
