import bpy,bmesh,math,numpy as np,sys
from mathutils import Vector,Matrix
bpy.ops.wm.open_mainfile(filepath='/tmp/work/ch/b.blend')
ch=bpy.data.objects['Chameleon'];br=bpy.data.objects['Branch'];arm=bpy.data.objects['Rig'];sc=bpy.context.scene
d=np.load('/tmp/work/ch/w.npz');X=d['X'].copy();OV=d['OV'];names=list(d['names']);t=np.array(sc['T']).reshape(4,4);T=Matrix(t.tolist())
ss=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
ax=np.array([-.944,-.33]);lat=np.array([-.33,.944])        # محور الرأس وجانبه
EL=np.array([5.,-57.8,50.6]);
# العين اليمنى: أبعد نقطة على الجهة الأخرى
k=OV[:,:2]@lat;near=(np.abs(OV[:,2]-50.6)<1.5)&(np.abs(OV[:,:2]@ax-EL[:2]@ax)<1.5)
print('lat range',k[near].min(),k[near].max(),'L',EL[:2]@lat)
off=EL[:2]@lat-k[near].min();kr=k[near].max()-off;ER=np.array([*(EL[:2]@ax*ax+kr*lat),50.6]);print('ER',ER)
cols={n:X[:,i] for i,n in enumerate(names)}
for n,c in (('eye_L',EL),('eye_R',ER)):
    w=1-ss(5.7,6.9,np.linalg.norm(OV-c,axis=1));print(n,(w>.5).sum())
    for q in cols:cols[q]=cols[q]*(1-w)
    cols[n]=w
# خط الشفاه، والفك تحته
u=OV[:,:2]@ax;u0=np.array([18,-42.7])@ax      # الموضع على محور الرأس: يزداد نحو الأنف
s=u-u0;print('snout s',s.max())
def lip(s):return np.interp(s,[-6,-2,8,16,24,30,34],[40.2,41.3,42.6,42.9,42.4,41.7,41.4])
hd=cols['head'];
def jw(s,z):return ss(-3,7,s)*(z<lip(s))
J=np.where(OV[:,2]<lip(s),ss(-3,6,s),0)*np.minimum(1,hd*4)
for q in cols:cols[q]=cols[q]*(1-J)
cols['jaw']=J
bpy.context.view_layer.objects.active=arm;bpy.ops.object.mode_set(mode='EDIT');E=arm.data.edit_bones
def nb(n,a,b,p):
    e=E.new(n);e.head=T@Vector(a);e.tail=T@Vector(b);e.parent=E[p]
nb('eye_L',EL,EL+np.array([*(-lat*6),0]),'head');nb('eye_R',ER,ER+np.array([*(lat*6),0]),'head')
nb('jaw',(*(np.array([18,-42.7])),42),(-12,-52.8,40),'head');nb('mouth',(-9,-51.7,41.8),(-14,-53.4,41.8),'head')
bpy.ops.object.mode_set(mode='OBJECT')
ch.vertex_groups.clear()
g={n:ch.vertex_groups.new(name=n) for n in cols}
for n,w in cols.items():
    for i in np.nonzero(w>.004)[0]:g[n].add([int(i)],float(w[i]),'REPLACE')
# قص خط الشفاه وتبطين الفم
bm=bmesh.new();bm.from_mesh(ch.data);bm.faces.ensure_lookup_table();inv=T.inverted()
dl=bm.verts.layers.deform.verify();ji=g['jaw'].index;hi=g['head'].index
def P(v):return inv@v
isJ={}
for f in bm.faces:
    c=P(f.calc_center_median());sv=(np.array([c.x,c.y])@ax)-u0;isJ[f]=(c.z<lip(sv)) and sv>1.5 and (c.z>30)
cut=[e for e in bm.edges if len(e.link_faces)==2 and isJ[e.link_faces[0]]!=isJ[e.link_faces[1]]]
def lipedge(e):
    c=P((e.verts[0].co+e.verts[1].co)/2);sv=(np.array([c.x,c.y])@ax)-u0;return sv>1.6 and abs(c.z-lip(sv))<2.2
cut=[e for e in cut if lipedge(e)];print('cut edges',len(cut))
r=bmesh.ops.split_edges(bm,edges=cut)
bm.verts.ensure_lookup_table();bm.faces.ensure_lookup_table()
# كل رأس على الحافة: فك أو رأس حسب وجوهه
B=[e for e in bm.edges if len(e.link_faces)==1 and lipedge(e)];print('boundary',len(B))
up=[e for e in B if not isJ.get(e.link_faces[0],False)];lo=[e for e in B if isJ.get(e.link_faces[0],False)]
def sv(v):
    c=P(v.co);return (np.array([c.x,c.y])@ax)-u0
for es,low in((up,False),(lo,True)):
    for v in {v for e in es for v in e.verts}:
        a=float(ss(-3,6,sv(v))) if low else 0.
        v[dl].clear();
        if a>0:v[dl][ji]=a
        if a<1:v[dl][hi]=1-a
pink=bpy.data.materials.new('Mouth');ch.data.materials.append(pink);mi=len(ch.data.materials)-1;uv=bm.loops.layers.uv.verify()
C=np.array([4*ax[0],4*ax[1]])+np.array([18,-42.7])
for es,low in((up,False),(lo,True)):
    cp=T@Vector((C[0],C[1],float(lip(4))));cv=bm.verts.new(cp)
    cv[dl][ji]=.5;cv[dl][hi]=.5
    dup={}
    for e in es:
        vs=[]
        for v in e.verts:
            if v not in dup:
                q=bm.verts.new(v.co+(cp-v.co).normalized()*.25);dup[v]=q
                for a,b in v[dl].items():q[dl][a]=b
            vs.append(dup[v])
        f=bm.faces.new((vs[0],vs[1],cv));f.material_index=mi;f.normal_update()
        if (f.normal.z<0)!=(not low):f.normal_flip()
        f2=bm.faces.new((e.verts[0],e.verts[1],vs[1],vs[0]));f2.material_index=mi
bm.to_mesh(ch.data);bm.free()
for m in list(ch.modifiers):ch.modifiers.remove(m)
ch.modifiers.new('Armature','ARMATURE').object=arm;ch.parent=arm
for f in ch.data.polygons:f.use_smooth=True
# المواد
from PIL import Image
S='/tmp/work/sk/chameleon/s/chameleon/';O='/tmp/work/ch/'
h=np.asarray(Image.open(S+'Bumpham5.jpg').convert('L')).astype(np.float32)/255
gx=np.roll(h,-1,1)-np.roll(h,1,1);gy=np.roll(h,-1,0)-np.roll(h,1,0);k=3.2;n=np.dstack([-gx*k,gy*k,np.ones_like(h)]);n/=np.linalg.norm(n,axis=2,keepdims=True)
Image.fromarray(((n*.5+.5)*255).astype(np.uint8)).save(O+'normal.png')
rf=np.asarray(Image.open(S+'Reflham5.jpg').convert('L')).astype(np.float32)/255;print('refl',rf.mean(),rf.std())
ro=np.clip(.78-.35*(rf-rf.mean())/max(rf.std(),.01)*.4,.35,1);Image.fromarray(np.dstack([np.ones_like(ro)*255,ro*255,np.zeros_like(ro)]).astype(np.uint8)).save(O+'orm.png')
w=Image.open(S+'BarkDecidious.jpg').convert('RGB');w.save(O+'bark.png');hb=np.asarray(w.convert('L')).astype(np.float32)/255
gx=np.roll(hb,-1,1)-np.roll(hb,1,1);gy=np.roll(hb,-1,0)-np.roll(hb,1,0);n=np.dstack([-gx*3,gy*3,np.ones_like(hb)]);n/=np.linalg.norm(n,axis=2,keepdims=True);Image.fromarray(((n*.5+.5)*255).astype(np.uint8)).save(O+'barkn.png')
def mk(m,col=None,tex=None,nor=None,orm=None,rough=.7):
    m.use_nodes=True;nt=m.node_tree;nt.nodes.clear();o=nt.nodes.new('ShaderNodeOutputMaterial');b=nt.nodes.new('ShaderNodeBsdfPrincipled');nt.links.new(b.outputs[0],o.inputs[0]);b.inputs['Roughness'].default_value=rough
    def im(f,data):
        q=nt.nodes.new('ShaderNodeTexImage');q.image=bpy.data.images.load(f)
        if data:q.image.colorspace_settings.name='Non-Color'
        return q
    if col:b.inputs[0].default_value=(*col,1)
    if tex:nt.links.new(im(tex,0).outputs[0],b.inputs[0])
    if nor:
        q=nt.nodes.new('ShaderNodeNormalMap');nt.links.new(im(nor,1).outputs[0],q.inputs['Color']);nt.links.new(q.outputs[0],b.inputs['Normal'])
    if orm:
        q=nt.nodes.new('ShaderNodeSeparateColor');nt.links.new(im(orm,1).outputs[0],q.inputs[0]);nt.links.new(q.outputs[1],b.inputs['Roughness'])
sk=ch.material_slots[0].material;sk.name='Skin';mk(sk,tex=S+'DIFFham5.jpg',nor=O+'normal.png',orm=O+'orm.png')
sp=ch.material_slots[1].material;sp.name='Spines';mk(sp,col=(.55,.6,.33),rough=.6);mk(pink,col=(.42,.1,.1),rough=.35)
ba=bpy.data.materials.new('Bark');mk(ba,tex=O+'bark.png',nor=O+'barkn.png',rough=.95);en=bpy.data.materials.new('WoodEnd');mk(en,tex=S+'WoodEnd.jpg',rough=.9)
print([(s.material.name,int(c)) for s,c in zip(br.material_slots,np.bincount([p.material_index for p in br.data.polygons],minlength=4))])
for i,s in enumerate(br.material_slots):s.material=ba
bpy.ops.wm.save_as_mainfile(filepath='/tmp/work/ch/c.blend')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath='/tmp/work/ch/ch.glb',export_format='GLB',export_animations=False,export_yup=True,export_image_format='AUTO')

import json
from mathutils.bvhtree import BVHTree
b=bmesh.new();b.from_mesh(ch.data);BV=BVHTree.FromBMesh(b)
G=lambda v:[round(v.x,1),round(v.z,1),round(-v.y,1)]
def surf(x,z,side):
    o=T@Vector((x,-150*side,z));d=(T.to_3x3()@Vector((0,side,0))).normalized();h=BV.ray_cast(o,d);return G(h[0]) if h[0] else None
R={}
for n,(x,z) in dict(eye=(4,50.7),c1=(9,86),c2=(12,77),c3=(15,68),c4=(17,58),c5=(14.5,47),c6=(11,43.6),flank=(58,62),hand=(50,31),foot=(63,30),chin=(-3,41.8),tail=(103,14),casque=(9,80)).items():R[n]=[surf(x,z,1),surf(x,z,-1)]
for n in ('eye_L','eye_R','mouth','head','jaw','tail1','tail3','tail5','tail7','tail9','hand_L','hand_R','foot_L','foot_R','spine','chest','pelvis'):R['b_'+n]=G(arm.data.bones[n].head_local)
print('JSON',json.dumps(R))
