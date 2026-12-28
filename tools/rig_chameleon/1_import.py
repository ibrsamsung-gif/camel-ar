# بناء هيكل الحرباء: شغّل الملفات بالترتيب داخل Python فيه bpy وnumpy وpillow. عدّل المسارات /tmp/work أولًا.
import bpy,sys
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath='/tmp/work/sk/chameleon/s/chameleon/chameleon.FBX')
import numpy as np
for o in bpy.data.objects:
    if o.type!='MESH':print(o.name,o.type);continue
    m=o.data;v=np.array([o.matrix_world@x.co for x in m.vertices])
    print(o.name,len(m.vertices),len(m.polygons),[x.name for x in m.materials],v.min(0).round(2),v.max(0).round(2),[u.name for u in m.uv_layers])
    # جزر
    n=len(v);p=list(range(n))
    def f(a):
        while p[a]!=a:p[a]=p[p[a]];a=p[a]
        return a
    for e in m.edges:
        a,b=f(e.vertices[0]),f(e.vertices[1])
        if a!=b:p[a]=b
    r=np.array([f(i) for i in range(n)]);u,c=np.unique(r,return_counts=True)
    for k in np.argsort(-c)[:14]:
        q=v[r==u[k]];print('   isl',c[k],q.min(0).round(1),q.max(0).round(1))
bpy.ops.wm.save_as_mainfile(filepath='/tmp/work/ch/a.blend')
