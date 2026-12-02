import bpy,json,math,struct,sys
import numpy as np
from pathlib import Path
from mathutils import Matrix
from collections import defaultdict

out=Path(sys.argv[-1])
sc=bpy.context.scene
girl=bpy.data.objects['Девочка • центр тяжести']
ball=bpy.data.objects['Мяч • двойной отскок']
sign=bpy.data.objects['Фасадная надпись']
border=bpy.data.objects['Надпись • тёмная обводка']
for o in bpy.data.objects:
    for m in o.modifiers:
        if m.type=='NODES': m.show_viewport=False
        if m.type=='SUBSURF' and o.data.shape_keys: m.levels=min(1,m.levels)
sc.frame_set(1)
dg=bpy.context.evaluated_depsgraph_get()
S=.151
axis=np.array([[1,0,0],[0,0,1],[0,-1,0]],dtype=np.float32)
C=Matrix(axis.tolist()).to_4x4()
invC=C.inverted()
g={'asset':{'version':'2.0','generator':'Blender facade preview'},'scene':0,'scenes':[{'nodes':[0]}],
   'nodes':[{'name':'KickScene','children':[],'extras':{'timing':{'duration':123/24,'kick':1.10,'bounces':[1.96,2.56],'chaseStart':2.59,'dissolveStart':94/24,'dissolveEnd':114/24}}}],
   'meshes':[],'materials':[],'accessors':[],'bufferViews':[]}
buf=bytearray()
def acc(data,kind,component=5126,bounds=False,normalized=False):
    dt={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[component]
    data=np.asarray(data,dtype=dt)
    buf.extend(bytes(-len(buf)%4)); off=len(buf);raw=data.tobytes();buf.extend(raw)
    view=len(g['bufferViews']);g['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':len(raw)})
    size={'VEC3':3,'VEC4':4,'SCALAR':1}[kind]
    a={'bufferView':view,'componentType':component,'count':int(data.size//size),'type':kind}
    if normalized:a['normalized']=True
    if bounds:
        f=data.reshape(-1,size);a.update(min=f.min(axis=0).tolist(),max=f.max(axis=0).tolist())
    idx=len(g['accessors']);g['accessors'].append(a);return idx
def material(name,unlit=False):
    m={'name':name,'doubleSided':True,'pbrMetallicRoughness':{'baseColorFactor':[1,1,1,1],'metallicFactor':0,'roughnessFactor':.91}}
    if unlit:m['extensions']={'KHR_materials_unlit':{}}
    g['materials'].append(m)
    return len(g['materials'])-1
actorM=material('GirlPaint'); ballM=material('Football'); lettersM=material('BannerFill',True); lineM=material('BannerOutline',True)
g['extensionsUsed']=['KHR_materials_unlit']
def node(name,parent):
    i=len(g['nodes']);g['nodes'].append({'name':name});g['nodes'][parent].setdefault('children',[]).append(i);return i
def parents_first(root):
    yield root
    for ch in root.children:yield from parents_first(ch)
group={}; buckets=defaultdict(list)
for root in (girl,ball):
    for o in parents_first(root):
        if o.type=='EMPTY':
            group[o]=node('Girl' if o==girl else 'Ball' if o==ball else o.name,group.get(o.parent,0))
        else:
            p=o.parent
            while p not in group:p=p.parent
            buckets[p].append(o)
banner=node('WarningBanner',0)
dynamic=[];vertex_count=0;triangle_count=0
def readmesh(obj,anchor,scale,fill=False):
    ob=obj.evaluated_get(dg); me=ob.to_mesh()
    try:
        if not len(me.polygons):return None
        me.calc_loop_triangles()
        n=len(me.vertices)
        mat=np.array(anchor.inverted()@ob.matrix_world)
        co=np.empty(n*3,np.float32);me.vertices.foreach_get('co',co)
        positions=(co.reshape(-1,3)@mat[:3,:3].T+mat[:3,3])@axis.T*scale
        normal=np.empty(n*3,np.float32);me.vertices.foreach_get('normal',normal)
        normal=normal.reshape(-1,3)@np.linalg.inv(mat[:3,:3])@axis.T
        normal/=np.maximum(np.linalg.norm(normal,axis=1,keepdims=True),1e-8)
        tri=np.empty(len(me.loop_triangles)*3,np.int32);me.loop_triangles.foreach_get('vertices',tri)
        mats=np.empty(len(me.loop_triangles),np.int32);me.loop_triangles.foreach_get('material_index',mats)
        table=np.array([list(m.diffuse_color[:3]) if m else [.7]*3 for m in me.materials] or [[.7]*3])
        keys=np.stack((tri,np.repeat(mats,3)),axis=1)
        unique,inds=np.unique(keys,axis=0,return_inverse=True)
        idx,mid=unique.T
        rgb=np.ones((len(idx),3)) if fill else table[mid]
        return positions[idx],normal[idx],rgb,inds.flatten(),idx,mat
    finally: ob.to_mesh_clear()
def geometry(items,anchor,scale,mat,parent,name,morph=False):
    global vertex_count,triangle_count
    parts=[];inds=[];n=0
    for obj in items:
        part=readmesh(obj,anchor,scale,mat==lettersM)
        if part is None:continue
        pos,norm,color,tri,idx,local=part
        parts.append((pos,norm,color));inds.append(tri+n);n+=len(pos)
    if not parts:return
    pos,norm,color=map(np.concatenate,zip(*parts));tri=np.concatenate(inds)
    # Linear half-float colours converted to ordinary floats retain dark hair and pupil detail.
    primitive={'attributes':{'POSITION':acc(pos,'VEC3',bounds=True),'NORMAL':acc(norm,'VEC3'),
        'COLOR_0':acc(color,'VEC3')},'indices':acc(tri,'SCALAR',5123 if n<=65535 else 5125),'material':mat}
    mi=len(g['meshes']);g['meshes'].append({'name':name,'primitives':[primitive]})
    ni=node(name,parent);g['nodes'][ni]['mesh']=mi
    vertex_count+=n;triangle_count+=len(tri)//3
    if morph:dynamic.append((ni,mi,items[0],idx,local,pos.astype('f'),norm.astype('f'),[],[]))
for parent,items in buckets.items():
    rigid=[]
    for o in items:
        if o.type=='MESH' and o.data.shape_keys:
            geometry([o],parent.matrix_world,S,actorM,group[parent],o.name,True)
        else:rigid.append(o)
    geometry(rigid,parent.matrix_world,S,ballM if parent==ball else actorM,group[parent],parent.name+' • детали')
for obj,ma in [(sign,lettersM),(border,lineM)]:
    geometry([obj],Matrix.Translation(sign.matrix_world.translation),.247,ma,banner,obj.name)
clip={'name':'KickAndChase','samplers':[],'channels':[]}
times=acc(np.arange(124)/24,'SCALAR',bounds=True)
def track(ni,prop,vals,kind):
    sam=len(clip['samplers']);clip['samplers'].append({'input':times,'output':acc(vals,kind),'interpolation':'LINEAR'})
    clip['channels'].append({'sampler':sam,'target':{'node':ni,'path':prop}})
motion=defaultdict(list);pulses=[]
for f in range(1,125):
    sc.frame_set(f)
    for o,ni in group.items():
        local=o.matrix_local if o.parent in group else o.matrix_world
        t,q,s=(C@local@invC).decompose()
        t*=S
        if o in (girl,ball):
            t.x-=.058;t.y-=.282;t.z+=.076
        motion[ni,'translation'].append(tuple(t))
        motion[ni,'rotation'].append((q.x,q.y,q.z,q.w))
    motion[banner,'translation'].append(((sign.location.x-.21)*.247+.009,.205,.012))
    pulses.append(list(sign.data.materials[0].diffuse_color[:3]))
    for ni,mi,o,idx,local,pos,n0,samples,normals in dynamic:
        ob=o.evaluated_get(dg); me=ob.to_mesh()
        verts=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',verts)
        vn=np.empty_like(verts);me.vertices.foreach_get('normal',vn);ob.to_mesh_clear()
        vn=vn.reshape(-1,3)[idx]@np.linalg.inv(local[:3,:3])@axis.T
        vn/=np.maximum(1e-8,np.linalg.norm(vn,axis=1,keepdims=True))
        normals.append((vn-n0).astype('f').ravel())
        p=(verts.reshape(-1,3)[idx]@local[:3,:3].T+local[:3,3])@axis.T*S
        samples.append((p-pos).astype('f').ravel())
for (ni,prop),v in motion.items():
    values=np.array(v)
    if prop=='rotation':
        for i in range(1,len(values)):
            if np.dot(values[i-1],values[i])<0:values[i]*=-1
    g['nodes'][ni][prop]=values[0].tolist()
    if np.max(np.abs(values-values[0]))>1e-5:track(ni,prop,values,'VEC4' if prop=='rotation' else 'VEC3')
for ni,mi,o,idx,local,pos,n0,samples,normals in dynamic:
    a=np.asarray(samples);gram=(a@a.T).astype('d')
    ev,u=np.linalg.eigh(gram);order=np.argsort(ev)[::-1]
    ev=ev[order];u=u[:,order]
    k=min(10,max(1,int(np.searchsorted(np.cumsum(np.maximum(ev,0)),ev.clip(0).sum()*.9998)+1)))
    basis=(u[:,:k].T@a).astype('f')
    mesh=g['meshes'][mi];mesh['weights']=[0.0]*k
    mesh['primitives'][0]['targets']=[{'POSITION':acc(b.reshape(-1,3),'VEC3',bounds=True)} for b in basis]
    nb=u[:,:k].T@np.asarray(normals)
    for target,b in zip(mesh['primitives'][0]['targets'],nb):target['NORMAL']=acc(b.reshape(-1,3),'VEC3')
    track(ni,'weights',u[:,:k].flatten(),'SCALAR')
    print(o.name,'morphs',k,'max error',np.abs(u[:,:k]@basis-a).max(),flush=True)
g['nodes'][banner]['extras']={'pulse24fps':pulses}
g['animations']=[clip]
buf.extend(bytes(-len(buf)%4));g['buffers']=[{'byteLength':len(buf)}]
js=json.dumps(g,separators=(',',':'),ensure_ascii=False).encode();js+=b' '*(-len(js)%4)
out.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(js)+len(buf))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
print('SUCCESS',vertex_count,triangle_count,len(buf),flush=True)