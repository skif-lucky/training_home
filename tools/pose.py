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
def solve(P):
    s=Sk()
    # pelvis: P['hip'] = middle of hip joints; +lean = forward (towards -Y)
    mid=(rig['thigh.r'][0]+rig['thigh.l'][0])/2;R=rx(P['pelvis']);s.put('pelvis',R,np.array(P['hip'])+R@(rig['pelvis'][0]-mid))
    for b,a in(('spine1',P['spine'][0]),('spine2',P['spine'][1]),('chest',P['spine'][2])): s.child(b,rx(a-0))
    s.child('neck',rx(P['neck'][0]));s.child('head',rx(P['neck'][1]))
    for i,(e,sg) in enumerate((('.r',-1),('.l',1))):
        m=np.array([-sg*-1,1,1.]) if 0 else np.array([sg,1,1.])   # targets are given for +X side
        w=lambda v:np.array(v,float)*m
        # leg
        an=w(P['ankle']);s.child('thigh'+e);h=s.p['thigh'+e];r=rig
        T,S=r['thigh'+e],r['shin'+e];l1=np.linalg.norm(T[1]-T[0]);l2=np.linalg.norm(S[1]-S[0])
        k,an=ik(h,an,l1,l2,w(P['knee']));hx=np.array([1.,0,0])
        bent=np.cross(k-h,an-k);hinge=nz(bent)*1.0 if np.linalg.norm(bent)>.02 else nz(np.cross(k-h,-w(P['knee'])))
        if hinge[0]<0:hinge=-hinge
        to=np.radians(P['toe'])*sg;Rf=rot([0,0,1],to)
        h0=nz(rot([0,0,1],sg*np.radians(P.get('kneeRest',8)))@hx)
        s.put('thigh'+e,align(T[1]-T[0],h0,k-h,hinge),h);s.put('shin'+e,align(S[1]-S[0],h0,an-k,nz(hinge*.75+Rf@h0*.25)),k)
        s.put('foot'+e,Rf,an);s.child('toe'+e)
        # arm
        s.child('clav'+e,rot([0,0,1],-sg*np.radians(P['clav'][0]))@rot([0,1,0],-sg*np.radians(P['clav'][1])));s.child('arm'+e);h=s.p['arm'+e]
        U,Fo,H=r['arm'+e],r['fore'+e],r['hand'+e];l1=np.linalg.norm(U[1]-U[0]);l2=np.linalg.norm(Fo[1]-Fo[0])
        k,wr=ik(h,w(P['wrist']),l1,l2,w(P['elbow']))
        a0=nz(np.cross(U[1]-U[0],Fo[1]-Fo[0]));a1=nz(np.cross(k-h,wr-k))
        s.put('arm'+e,align(U[1]-U[0],a0,k-h,a1),h);RF=align(Fo[1]-Fo[0],a0,wr-k,a1);s.put('fore'+e,RF,k)
        # hand: rest direction / palm normal
        d0=H[1]-H[0];ac=r['index0'+e][0]-r['little0'+e][0];n0=nz(np.cross(ac,d0));n0=n0 if n0[1]<0 else -n0
        RH=align(d0,n0,w(P['hdir']),w(P['palm']));s.put('hand'+e,RH,wr)
        q=RH@RF.T;ax=nz(wr-k);ang=0;tr=np.array([q[2,1]-q[1,2],q[0,2]-q[2,0],q[1,0]-q[0,1]]);w4=np.sqrt(max(0,1+np.trace(q)))/2
        ang=2*np.arctan2(tr@ax/(4*max(w4,1e-6)),w4);ang=(ang+np.pi)%(2*np.pi)-np.pi;s.tw=getattr(s,'tw',{});s.tw[e]=np.degrees(ang)
        s.put('twist'+e,rot(ax,ang)@RF,k)
        hx=nz(np.cross(d0,n0));hx=RH@hx     # curl axis: fingers go to the palm
        for f in('index','middle','ring','little'):
            for j in range(3):s.child(f'{f}{j}'+e,rot(hx,np.radians(P['curl'][j])))
        for j in range(3):s.child(f'thumb{j}'+e,rot(RH@nz(np.array(P['thumb'][:3])*[sg,1,1]),np.radians(P['thumb'][3]*[1,.4,.4][j])))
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
    # delta mush; fingers and head stay as they are
    nm=list(M['names']);free=1-np.clip(W[:,[i for i,b in enumerate(nm) if re.match('thumb|index|middle|ring|little|hand|head|toe',b)]].sum(1)*1.3,0,1)
    S0,S1=V.copy(),X.copy()
    for k in range(it):S0=L@S0;S1=L@S1
    d=V-S0;N0,N1=nrm(S0,M['F']),nrm(S1,M['F'])
    # rotate delta by the blended bone rotation, then correct the normal
    w,v=a[:,:1],a[:,1:];ro=lambda x:x+2*np.cross(v,np.cross(v,x)+w*x)
    n=ro(N0);c=np.cross(n,N1);co=(n*N1).sum(1)[:,None];dd=ro(d);dd=dd*co+np.cross(c,dd)+c*(c*dd).sum(1)[:,None]/np.maximum(1+co,.05)
    Y=S1+dd;Y=X+(Y-X)*free[:,None]
    c=np.clip(M['cloth']*1.0,0,1)[:,None];R=Y.copy()      # cloth is stretched over the body: no dents
    for k in range(160):R=np.where(c>.001,L@R,R)
    R2=R.copy()
    for k in range(900):R2=np.where(c>.001,L@R2,R2)
    n=nrm(R2,M['F']);up=np.clip(((R2-R)*n).sum(1),0,.03)
    for k in range(20):up=L@up
    R=R+n*up[:,None]
    for k in range(20):R=np.where(c>.001,L@R,R)
    n=nrm(R,M['F']);lost=np.clip(((Y-R)*n).sum(1),0,.004)
    return Y+(R+n*lost[:,None]-Y)*c
# world: X = figure's left, -Y = forward, Z up, metres
grip=dict(hdir=[-.18,-.90,.38],palm=[-.35,.2,.9],curl=[22,30,20],thumb=[0,0,1,0],elbow=[.35,.25,-1],clav=[8,0])
def goblet(bell): return dict(grip,bells=[(bell,[0,0,1])],wrist=[.058,bell[1]+.085,bell[2]+.045])
POSES={'goblet-squat':[
 dict(goblet([0,-.205,1.215]),hip=[0,.02,.853],pelvis=0,spine=[0,0,0],neck=[0,0],ankle=[.150,.035,.066],knee=[.25,-1,0],toe=8),
 dict(goblet([0,-.258,.640]),hip=[0,.215,.392],pelvis=29,spine=[2,2,-3],neck=[-12,-13],ankle=[.165,.035,.066],knee=[.62,-1,.1],toe=12)]}
# load zones: 1 = most loaded (red), .5 = medium (yellow), the rest is not marked
LOAD={'goblet-squat':{'Gluteus max':1,'front thigh':1,'back thigh':.5,'lower back':.5}}
def heat(M,load):
    mus=json.load(open('w/mus.json'));h=np.zeros(len(M['V']));v=M['V']
    for k,x in load.items():
        if k=='lower back': j=(v[:,2]>.93)&(v[:,2]<1.13)&(v[:,1]>.045)&(np.abs(v[:,0])<.085)
        elif 'thigh' in k:      # around the thigh bone: front and outer side / inner and back side
            H,K=rig['thigh.l'][0],rig['thigh.l'][1];t=np.clip((H[2]-v[:,2])/(H[2]-K[2]),0,1);ax=np.abs(v[:,0])-(H[0]+(K[0]-H[0])*t);ay=(H[1]+(K[1]-H[1])*t)-v[:,1]
            front=ay+.45*ax>-.012;j=(v[:,2]>.462)&(np.abs(v[:,0])<.21)&(front&(v[:,2]<.86-.5*np.clip(.10-np.abs(v[:,0]),0,1)) if 'front' in k else ~front&(v[:,2]<.80))
        else: j=np.isin(M['mid'],[i for i,m in enumerate(mus) if m[0]=='M' and re.search(k,m)])
        h[j]=np.maximum(h[j],x)
    for k in range(2200): h=M['L']@h
    return h.astype('f')
if __name__=='__main__':
    import sys
    M=load();out={'zone':heat(M,LOAD[sys.argv[1]])}
    for i,p in enumerate(POSES[sys.argv[1]]):
        s=solve(p);out[f'v{i}']=deform(M,s).astype('f');out[f'head{i}']=np.c_[s.R['head'],s.p['head']-s.R['head']@rig['head'][0]];out[f'bells{i}']=np.array([np.r_[c,u] for c,u in p['bells']]);print('Q pose',i,'twist',s.tw,{b:s.p[b].round(3).tolist() for b in('chest','head','arm.l','fore.l','hand.l','thigh.l','shin.l','foot.l')})
    np.savez('w/posed.npz',**out)
