import bpy,bmesh,math,numpy as np
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
bpy.ops.wm.open_mainfile(filepath='/tmp/work/ch/a.blend')
ch=bpy.data.objects['Chameleon'];br=bpy.data.objects['Branch']
ang=math.atan2(-37,-106);R=Matrix.Rotation(math.pi-ang,4,'Z')      # الرأس نحو -X تمامًا
O=Vector((45,-33.6,0))
bz=min((br.matrix_world@v.co).z for v in br.data.vertices)*1000
M0=Matrix.Translation(Vector((0,0,-bz)))@R@Matrix.Translation(-O)@Matrix.Scale(1000,4)
for o in (ch,br):
    M=M0@o.matrix_world;o.parent=None;o.matrix_world=Matrix.Identity(4);o.data.transform(M)
    if M.determinant()<0:o.data.flip_normals()
T=Matrix.Translation(Vector((0,0,-bz)))@R@Matrix.Translation(-O)
# نقاط الهيكل بإحداثيات الملف الأصلي (مم)، وy من منتصف الجسم
inv=T.inverted();bm=bmesh.new();bm.from_mesh(ch.data);bm.transform(inv);B=BVHTree.FromBMesh(bm);bm.free()
def ymid(x,z,side=0):
    def ray(s):
        o=Vector((x,-150*s,z));d=Vector((0,s,0));r=[]
        for _ in range(12):
            h=B.ray_cast(o,d)
            if h[0] is None:break
            r.append(h[0].y);o=h[0]+d*.02
        return r
    a=ray(1)
    if not a:return None
    if side==0:return (a[0]+a[-1])/2
    a=a if side>0 else ray(-1)
    return (a[0]+a[1])/2 if len(a)>1 else a[0]
P={}
def p(n,x,z,y=None,side=0):P[n]=Vector((x,ymid(x,z,side) if y is None else y,z));print(n,[round(c,1) for c in P[n]])
p('pel',82,49);p('sp1',66,57);p('sp2',48,60,-32);p('chest',33,59,-36.5);p('neck',24,57);p('head',18,54);p('snout',-13,43)
for n,x,z,y in [('t0',90,45,None),('t1',98,30,None),('t2',104,17,None),('t3',102,4,None),('t4',95,-6,None),('t5',84,-13,None),('t6',73,-10,None),('t7',66,-1,None),('t8',68,9,None),('t9',77,12,None),('t10',84,6,None),('t11',81,-2,None)]:p(n,x,z,y)
p('shL',32,51,-42);p('elL',49,54,side=1);p('wrL',50,34,side=1);p('haL',50,25,-48)
p('hiL',82,45,-30);p('knL',75,52,side=1);p('anL',63,34,side=1);p('foL',62,25,-41.5)
p('shR',24,51,-29);p('elR',37,56,side=-1);p('wrR',39,37,side=-1);p('haR',37,25,-17)
p('hiR',78,45,-22);p('knR',66,53,side=-1);p('anR',52,33,side=-1);p('foR',50,23,-14)
W={k:T@v for k,v in P.items()}
ad=bpy.data.armatures.new('Rig');arm=bpy.data.objects.new('Rig',ad);bpy.context.scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active=arm;bpy.ops.object.mode_set(mode='EDIT');E=ad.edit_bones
def bone(n,a,b,par=None,deform=True):
    e=E.new(n);e.head=W[a] if isinstance(a,str) else a;e.tail=W[b] if isinstance(b,str) else b;e.parent=E[par] if par else None;e.use_deform=deform;return e
bone('root',Vector((0,0,0)),Vector((0,0,20)),deform=False)
bone('pelvis','sp1','pel','root');bone('spine','sp1','sp2','root');bone('chest','sp2','chest','spine');bone('neck','chest','head','chest');bone('head','head','snout','neck')
for i in range(11):bone(f'tail{i}',f't{i}',f't{i+1}',f'tail{i-1}' if i else 'pelvis')
for s in 'LR':
    bone('arm_'+s,'sh'+s,'el'+s,'chest');bone('fore_'+s,'el'+s,'wr'+s,'arm_'+s);bone('hand_'+s,'wr'+s,'ha'+s,'root')
    bone('thigh_'+s,'hi'+s,'kn'+s,'pelvis');bone('shin_'+s,'kn'+s,'an'+s,'thigh_'+s);bone('foot_'+s,'an'+s,'fo'+s,'root')
bpy.ops.object.mode_set(mode='OBJECT')
# الأوزان على نسخة ملحومة من الجسم الأكبر، ثم تُنسخ إلى كل الرؤوس
w=ch.copy();w.data=ch.data.copy();bpy.context.scene.collection.objects.link(w)
bm=bmesh.new();bm.from_mesh(w.data);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.01)
bm.verts.ensure_lookup_table();seen=set();best=[]
for v in bm.verts:
    if v in seen:continue
    st=[v];isl=[];seen.add(v)
    while st:
        q=st.pop();isl.append(q)
        for e in q.link_edges:
            k=e.other_vert(q)
            if k not in seen:seen.add(k);st.append(k)
    if len(isl)>len(best):best=isl
b=set(best);print('main island',len(best),'of',len(bm.verts));bmesh.ops.delete(bm,geom=[v for v in bm.verts if v not in b],context='VERTS');bm.to_mesh(w.data);bm.free()
bpy.ops.object.select_all(action='DESELECT');w.select_set(True);arm.select_set(True);bpy.context.view_layer.objects.active=arm
print(bpy.ops.object.parent_set(type='ARMATURE_AUTO'))
names=[g.name for g in w.vertex_groups];N=len(names)
A=np.zeros((len(w.data.vertices),N))
for v in w.data.vertices:
    for g in v.groups:A[v.index,g.group]=g.weight
print('unweighted',(A.sum(1)<1e-4).sum());
kd=KDTree(len(A))
for v in w.data.vertices:kd.insert(v.co,v.index)
kd.balance();V=np.array([v.co for v in ch.data.vertices]);X=np.zeros((len(V),N))
for i,c in enumerate(V):X[i]=A[kd.find(Vector(c))[1]]
X/=np.maximum(X.sum(1,keepdims=True),1e-6)
# العينان والفك
G={n:i for i,n in enumerate(names)}
ss=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
OV=np.array([inv@Vector(c) for c in V])
eyes={}
for s,sg in(('L',-1),('R',1)):
    c0=Vector((5.2,-62.5 if s=='L' else -35.5,50.2)) ;eyes[s]=c0
np.savez('/tmp/work/ch/w.npz',X=X,OV=OV,V=V,names=names)
bpy.data.objects.remove(w)
bpy.context.scene['T']=[c for r in T for c in r]
bpy.ops.wm.save_as_mainfile(filepath='/tmp/work/ch/b.blend')
