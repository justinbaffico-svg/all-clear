"""Render the export at the player's camera against our delivered front. For review only."""
import bpy as b
from pathlib import Path
from math import tan,radians,pi
root=Path(__file__).resolve().parent
out=root.parent.parent/'assets/box'
b.ops.wm.read_factory_settings(use_empty=True)
b.ops.import_scene.gltf(filepath=str(out/'props.glb'))
sc=b.context.scene
sc.render.engine='CYCLES'
p=b.context.preferences.addons['cycles'].preferences
p.compute_device_type='METAL';p.refresh_devices()
for d in p.devices:d.use=d.type=='METAL'
sc.cycles.device='GPU';sc.cycles.samples=8;sc.cycles.use_denoising=True
sc.view_settings.view_transform='Standard'
sc.render.resolution_x=435;sc.render.resolution_y=922;sc.render.resolution_percentage=100
b.ops.object.camera_add(location=(0,0,1.55),rotation=(pi/2,0,0))
cam=b.context.object;sc.camera=cam;cam.data.sensor_fit='VERTICAL';cam.data.sensor_height=36;cam.data.lens=18/tan(radians(42))
def unlit(obj,colour=None,img=None,transparent=False):
 obj.data.materials.clear()
 m=b.data.materials.new('Inspect');m.use_nodes=True
 n=m.node_tree.nodes;link=m.node_tree.links.new;n.clear()
 output=n.new('ShaderNodeOutputMaterial');em=n.new('ShaderNodeEmission')
 if img:
  tex=n.new('ShaderNodeTexImage');tex.image=img;link(tex.outputs[0],em.inputs[0])
 else:em.inputs[0].default_value=colour
 if transparent:
  transparent=n.new('ShaderNodeBsdfTransparent');mix=n.new('ShaderNodeMixShader')
  link(tex.outputs[1],mix.inputs[0]);link(transparent.outputs[0],mix.inputs[1]);link(em.outputs[0],mix.inputs[2]);link(mix.outputs[0],output.inputs[0])
 else:link(em.outputs[0],output.inputs[0])
 obj.data.materials.append(m)
for o in list(sc.objects):
 if o==cam:continue
 if o.name.startswith('Lever_'):o.rotation_euler.x=-.21
 if o.name=='BoardFace':unlit(o,(.46,.38,.2,1))
 else:
  tex=next(n for n in o.data.materials[0].node_tree.nodes if n.type=='TEX_IMAGE')
  unlit(o,img=tex.image)
b.ops.mesh.primitive_plane_add(size=8,location=(0,4,1.55),rotation=(pi/2,0,0))
unlit(b.context.object,img=b.data.images.load(str(out/'front_lamp.webp')),transparent=True)
b.ops.mesh.primitive_plane_add(size=11,location=(0,5,1.55),rotation=(pi/2,0,0))
unlit(b.context.object,(.017,.055,.072,1))
sc.render.filepath=str(root/'portrait.png')
b.ops.render.render(write_still=True)
