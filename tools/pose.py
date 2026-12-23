# joint targets -> bone transforms -> dual-quaternion skinning + delta mush
import json,re,numpy as np,scipy.sparse as sp
rig={k:(np.array(v[0]),np.array(v[1]),v[2]) for k,v in json.load(open('w/rig.json')).items()}
nz=lambda v:np.array(v,float)/np.linalg.norm(v)
def rot(a,t):
    a=nz(a);K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]);return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def frame(d,h): d=nz(d);h=nz(h-np.dot(h,d)*d);return np.c_[d,h,np.cross(d,h)]
def align(d0,h0,d1,h1): return frame(d1,h1)@frame(d0,h0).T
class Sk:
    def __init__(s): s.R={};s.p={}     # rotation, posed head
    def put(s,b,R,p): s.R[b]=R;s.p[b]=np.array(p,float)
    def at(s,b,x): return s.R[b]@(np.array(x,float)-rig[b][0])+s.p[b]
    def child(s,b,R=None):              # follow the parent, optional extra world rotation
        q=rig[b][2];s.put(b,(np.eye(3) if R is None else R)@s.R[q],s.at(q,rig[b][0]))
def ik(a,c,l1,l2,pole):
    d=c-a;L=min(np.linalg.norm(d),(l1+l2)*.999);u=nz(d);x=(l1*l1-l2*l2+L*L)/(2*L);h=np.sqrt(max(l1*l1-x*x,0));p=nz(pole-np.dot(pole,u)*u);return a+u*x+p*h,a+u*L
rx=lambda t:rot([1,0,0],np.radians(t))
def pelvis_rot(P):
    if 'up' in P:                        # free orientation: where the head and the belly look
        u=nz(P['up']);f=nz(np.array(P['fwd'],float)-np.dot(P['fwd'],u)*u);return np.c_[np.cross(u,f),-f,u]
    return rx(P['pelvis'])
def solve(P,shift=None):
    s=Sk();r=rig;L=lambda b:np.linalg.norm(r[b][1]-r[b][0])
    # pelvis: P['hip'] = middle of hip joints; +lean = forward (towards -Y)
    mid=(r['thigh.r'][0]+r['thigh.l'][0])/2;R=pelvis_rot(P);s.put('pelvis',R,np.array(P['hip'])+(0 if shift is None else shift)+R@(r['pelvis'][0]-mid))
    def bend(b,a):                       # a: forward bend, or [forward, sideways, twist]
        a=a if isinstance(a,(list,tuple)) else [a,0,0];C=s.R[r[b][2]]
        s.child(b,C@rot([0,0,1],np.radians(a[2]))@rot([0,1,0],np.radians(a[1]))@rx(a[0])@C.T)
    for b,a in zip(('spine1','spine2','chest','neck','head'),[*P['spine'],*P['neck']]): bend(b,a)
    chest=s.R['chest']
    for e,sg in(('.r',-1),('.l',1)):
        O={**P,**P.get(e[1].upper(),{})}  # own targets of one side: 'L' or 'R'
        w=lambda v:np.array(v,float)*[sg,1,1]   # targets are written for the +X side, x = outwards
        s.child('clav'+e,chest@rot([0,0,1],-sg*np.radians(O['clav'][0]))@rot([0,1,0],-sg*np.radians(O['clav'][1]))@chest.T);s.child('arm'+e)
    if 'anchor' in P and shift is None:  # keep the shoulders (or one of them) in place
        a=s.p[P['anchor']] if P['anchor']!='mid' else (s.p['arm.l']+s.p['arm.r'])/2
        return solve(P,np.array(P['at'])-a)
    s.held=[]
    for e,sg in(('.r',-1),('.l',1)):
        O={**P,**P.get(e[1].upper(),{})};w=lambda v:np.array(v,float)*[sg,1,1]
        # leg: ankle target + where the knee points, or directions of thigh and shin
        s.child('thigh'+e);h=s.p['thigh'+e];T,S=r['thigh'+e],r['shin'+e]
        if 'ta' in O: k=h+L('thigh'+e)*nz(w(O['ta']));an=k+L('shin'+e)*nz(w(O['sa']));pole=-w(O['sa'])
        else: k,an=ik(h,w(O['ankle']),L('thigh'+e),L('shin'+e),w(O['knee']));pole=w(O['knee'])
        bent=np.cross(k-h,an-k);hinge=nz(bent) if np.linalg.norm(bent)>.012 else nz(np.cross(k-h,-pole))
        if 'fdir' in O:                  # foot: direction of toes, direction of its upper side
            f=nz(w(O['fdir']));u=w(O['fup']);u=nz(u-np.dot(u,f)*f);f0=nz([sg*.38,-.925,0]);Rf=np.c_[f,u,np.cross(f,u)]@np.c_[f0,[0,0,1],np.cross(f0,[0,0,1])].T
        else: Rf=rot([0,0,1],np.radians(O['toe'])*sg)
        h0=nz(rot([0,0,1],sg*np.radians(O.get('kneeRest',8)))@np.array([1.,0,0]))
        s.put('thigh'+e,align(T[1]-T[0],h0,k-h,hinge),h);s.put('shin'+e,align(S[1]-S[0],h0,an-k,hinge if 'fdir' in O else nz(hinge*.75+Rf@h0*.25)),k)
        s.put('foot'+e,Rf,an);t=O.get('toes',0);s.child('toe'+e,Rf@rot([np.cos(.38),sg*np.sin(.38),0],np.radians(-t))@Rf.T)
        # arm: wrist target + where the elbow points, or directions of upper arm and forearm
        h=s.p['arm'+e];U,Fo,H=r['arm'+e],r['fore'+e],r['hand'+e]
        if 'ua' in O: k=h+L('arm'+e)*nz(w(O['ua']));wr=k+L('fore'+e)*nz(w(O['fa']))
        else: k,wr=ik(h,w(O['wrist']),L('arm'+e),L('fore'+e),w(O['elbow']))
        a0=nz(np.cross(U[1]-U[0],Fo[1]-Fo[0]));a1=nz(np.cross(k-h,wr-k))
        s.put('arm'+e,align(U[1]-U[0],a0,k-h,a1),h);RF=align(Fo[1]-Fo[0],a0,wr-k,a1);s.put('fore'+e,RF,k)
        # hand: rest direction / palm normal
        d0=H[1]-H[0];ac=r['index0'+e][0]-r['little0'+e][0];n0=nz(np.cross(ac,d0));n0=n0 if n0[1]<0 else -n0
        hd=w(O['hdir']) if 'hdir' in O else wr-k;hd=nz(hd);pa=w(O['palm']);pa=nz(pa-np.dot(pa,hd)*hd)
        RH=align(d0,n0,hd,pa);s.put('hand'+e,RH,wr)
        q=RH@RF.T;ax=nz(wr-k);tr=np.array([q[2,1]-q[1,2],q[0,2]-q[2,0],q[1,0]-q[0,1]]);w4=np.sqrt(max(0,1+np.trace(q)))/2
        ang=2*np.arctan2(tr@ax/(4*max(w4,1e-6)),w4);lo=-1.5*np.pi if sg<0 else -.5*np.pi;ang=(ang-lo)%(2*np.pi)+lo;s.tw=getattr(s,'tw',{});s.tw[e]=round(float(np.degrees(ang)))
        s.put('twist'+e,rot(ax,ang)@RF,k)
        if O.get('hold'): s.held.append((wr+hd*.088+pa*.030,np.cross(hd,pa)))
        hx=RH@nz(np.cross(d0,n0))         # curl axis: fingers go to the palm
        for f in('index','middle','ring','little'):
            for j in range(3):s.child(f'{f}{j}'+e,rot(hx,np.radians(O['curl'][j])))
        for j in range(3):s.child(f'thumb{j}'+e,rot(RH@nz(np.array(O['thumb'][:3])*[sg,1,1]),np.radians(O['thumb'][3]*[1,.4,.4][j])))
    return s
def quat(R):
    t=np.trace(R);
    if t>0: S=np.sqrt(t+1)*2;return np.array([S/4,(R[2,1]-R[1,2])/S,(R[0,2]-R[2,0])/S,(R[1,0]-R[0,1])/S])
    i=int(np.argmax(np.diag(R)));j,k=(i+1)%3,(i+2)%3;S=np.sqrt(1+R[i,i]-R[j,j]-R[k,k])*2;q=np.zeros(4);q[0]=(R[k,j]-R[j,k])/S;q[1+i]=S/4;q[1+j]=(R[j,i]+R[i,j])/S;q[1+k]=(R[k,i]+R[i,k])/S;return q
def qm(a,b):
    aw,av=a[0],a[1:];bw,bv=b[0],b[1:];return np.r_[aw*bw-av@bv,aw*bv+bw*av+np.cross(av,bv)]
def load():
    z=np.load('w/prep.npz');M={k:z[k] for k in z.files};E=M['E'];n=len(M['V'])
    A=sp.coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),(n,n)).tocsr();L=(sp.diags(1/A.sum(1).A1)@A).tocsr()
    M['L']=.5*sp.identity(n,format='csr')+.5*L;return M
def nrm(X,F):
    N=np.zeros_like(X);c=np.cross(X[F[:,1]]-X[F[:,0]],X[F[:,2]]-X[F[:,0]])
    for q in range(3):
        for r in range(3):N[:,r]+=np.bincount(F[:,q],c[:,r],len(X))
    return N/np.maximum(np.linalg.norm(N,axis=1),1e-12)[:,None]
def skin(s,V,W,names):
    q0=[];qd=[];par={b:rig[b][2] for b in rig}
    done={}
    for b in names:
        o=b.replace('twist','fore');R=s.R[b];q=quat(R);t=s.p[b]-R@rig[o][0]
        up='fore'+b[-2:] if b.startswith('twist') else rig[o][2]
        while up and up not in done: up=rig[up][2]
        ref=done[up] if up else np.array([1.,0,0,0])
        if q@ref<0:q=-q
        done[b]=q;q0.append(q);qd.append(.5*qm(np.r_[0,t],q))
    a=W@np.array(q0);b=W@np.array(qd);l=np.linalg.norm(a,axis=1)[:,None];a/=l;b/=l
    w,v=a[:,:1],a[:,1:];r=V+2*np.cross(v,np.cross(v,V)+w*V);t=2*(w*b[:,1:]-b[:,:1]*v+np.cross(v,b[:,1:]));return r+t,a
def deform(M,s,it=90):
    V,W=M['V'],M['W'].astype(float);X,a=skin(s,V,W,list(M['names']));L=M['L']
    nm=list(M['names']);raised={}
    for e,sg in(('.r',-1),('.l',1)):      # raised arm: the armpit folds in towards the joint instead of swinging outwards
        k=rig['arm'+e];up=np.clip((nz(s.R['arm'+e]@(np.array(k[1])-k[0]))@s.R['chest'][:,2]-.05)/.7,0,1);raised[e]=up=up*up*(3-2*up)
        if up>0:
            f=up*.66*np.clip((1.36-V[:,2])/.07,0,1)*np.clip((V[:,0]*sg-.07)/.05,0,1);on=np.flatnonzero(f>.001);Z=np.zeros((len(on),3))
            for j,b in enumerate(nm):
                g=W[on,j];o=b.replace('twist','fore')
                if len(on) and g.max()>1e-4: Z+=g[:,None]*((V[on]-rig[o][0])@s.R[b].T+s.p[b])
            X[on]+=(Z-X[on])*f[on][:,None]
    # delta mush; fingers and head stay as they are
    free=1-np.clip(W[:,[i for i,b in enumerate(nm) if re.match('thumb|index|middle|ring|little|hand|head|toe',b)]].sum(1)*1.3,0,1)
    S0,S1=V.copy(),X.copy()
    for k in range(it):S0=L@S0;S1=L@S1
    d=V-S0;N0,N1=nrm(S0,M['F']),nrm(S1,M['F'])
    # rotate delta by the blended bone rotation, then correct the normal
    w,v=a[:,:1],a[:,1:];ro=lambda x:x+2*np.cross(v,np.cross(v,x)+w*x)
    n=ro(N0);c=np.cross(n,N1);co=(n*N1).sum(1)[:,None];dd=ro(d);dd=dd*co+np.cross(c,dd)+c*(c*dd).sum(1)[:,None]/np.maximum(1+co,.05)
    Y=S1+dd;Y=X+(Y-X)*free[:,None]
    for e,sg in(('.r',-1),('.l',1)):      # raised arm: no folds in the stretched armpit
        up=raised[e]
        if up>0:
            x=V[:,0]*sg;m=np.exp(-((x-.172)/.05)**2-(V[:,1]-.02)**2/.10**2-((V[:,2]-1.25)/.11)**2);m=np.clip(m*2.2*np.clip((.225-x)/.03,0,1),0,1)
            on=np.flatnonzero((m>.01)&(x>0));Lo=L[on];m=(m[on]*up)[:,None]
            for q in range(150):Y[on]+=(Lo@Y-Y[on])*m
    c=np.clip(M['cloth']*1.0,0,1)[:,None];R=Y.copy()      # cloth is stretched over the body: no dents
    on=np.flatnonzero(c[:,0]>.001);Lc=L[on]
    for k in range(160):R[on]=Lc@R
    R2=R.copy()
    for k in range(900):R2[on]=Lc@R2
    n=nrm(R2,M['F']);up=np.clip(((R2-R)*n).sum(1),0,.03)
    for k in range(20):up=L@up
    R=R+n*up[:,None]
    for k in range(20):R[on]=Lc@R
    n=nrm(R,M['F']);lost=np.clip(((Y-R)*n).sum(1),0,.004)
    return Y+(R+n*lost[:,None]-Y)*c
# world: X = figure's left, -Y = forward, Z up, metres
grip=dict(hdir=[-.18,-.90,.38],palm=[-.35,.2,.9],curl=[22,30,20],thumb=[0,0,1,0],elbow=[.35,.25,-1],clav=[8,0])
def goblet(bell): return dict(grip,bells=[(bell,[0,0,1])],wrist=[.058,bell[1]+.085,bell[2]+.045])
POSES={'goblet-squat':[
 dict(goblet([0,-.205,1.215]),hip=[0,.02,.853],pelvis=0,spine=[0,0,0],neck=[0,0],ankle=[.150,.035,.066],knee=[.25,-1,0],toe=8),
 dict(goblet([0,-.258,.640]),hip=[0,.215,.392],pelvis=29,spine=[2,2,-3],neck=[-12,-13],ankle=[.165,.035,.066],knee=[.62,-1,.1],toe=12)]}

stand=dict(hip=[0,.02,.855],pelvis=0,spine=[0,0,0],neck=[0,0],ankle=[.10,.035,.066],knee=[.15,-1,0],toe=3,clav=[0,0])
fist=dict(curl=[58,72,45],thumb=[0,0,1,0]);flat=dict(curl=[-14,-12,-6],thumb=[0,0,1,0])
hang=dict(fist,hold=1,ua=[.17,.10,-1],fa=[.10,-.10,-1],palm=[-1,0,0])
rack=dict(fist,hold=1,ua=[.24,-.42,-.88],fa=[.02,.07,1],hdir=[.02,.12,1],palm=[-1,0,0],clav=[4,0])
low=dict(hip=[0,.215,.392],pelvis=27,spine=[2,2,-3],neck=[-11,-12],ankle=[.165,.035,.066],knee=[.62,-1,.1],toe=12)
wide=dict(stand,ankle=[.15,.035,.066],knee=[.25,-1,0],toe=8,hip=[0,.02,.850])
supine=dict(hip=[0,-.25,.105],pelvis=-90,spine=[0,0,0],neck=[4,4],clav=[0,0],mat=1,ankle=[.13,-.62,.066],knee=[.1,0,1],toe=5)
toes=dict(fdir=[0,-.22,-1],fup=[0,-1,.22],toes=62)
def prone(slope,ankle_y=.80,ankle_z=.128):     # straight body from ankles to shoulders
    a=np.radians(slope);return dict(toes,hip=[0,ankle_y-.795*np.cos(a),ankle_z+.795*np.sin(a)],pelvis=90-slope,ankle=[.07,ankle_y,ankle_z],knee=[0,0,-1],mat=1,clav=[0,0])
u=lambda a:np.radians(a)
POSES.update({
 'hammer-curl':[dict(stand,**hang),dict(stand,**dict(hang,ua=[.15,.02,-1],fa=[.05,-.66,.76]))],
 'romanian-deadlift':[dict(stand,**hang),dict(stand,**dict(hang,ua=[.12,.24,-1],fa=[.07,.15,-1],hip=[0,.215,.775],pelvis=66,spine=[4,2,0],neck=[-14,-14],knee=[.12,-1,0]))],
 'bent-over-row':[dict(stand,**dict(hang,ua=[.12,-.02,-1],fa=[.06,-.10,-1],hip=[0,.185,.780],pelvis=50,spine=[4,2,0],neck=[-12,-12])),
                  dict(stand,**dict(hang,ua=[.28,.94,.08],fa=[.02,-.20,-1],hip=[0,.185,.780],pelvis=50,spine=[4,2,0],neck=[-12,-12],clav=[-10,0]))],
 'front-squat':[dict(wide,**rack),dict(low,**dict(rack,ua=[.24,-.42,-.88],fa=[.02,.03,1]))],
 'squat-to-press':[dict(low,**dict(rack,ua=[.24,-.42,-.88],fa=[.02,.03,1])),dict(wide,**rack),dict(wide,**dict(rack,ua=[.20,-.13,1],fa=[-.03,.07,1],hdir=[0,.05,1],clav=[0,33]))],
 'reverse-lunge':[dict(stand,**dict(hang,L=dict(ankle=[.09,.035,.066],fdir=[.10,-1,0],fup=[0,0,1],toes=0,knee=[.05,-1,0]))),
                  dict(stand,**dict(hang,ua=[.17,.02,-1],hip=[0,.375,.492],pelvis=9,ankle=[.09,.035,.066],knee=[.08,-1,0],
                       L=dict(ankle=[.09,.785,.128],fdir=[.02,-.25,-1],fup=[0,-1,.25],toes=62,knee=[0,-.55,-1])))],
 'floor-press':[dict(supine,**dict(fist,hold=1,ua=[.72,-.68,-.13],fa=[-.03,.02,1],palm=[0,-1,0])),dict(supine,**dict(fist,hold=1,ua=[.22,-.10,1],fa=[-.06,.04,1],palm=[0,-1,0]))],
 'triceps-extension':[dict(supine,**dict(fist,hold=1,ua=[.10,.08,1],fa=[.02,.22,1],palm=[-1,0,0])),dict(supine,**dict(fist,hold=1,ua=[.10,.14,1],fa=[.04,1,-.12],palm=[-1,0,0]))],
 'floor-bridge':[dict(supine,**dict(flat,anchor='mid',at=[0,.27,.10],ankle=[.13,-.60,.066],curl=[14,20,12],wrist=[.205,-.08,.274],elbow=[.6,.3,-1],hdir=[-.05,-1,.08],palm=[-1,0,0],bells=[([0,-.165,.284],[1,0,0])])),
                 dict(supine,**dict(flat,anchor='mid',at=[0,.27,.10],ankle=[.13,-.60,.066],curl=[14,20,12],hip=[0,-.215,.288],pelvis=-113,spine=[1,2,3],neck=[10,10],wrist=[.205,-.055,.398],elbow=[.6,.3,-1],hdir=[-.05,-1,.20],palm=[-1,0,0],bells=[([0,-.140,.423],[1,0,0])]))],
 'push-up':[dict(prone(18.8),**dict(flat,spine=[0,0,0],neck=[2,2],clav=[4,0],wrist=[.21,-.44,.040],elbow=[.6,.8,.2],hdir=[.05,-1,-.05],palm=[0,0,-1])),
            dict(prone(1.5),**dict(flat,spine=[0,0,0],neck=[-2,-2],clav=[-6,0],wrist=[.21,-.44,.040],elbow=[.6,.8,.6],hdir=[.05,-1,-.05],palm=[0,0,-1]))],
 'plank':[dict(prone(8.7),**dict(fist,anchor='mid',at=[0,-.50,.325],hip=[0,0,.175],pelvis=74,spine=[0,0,0],neck=[2,2],ankle=[.07,.78,.115],ua=[.03,.02,-1],fa=[-.22,-1,0],palm=[-1,0,0])),
          dict(prone(8.7),**dict(fist,anchor='mid',at=[0,-.50,.325],spine=[0,0,0],neck=[2,2],ua=[.03,.02,-1],fa=[-.22,-1,0],palm=[-1,0,0]))],
 'one-arm-row':[dict(hip=[0,.30,.468],pelvis=74,spine=[5,4,1],neck=[0,0],clav=[0,0],mat=1,ankle=[.095,.685,.050],knee=[0,-.3,-1],fdir=[0,1,-.12],fup=[0,-.12,-1],toes=-12,palm=[0,0,-1],**{k:v for k,v in flat.items()},
                     wrist=[.17,-.215,.040],elbow=[.3,1,0],hdir=[.03,-1,-.05],
                     L={},R=dict(fist,hold=1,ua=a,fa=f,hdir=f,palm=[-1,0,0],clav=[c,0])) for a,f,c in(([.14,.75,-.66],[.02,-.50,-.86],0),([.22,.93,.30],[.02,-.16,-1],-12))],
 'dead-bug':[dict(supine,**dict(flat,neck=[5,5],ua=[.04,.0,1],fa=[0,.06,1],palm=[-1,0,0],ta=[.05,0,1],sa=[0,-1,.04],fdir=[0,-.12,1],fup=[0,1,.12],**o)) for o in(
     {'L':dict(ta=[.03,-1,.17],sa=[0,-1,.10]),'R':dict(ua=[.12,1,.27],fa=[.0,1,.13],clav=[0,28])},{},
     {'R':dict(ta=[.03,-1,.17],sa=[0,-1,.10]),'L':dict(ua=[.12,1,.27],fa=[.0,1,.13],clav=[0,28])})],
 'side-plank':[dict(fist,up=up,fwd=[-1,0,0],hip=[0,hy,hz],anchor='arm.l',at=[0,-.455,.325],spine=[[0,b,0]]*3,neck=[[0,-b/2,0]]*2,clav=[0,0],mat=1,toes=0,
     L=dict(ankle=[0,.80,.048],knee=[-1,0,0],fdir=[-1,0,0],fup=[0,-1,0],ua=[0,0,-1],fa=[-1,-.12,0],palm=[0,0,-1]),
     R=dict(ankle=[0,.80,.135],knee=[1,0,0],fdir=[1,0,0],fup=[0,-1,0],ua=[.02,.95,c],fa=[.10,.95,d],palm=[0,-.3,-1],curl=[5,8,5])) for up,hy,hz,b,c,d in(([0,-.966,.26],.03,.17,-12,-.50,-.62),([0,-.952,.307],.042,.33,0,-.22,-.32))],
})
def turn(a,b,t):                        # direction turns evenly
    a,b=nz(a),nz(b);w=np.arccos(np.clip(a@b,-1,1));return a if w<1e-4 else (np.sin((1-t)*w)*a+np.sin(t*w)*b)/np.sin(w)
def lerp(a,b,t):
    if isinstance(a,dict): return {k:(turn if k=='ua' else lerp)(a[k],b[k],t) if k in b else a[k] for k in a}
    if isinstance(a,(list,tuple)): return [lerp(x,y,t) for x,y in zip(a,b)]
    return a if isinstance(a,str) else a+(b-a)*t
def full(keys):                         # every key gets the same set of own side targets
    keys=[dict(k) for k in keys]
    for e in 'LR':
        names={n for k in keys for n in k.get(e,{})}
        if names:
            for k in keys: k[e]={n:k.get(e,{}).get(n,k.get(n)) for n in names}
    return keys
def at(name,t):                         # pose at t = 0..1 with a smooth start and stop
    K=full(POSES[name]);n=len(K)-1
    if name=='squat-to-press':          # drive from the squat goes straight into the press
        x=t*n;i=min(int(x),n-1);f=x-i;f=f*f*(1.6-.6*f) if i==0 else 1-(1-f)**2*(1.6-.6*(1-f))
    else: x=t*n;i=min(int(x),n-1);f=x-i;f=f*f*(3-2*f)
    p=lerp(K[i],K[i+1],f)
    if name=='reverse-lunge': p['L']['ankle'][2]+=.05*np.sin(np.pi*f)
    return p
def frame_data(M,name,t):
    p=at(name,t);s=solve(p);V=deform(M,s);low=V[:,2].min()
    V[:,2]=np.where(V[:,2]<.012,.012*np.exp(np.minimum(V[:,2]-.012,0)/.012),V[:,2]) if p.get('mat') else V[:,2]    # the floor presses the body flat
    b=[np.r_[c,u,0] for c,u in p.get('bells',[])]+[np.r_[c,u,1] for c,u in s.held]
    return V.astype('f'),np.c_[s.R['head'],s.p['head']-s.R['head']@rig['head'][0]],np.array(b).reshape(-1,7),low,s
if __name__=='__main__':      # pose.py exercise[,exercise] frames [part/parts]; 2 frames = start and end only
    import sys
    M=load();n=int(sys.argv[2]);k,m=map(int,sys.argv[3].split('/')) if len(sys.argv)>3 else (0,1)
    for name in sys.argv[1].split(','):
        out={'mat':np.array(bool(POSES[name][0].get('mat')))}
        for i in range(k,n,m):
            out[f'v{i}'],out[f'head{i}'],out[f'bells{i}'],low,s=frame_data(M,name,i/(n-1))
            if n<4: print(name,i,'low %.3f'%low,'twist',s.tw,{b:s.p[b].round(2).tolist() for b in('arm.r','fore.r','hand.r','thigh.r','shin.r','foot.r','arm.l','shin.l','foot.l')},flush=True)
        np.savez(f'w/posed-{name}-{k}.npz',**out)
