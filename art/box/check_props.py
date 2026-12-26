"""Independent round-trip and camera alignment test, run via Blender -b."""
import bpy as b, json, struct, sys
from mathutils import Vector
from pathlib import Path
root=Path(__file__).resolve().parent
asset=root.parent.parent/'assets/box/props.glb'
data=asset.read_bytes()
g=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]])
assert g['asset']['version']=='2.0'
print(g['materials'],g.get('extensionsUsed'))
assert len(g['images'])==1 and g['images'][0]['mimeType']=='image/jpeg'
b.ops.wm.read_factory_settings(use_empty=True)
b.ops.import_scene.gltf(filepath=str(asset))
objects={o.name:o for o in b.context.scene.objects}
expected={'Lever_'+str(i+1):((i-2.5)*.135,1.1,.2) for i in range(6)}
expected.update(Plunger=(.40,1.414,1.32),Bolt=(0,-.995,.04),Board=(0,1.45,2.5),BoardFace=(0,1.45,2.5))
assert set(objects)==set(expected)
tri=0
for name,loc in expected.items():
 o=objects[name];p=o.matrix_world.translation
 print(name,'Y-up',tuple(round(k,6) for k in (p.x,p.z,-p.y)))
 assert (p-Vector(loc)).length<1e-5
 assert abs(o.matrix_world.to_quaternion().w)>0.99999
 assert (o.matrix_world.to_scale()-Vector((1,1,1))).length<1e-5
 tri+=len(o.data.loop_triangles)
 if name.startswith('Lever'):
  tip=max(q.co.z for q in o.data.vertices)
  assert abs(tip-.85)<.00001
  vs=[q.co for q in o.data.vertices if q.co.z>.84999]
  assert abs(sum(q.x for q in vs)/len(vs))<1e-5 and abs(sum(q.y for q in vs)/len(vs))<1e-5
 if name=='Plunger':assert abs(max((o.matrix_world@v.co).z for v in o.data.vertices)-1.36)<.00001
 if name=='BoardFace':
  assert o.parent==objects['Board']
  uv=o.data.uv_layers.active.data
  assert {tuple(round(i,5) for i in u.uv) for u in uv}=={(0,0),(1,0),(1,1),(0,1)}
  assert o.data.polygons[0].normal.y<-.99
  assert (o.dimensions-Vector((1.08,0,.42))).length<1e-5
print('triangles',tri)
assert tri<60000
img=[i for i in b.data.images if i.source=='FILE' and i.size[0]>0]
print('texture',[(i.name,list(i.size)) for i in img])
assert len(img)==1 and max(img[0].size)<=2048
print('PASS')
