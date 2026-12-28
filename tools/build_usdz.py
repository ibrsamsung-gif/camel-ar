# glTF -> USDZ (UsdSkel) للجمل: لقطة وقوف + مشي قصير + وقوف، بحجمه الحقيقي، مع الشرح الصوتي
import json,struct,sys,os,io,shutil,numpy as np
from PIL import Image
from pxr import Usd,UsdGeom,UsdSkel,UsdShade,Sdf,Gf,Vt,UsdMedia,UsdUtils
src,out,work=sys.argv[1:4];AUD=sys.argv[4]
b=open(src,'rb').read();n=struct.unpack('<I',b[12:16])[0];J=json.loads(b[20:20+n]);B=b[28+n:]
CT={5120:'i1',5121:'u1',5122:'i2',5123:'u2',5125:'u4',5126:'f4'};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def acc(i):
    a=J['accessors'][i];v=J['bufferViews'][a['bufferView']];d=np.dtype('<'+CT[a['componentType']]);c=NC[a['type']]
    o=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride',0)
    if st and st!=d.itemsize*c: r=np.stack([np.frombuffer(B,d,c,o+k*st) for k in range(a['count'])])
    else: r=np.frombuffer(B,d,a['count']*c,o).reshape(-1,c)
    if a.get('normalized'): r=r/np.iinfo(d).max
    return r
N=J['nodes'];par={c:i for i,x in enumerate(N) for c in x.get('children',[])}
def qm(q):
    x,y,z,w=q;return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def trs(t,r,s): m=np.eye(4);m[:3,:3]=qm(r)*np.array(s);m[:3,3]=t;return m
def local(i,pose={}):
    x=N[i];p=pose.get(i,{})
    if 'matrix' in x and not p: return np.array(x['matrix']).reshape(4,4).T
    return trs(p.get('translation',x.get('translation',[0,0,0])),p.get('rotation',x.get('rotation',[0,0,0,1])),p.get('scale',x.get('scale',[1,1,1])))
sk=J['skins'][0];jt=sk['joints'];ibm=acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1).astype(float)
order=[];js=set(jt)
def depth(i): return 0 if par.get(i) not in js else 1+depth(par[i])
order=sorted(range(len(jt)),key=lambda k:depth(jt[k]));re=np.empty(len(jt),int)
for new,old in enumerate(order): re[old]=new
def nm(i): return ''.join(c if c.isalnum() else '_' for c in N[i]['name'])
def path(i): return (path(par[i])+'/' if par.get(i) in js else '')+nm(i)
paths=[path(jt[o]) for o in order]
# جذر العالم: كل ما فوق العظام
def above(i): 
    m=np.eye(4);p=par.get(i)
    while p is not None: m=local(p)@m;p=par.get(p)
    return m
S=1.15;ROT=np.diag([-1,1,-1,1.])@np.diag([S,S,S,1])       # أمام الجمل نحو المشاهد (+Z)
rootfix=ROT@above(jt[order[0]])
clips=[]
for a in J['animations']:
    ch={}
    for c in a['channels']:
        s=a['samplers'][c['sampler']];ch.setdefault(c['target']['node'],{})[c['target']['path']]=(acc(s['input'])[:,0],acc(s['output']).astype(float))
    clips.append(ch)
def pose(ci,t):
    P={}
    for nd,d in clips[ci].items():
        P[nd]={}
        for k,(T,Vv) in d.items():
            i=np.clip(np.searchsorted(T,t)-1,0,len(T)-2) if len(T)>1 else 0
            if len(T)==1: P[nd][k]=Vv[0];continue
            f=np.clip((t-T[i])/(T[i+1]-T[i]),0,1);a,c=Vv[i],Vv[i+1]
            if k=='rotation':
                if a@c<0:c=-c
            v=a*(1-f)+c*f;P[nd][k]=v/np.linalg.norm(v) if k=='rotation' else v
    return P
def mix(p,q,f):
    if f<=0:return p
    if f>=1:return q
    R={}
    for nd in set(p)|set(q):
        R[nd]={}
        for k in ('translation','rotation','scale'):
            d={'translation':[0,0,0],'rotation':[0,0,0,1],'scale':[1,1,1]}[k];d=N[nd].get(k,d)
            a=np.array(p.get(nd,{}).get(k,d),float);c=np.array(q.get(nd,{}).get(k,d),float)
            if k=='rotation' and a@c<0:c=-c
            v=a*(1-f)+c*f;R[nd][k]=v/np.linalg.norm(v) if k=='rotation' else v
    return R
IL=4.5416665;W=1.625
L=IL*6                                                   # 27.25 ث: حلقة تبدأ وتنتهي بالوضعية نفسها، أطول من الشرح
sm=lambda x:(lambda y:y*y*(3-2*y))(np.clip(x,0,1))
def at(t):
    # وقوف 1 -> وقوف 2 -> وقوف 1
    f=sm((t-IL*2)/1.2)*(1-sm((t-IL*4)/1.2))
    return mix(pose(0,t%IL),pose(1,t%IL),f)
FPS=24;st=Usd.Stage.CreateNew(work+'/camel.usdc');UsdGeom.SetStageUpAxis(st,'Y');UsdGeom.SetStageMetersPerUnit(st,1.0)
st.SetTimeCodesPerSecond(FPS);st.SetFramesPerSecond(FPS);nf=int(round(L*FPS));st.SetStartTimeCode(0);st.SetEndTimeCode(nf)
st.SetMetadata('comment','"Camel" by eb78 (E.A.Cornell), https://sketchfab.com/3d-models/camel-99af7daa5baf450ea7b809937937e6d5, CC BY 4.0. Converted to USDZ, rescaled, clips combined.')
root=UsdSkel.Root.Define(st,'/Camel');st.SetDefaultPrim(root.GetPrim())
root.GetPrim().SetMetadata('kind','component')
skel=UsdSkel.Skeleton.Define(st,'/Camel/Skel');skel.CreateJointsAttr(paths)
M=lambda m:Gf.Matrix4d(*[float(v) for v in np.asarray(m).T.reshape(-1)])
bind=[np.linalg.inv(ibm[o]) for o in order]
# هندسة الربط في فضاء العالم النهائي: نضع كل شيء بعد ROT
mesh_nodes=[i for i,x in enumerate(N) if 'mesh' in x]
idx={jt[o]:k for k,o in enumerate(order)}
def locs(P):
    R=[]
    for k,o in enumerate(order):
        i=jt[o];m=local(i,P)
        if par.get(i) not in js: m=rootfix@m
        R.append(m)
    return R
rest=locs(pose(0,0));skel.CreateRestTransformsAttr(Vt.Matrix4dArray([M(m) for m in rest]))
skel.CreateBindTransformsAttr(Vt.Matrix4dArray([M(m) for m in bind]))
an=UsdSkel.Animation.Define(st,'/Camel/Skel/Anim');an.CreateJointsAttr(paths)
T,Rr,Sc=an.CreateTranslationsAttr(),an.CreateRotationsAttr(),an.CreateScalesAttr()
NK=[next(k for k,o in enumerate(order) if N[jt[o]]['name'].startswith(n)) for n in ('Neck.001','Neck.002','Neck.003','Neck.004','Neck.005','Neck.006','Head_0')]
NOSE=next(k for k,o in enumerate(order) if N[jt[o]]['name'].startswith('UpperNose.002_L'))
JP=[idx.get(par.get(jt[o]),-1) for o in order]
def raise_neck(A,t):
    G=[]
    for k,m in enumerate(A): G.append(G[JP[k]]@m if JP[k]>=0 else m)
    d=G[NK[-1]][:3,3]-G[NK[0]][:3,3];el=np.arctan2(d[1],np.hypot(d[0],d[2]));lift=max(0,.50-el)
    yaw=.42*np.sin(2*np.pi*t/L*2)
    def rx(a): c,s_=np.cos(a),np.sin(a);return np.array([[1,0,0],[0,c,-s_],[0,s_,c]])
    def ry(a): c,s_=np.cos(a),np.sin(a);return np.array([[c,0,s_],[0,1,0],[-s_,0,c]])
    A=[m.copy() for m in A]
    for i,k in enumerate(NK):
        # الدوران حول محاور العالم داخل فضاء الأب
        P=np.eye(4) if JP[k]<0 else None
        if P is None:
            ch=[];j=JP[k]
            while j>=0: ch.append(j);j=JP[j]
            P=np.eye(4)
            for j in reversed(ch): P=P@A[j]
        R=ry(yaw/7)
        if i<3: R=rx(-lift*.62)@R
        if i==6:
            def W(j):
                c=[]
                while j>=0: c.append(j);j=JP[j]
                M_=np.eye(4)
                for j in reversed(c): M_=M_@A[j]
                return M_[:3,3]
            f=W(NOSE)-W(k);R=rx(np.arctan2(f[1],f[2])+.38)@R
        U,_,Vt_=np.linalg.svd(P[:3,:3]);Q=U@Vt_
        A[k][:3,:3]=Q.T@R@Q@A[k][:3,:3]
    return A
def quat(m):
    q=Gf.Matrix3d(*[float(v) for v in m.T.reshape(-1)]).ExtractRotation().GetQuat();return Gf.Quatf(q)
prev=None
for f in range(nf+1):
    A=raise_neck(locs(at(f/FPS if f<nf else 0)),f/FPS);t=[];r=[];s=[]
    for k,m in enumerate(A):
        sc=np.linalg.norm(m[:3,:3],axis=0);t.append(Gf.Vec3f(*map(float,m[:3,3])));s.append(Gf.Vec3h(*map(float,sc)));q=quat(m[:3,:3]/sc)
        if prev and Gf.Dot(prev[k].GetNormalized(),q)<0:q=Gf.Quatf(-q.GetReal(),-q.GetImaginary())
        r.append(q)
    prev=r;T.Set(Vt.Vec3fArray(t),f);Rr.Set(Vt.QuatfArray(r),f);Sc.Set(Vt.Vec3hArray(s),f)
UsdSkel.BindingAPI.Apply(skel.GetPrim()).CreateAnimationSourceRel().SetTargets([an.GetPath()])
# الخامات
os.makedirs(work+'/tex',exist_ok=True)
def img(i,chan=None,name=None):
    v=J['bufferViews'][J['images'][i]['bufferView']];im=Image.open(io.BytesIO(B[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]))
    if chan is not None: im=im.convert('RGB').getchannel(chan)
    p=f'tex/{name}.'+('png' if im.mode=='RGBA' and chan is None and name.endswith('hair') else 'jpg')
    if p.endswith('jpg'): (im if chan is not None else im.convert('RGB')).save(work+'/'+p,quality=92)
    else: im.save(work+'/'+p)
    return p
def mat(k):
    m=J['materials'][k];p='/Camel/Mat/'+m['name'];mt=UsdShade.Material.Define(st,p);sh=UsdShade.Shader.Define(st,p+'/S');sh.CreateIdAttr('UsdPreviewSurface')
    pr=UsdShade.Shader.Define(st,p+'/UV');pr.CreateIdAttr('UsdPrimvarReader_float2');pr.CreateInput('varname',Sdf.ValueTypeNames.String).Set('st');uv=pr.CreateOutput('result',Sdf.ValueTypeNames.Float2)
    tx=lambda t:J['textures'][t['index']].get('source',J['textures'][t['index']].get('extensions',{}).get('EXT_texture_webp',{}).get('source'))
    pb=m['pbrMetallicRoughness'];hair='Hair' in m['name'];nmn=m['name'].lower()
    def T_(name,file,cs,outs,**kw):
        t=UsdShade.Shader.Define(st,p+'/'+name);t.CreateIdAttr('UsdUVTexture');t.CreateInput('file',Sdf.ValueTypeNames.Asset).Set('./'+file);t.CreateInput('st',Sdf.ValueTypeNames.Float2).ConnectToSource(uv)
        t.CreateInput('sourceColorSpace',Sdf.ValueTypeNames.Token).Set(cs)
        for w in 'ST': t.CreateInput('wrap'+w,Sdf.ValueTypeNames.Token).Set('repeat')
        for a,v in kw.items(): t.CreateInput(a,Sdf.ValueTypeNames.Float4).Set(Gf.Vec4f(*v))
        return [t.CreateOutput(o,ty) for o,ty in outs]
    F,F3=Sdf.ValueTypeNames.Float,Sdf.ValueTypeNames.Float3
    c=T_('Color',img(tx(pb['baseColorTexture']),None,nmn),'sRGB',[('rgb',F3),('a',F)])
    sh.CreateInput('diffuseColor',Sdf.ValueTypeNames.Color3f).ConnectToSource(c[0])
    if hair: sh.CreateInput('opacity',F).ConnectToSource(c[1]);sh.CreateInput('opacityThreshold',F).Set(0.0)
    r=T_('Rough',img(tx(pb['metallicRoughnessTexture']),1,nmn+'_r'),'raw',[('r',F)]);sh.CreateInput('roughness',F).ConnectToSource(r[0]);sh.CreateInput('metallic',F).Set(0.0)
    nn=T_('Normal',img(tx(m['normalTexture']),None,nmn+'_n'),'raw',[('rgb',F3)],scale=(2,2,2,1),bias=(-1,-1,-1,0));sh.CreateInput('normal',Sdf.ValueTypeNames.Normal3f).ConnectToSource(nn[0])
    mt.CreateSurfaceOutput().ConnectToSource(sh.CreateOutput('surface',Sdf.ValueTypeNames.Token));return mt
for i in mesh_nodes:
    for q in J['meshes'][N[i]['mesh']]['primitives']:
        a=q['attributes'];mm=J['materials'][q['material']];me=UsdGeom.Mesh.Define(st,'/Camel/'+mm['name'])
        P=acc(a['POSITION']);Nn=acc(a['NORMAL']);F_=acc(q['indices'])[:,0].astype(int)
        me.CreatePointsAttr(Vt.Vec3fArray.FromNumpy(P.astype('f4').copy()));me.CreateNormalsAttr(Vt.Vec3fArray.FromNumpy(Nn.astype('f4').copy()));me.SetNormalsInterpolation('vertex')
        me.CreateFaceVertexCountsAttr([3]*(len(F_)//3));me.CreateFaceVertexIndicesAttr(F_.tolist());me.CreateSubdivisionSchemeAttr('none');me.CreateDoubleSidedAttr(bool(mm.get('doubleSided')))
        uv=acc(a['TEXCOORD_0']).astype('f4').copy();uv[:,1]=1-uv[:,1];UsdGeom.PrimvarsAPI(me).CreatePrimvar('st',Sdf.ValueTypeNames.TexCoord2fArray,'vertex').Set(Vt.Vec2fArray.FromNumpy(uv))
        bi=UsdSkel.BindingAPI.Apply(me.GetPrim());w=acc(a['WEIGHTS_0']).astype('f4');w=w/w.sum(1,keepdims=True)
        bi.CreateJointIndicesPrimvar(False,4).Set(re[acc(a['JOINTS_0']).astype(int)].reshape(-1).tolist());bi.CreateJointWeightsPrimvar(False,4).Set(w.reshape(-1).tolist())
        bi.CreateSkeletonRel().SetTargets([skel.GetPath()]);bi.CreateGeomBindTransformAttr(Gf.Matrix4d(1))
        UsdShade.MaterialBindingAPI.Apply(me.GetPrim()).Bind(mat(q['material']))
ex=Vt.Vec3fArray([Gf.Vec3f(-.6,0,-1.1),Gf.Vec3f(.6,2.4,2.0)]);root.CreateExtentAttr(ex)
for p in st.Traverse():
    if p.IsA(UsdGeom.Mesh): UsdGeom.Mesh(p).CreateExtentAttr(ex)
from PIL import ImageDraw,ImageFont
os.makedirs(work+'/audio',exist_ok=True)
AN=['intro','hump','nose','eye','mouth','body','foot','camel_1']
for n in AN: shutil.copy(AUD+'/'+n+'.mp3',work+'/audio/'+n+'.mp3')
FT=ImageFont.truetype('/tmp/work/alex.ttf',92)
try: FT.set_variation_by_axes([600])
except Exception as e: print('font',e)
def plaque(n,text,pos,h,bg,fg,yaw=0.0):
    """لوحة صغيرة بوجهين، عليها رمز سماعة واسم الجزء"""
    im=Image.new('RGB',(10,10));w=int(ImageDraw.Draw(im).textlength(text,font=FT,direction='rtl',language='ar'))+230
    im=Image.new('RGB',(w,190),bg);d=ImageDraw.Draw(im);d.text((60,95),text,font=FT,fill=fg,anchor='lm',direction='rtl',language='ar')
    x=w-125;d.polygon([(x,75),(x+22,75),(x+50,48),(x+50,142),(x+22,115),(x,115)],fill=fg)
    d.arc((x+28,62,x+80,128),-50,50,fill=fg,width=9);d.arc((x+18,40,x+105,150),-50,50,fill=fg,width=9)
    im.save(work+f'/tex/p_{n}.png');W=h*w/190
    X=UsdGeom.Xform.Define(st,'/Camel/Tap_'+n);X.AddTranslateOp().Set(Gf.Vec3d(*pos));X.AddRotateYOp().Set(yaw)
    mt=UsdShade.Material.Define(st,f'/Camel/Mat/P_{n}');sh=UsdShade.Shader.Define(st,f'/Camel/Mat/P_{n}/S');sh.CreateIdAttr('UsdPreviewSurface')
    pr=UsdShade.Shader.Define(st,f'/Camel/Mat/P_{n}/UV');pr.CreateIdAttr('UsdPrimvarReader_float2');pr.CreateInput('varname',Sdf.ValueTypeNames.String).Set('st')
    t=UsdShade.Shader.Define(st,f'/Camel/Mat/P_{n}/T');t.CreateIdAttr('UsdUVTexture');t.CreateInput('file',Sdf.ValueTypeNames.Asset).Set(f'./tex/p_{n}.png');t.CreateInput('st',Sdf.ValueTypeNames.Float2).ConnectToSource(pr.CreateOutput('result',Sdf.ValueTypeNames.Float2));t.CreateInput('sourceColorSpace',Sdf.ValueTypeNames.Token).Set('sRGB')
    o=t.CreateOutput('rgb',Sdf.ValueTypeNames.Float3);sh.CreateInput('emissiveColor',Sdf.ValueTypeNames.Color3f).ConnectToSource(o);sh.CreateInput('diffuseColor',Sdf.ValueTypeNames.Color3f).Set(Gf.Vec3f(0));sh.CreateInput('roughness',Sdf.ValueTypeNames.Float).Set(1.0)
    mt.CreateSurfaceOutput().ConnectToSource(sh.CreateOutput('surface',Sdf.ValueTypeNames.Token))
    m=UsdGeom.Mesh.Define(st,f'/Camel/Tap_{n}/Sign');a,b_=W/2,h/2;z=.006
    m.CreatePointsAttr([(-a,-b_,z),(a,-b_,z),(a,b_,z),(-a,b_,z),(a,-b_,-z),(-a,-b_,-z),(-a,b_,-z),(a,b_,-z)]);m.CreateFaceVertexCountsAttr([4,4]);m.CreateFaceVertexIndicesAttr(list(range(8)))
    m.CreateNormalsAttr([(0,0,1)]*4+[(0,0,-1)]*4);m.SetNormalsInterpolation('vertex');m.CreateSubdivisionSchemeAttr('none');m.CreateExtentAttr([(-a,-b_,-z),(a,b_,z)])
    UsdGeom.PrimvarsAPI(m).CreatePrimvar('st',Sdf.ValueTypeNames.TexCoord2fArray,'vertex').Set([(0,0),(1,0),(1,1),(0,1)]*2);UsdShade.MaterialBindingAPI.Apply(m.GetPrim()).Bind(mt)
    return X.GetPath()
CR,NI,RE=(255,243,223),(43,20,32),(184,50,42)
SG={'intro':plaque('intro','المس لسماع الشرح',(.85,.8,1.25),.14,RE,(255,255,255),35),
'hump':plaque('hump','السنام',(0,2.48,0),.13,CR,NI,55),'eye':plaque('eye','العين',(.42,2.12,1.62),.1,CR,NI,45),
'nose':plaque('nose','الأنف',(.42,1.98,1.72),.1,CR,NI,45),'mouth':plaque('mouth','الفم',(.42,1.84,1.78),.1,CR,NI,45),
'body':plaque('body','حرارة الجسم',(.55,1.35,-.25),.12,CR,NI,75),'foot':plaque('foot','الخُفّ',(.42,.2,1.02),.11,CR,NI,45)}
# لمسة على اللوحة = إيقاف المقاطع الأخرى وتشغيل مقطعها. لا تشغيل تلقائي لأنه غير موثوق في iOS
from pxr import Sdf as _S
def prim(p,ty): return st.DefinePrim(p,ty)
def aud(p,target,f,ty):
    a=prim(p,'Preliminary_Action');a.CreateAttribute('info:id',_S.ValueTypeNames.Token,False,_S.VariabilityUniform).Set('Audio');a.CreateRelationship('affectedObjects').SetTargets([target])
    a.CreateAttribute('audio',_S.ValueTypeNames.Asset,False).Set(f'./audio/{f}.mp3');a.CreateAttribute('type',_S.ValueTypeNames.Token,False).Set(ty);a.CreateAttribute('gain',_S.ValueTypeNames.Double,False).Set(1.0)
    a.CreateAttribute('auralMode',_S.ValueTypeNames.Token,False).Set('nonSpatial' if f!='camel_1' else 'spatial');a.CreateAttribute('multiplePerformOperation',_S.ValueTypeNames.Token,False).Set('allow');return a.GetPath()
prim('/Camel/Behaviors','Scope')
def behave(n,targets,f,tgt):
    p='/Camel/Behaviors/'+n;b=prim(p,'Preliminary_Behavior');t=prim(p+'/Trigger','Preliminary_Trigger');t.CreateAttribute('info:id',_S.ValueTypeNames.Token,False,_S.VariabilityUniform).Set('TapGesture');t.CreateRelationship('affectedObjects').SetTargets(targets)
    g=prim(p+'/Group','Preliminary_Action');g.CreateAttribute('info:id',_S.ValueTypeNames.Token,False,_S.VariabilityUniform).Set('Group');g.CreateAttribute('type',_S.ValueTypeNames.Token,False).Set('parallel')
    acts=[]
    if f!='camel_1': acts=[aud(f'{p}/Group/Stop_{o}',SG[o],o,'stop') for o in SG if o!=f]
    acts.append(aud(p+'/Group/Play',tgt,f,'play'));g.CreateRelationship('actions').SetTargets(acts)
    b.CreateRelationship('triggers').SetTargets([t.GetPath()]);b.CreateRelationship('actions').SetTargets([g.GetPath()]);b.CreateAttribute('exclusive',_S.ValueTypeNames.Bool,False,_S.VariabilityUniform).Set(False)
for n,p in SG.items(): behave('B_'+n,[p],n,p)
behave('B_groan',['/Camel/Camel','/Camel/Camel_Coat'],'camel_1','/Camel/Camel')
st.Save()
os.chdir(work);print(UsdUtils.CreateNewARKitUsdzPackage('camel.usdc',out))
s2=Usd.Stage.Open(out);c=UsdSkel.Cache();c.Populate(UsdSkel.Root(s2.GetPrimAtPath('/Camel')),Usd.PrimDefaultPredicate)
for name in ['Camel','Camel_Coat','CamelHair']:
    pr=s2.GetPrimAtPath('/Camel/'+name)
    for t in (0,300):
        sq=c.GetSkelQuery(UsdSkel.Skeleton(s2.GetPrimAtPath('/Camel/Skel')));X=sq.ComputeSkinningTransforms(t);q=c.GetSkinningQuery(pr);pts=Vt.Vec3fArray(UsdGeom.Mesh(pr).GetPointsAttr().Get());q.ComputeSkinnedPoints(X,pts,t);v=np.array(pts);print(name,t,v.min(0).round(2),v.max(0).round(2))
