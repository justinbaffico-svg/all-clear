"""Harrow Moss. Native Blender axes are (right, forward, up), metres."""
import bpy as b, bmesh, math, random, sys, os, subprocess, shutil
from math import pi, sin, cos
from mathutils import Vector, Matrix
from pathlib import Path
root=Path(__file__).resolve().parent
out=root.parent.parent/'assets/box'
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
hi='final' in args
random.seed(23)
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene
sc.render.engine='CYCLES'
p=b.context.preferences.addons['cycles'].preferences
p.compute_device_type='METAL'
p.refresh_devices()
for d in p.devices: d.use=d.type=='METAL'
assert any(d.use for d in p.devices)
sc.cycles.device='GPU'
sc.cycles.use_denoising=True
sc.cycles.samples=48 if hi else 5
sc.cycles.max_bounces=5
sc.cycles.diffuse_bounces=3
sc.cycles.glossy_bounces=2
sc.cycles.sample_clamp_indirect=3
sc.render.film_transparent=True
sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG'
sc.render.image_settings.color_mode='RGBA'
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium Low Contrast'
sc.world=b.data.worlds.new('Moss')
sc.world.use_nodes=True
bg=sc.world.node_tree.nodes.get('Background')
cam=b.data.objects.new('Observer',b.data.cameras.new('Observer'))
sc.collection.objects.link(cam)
sc.camera=cam
cam.location=(0,0,1.55)
cam.data.lens=18
cam.data.sensor_width=36
cam.data.sensor_fit='HORIZONTAL'
cam.data.clip_start=.02
def rgb(c):return tuple((int(c[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
def mat(name,c,m=0,r=.5,glow=0):
 a=b.data.materials.new(name);a.use_nodes=True
 s=a.node_tree.nodes['Principled BSDF']; s.inputs['Base Color'].default_value=rgb(c);s.inputs['Metallic'].default_value=m;s.inputs['Roughness'].default_value=r
 if glow:
  s.inputs['Emission Color'].default_value=rgb(c);s.inputs['Emission Strength'].default_value=glow
 return a
oak=mat('Pitch pine','815237')
wal=mat('Walnut','512e20',0,.31)
varn=mat('Mahogany','763728',0,.26)
cream=mat('Distemper','cabf9e')
green=mat('Brunswick','25463f',.08,.39)
sage=mat('Green boards','426056')
iron=mat('Iron','24282a',.57,.37)
steel=mat('Steel','a1a7a5',.8,.24)
brass=mat('Brass','bf8e46',.7,.26)
black=mat('Bakelite','161517',.1,.21)
rubber=mat('Cord','161516')
paper=mat('Linen','e1cda1')
wax=mat('Oilskin','986832',.05,.41)
red=mat('Oxblood','6d2019')
white=mat('Porcelain','ede1c7')
bulb=mat('Pearl','ffdc9e',0,.25,28)
coal=mat('Coals','fa4420',0,.6,3)
sky=mat('Sunrise','ffe0ac',0,1,2)
grp='fixed';groups={}
def add(o,pos,a,be=0,rot=(0,0,0)):
 sc.collection.objects.link(o);o.location=pos;o.rotation_euler=rot
 if a:o.data.materials.append(a)
 if be:
  d=o.modifiers.new('Arris','BEVEL');d.width=be;d.segments=2;d.harden_normals=True
 groups.setdefault(grp,[]).append(o)
 return o
def mesh(v,f,pos,a,be=0,rot=(0,0,0)):
 d=b.data.meshes.new(a.name if a else 'Plane');d.from_pydata(v,[],f);d.update()
 return add(b.data.objects.new(d.name,d),pos,a,be,rot)
def box(x,y,z,w,d,h,a,be=.003,rot=(0,0,0)):
 return mesh([(i*w/2,j*d/2,k*h/2) for k in (-1,1) for j in (-1,1) for i in (-1,1)],[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],(x,y,z),a,min(be,.45*min(w,d,h)),rot)
X=(pi/2,0,0);Y=(0,pi/2,0)
def lathe(x,y,z,profile,a,rot=(0,0,0),n=24):
 v=[(r*cos(i*2*pi/n),r*sin(i*2*pi/n),h) for h,r in profile for i in range(n)]
 f=[(k+i,k+(i+1)%n,k+(i+1)%n+n,k+i+n) for k in range(0,len(v)-n,n) for i in range(n)]
 o=mesh(v,f+[tuple(reversed(range(n))),tuple(range(len(v)-n,len(v)))],(x,y,z),a,0,rot)
 for t in list(o.data.polygons)[:-2]:t.use_smooth=True
 return o
def cyl(x,y,z,r,h,a,rot=(0,0,0),n=24):
 q=min(.002,r*.15,h*.2)
 return lathe(x,y,z,[(-h/2,r-q),(-h/2+q,r),(h/2-q,r),(h/2,r-q)],a,rot,n)
def line(points,r,a):
 d=b.data.curves.new('Flex','CURVE');d.dimensions='3D';d.bevel_depth=r;d.bevel_resolution=2
 s=d.splines.new('POLY');s.points.add(len(points)-1)
 for q,c in zip(s.points,points):q.co=(*c,1)
 return add(b.data.objects.new('Flex',d),(0,0,0),a)
# Opaque backing behind the tongue-and-groove boards
for k in (-1,1):
 box(k*1.9,-.2,1.5,.04,3.95,3.3,wal)
box(0,-.2,3.165,3.9,4,.08,wal)
box(0,1.735,.57,3.84,.065,1.265,wal)
box(0,1.735,2.72,3.84,.065,.89,wal)
box(0,.37,-.14,3.84,2.64,.12,wal)
box(0,-1.8,-.14,3.84,.50,.12,wal)
for x,w in [(-.95,1.9),(1.4,1.)]:box(x,-2.135,1.5,w,.065,3.33,wal)
box(.45,-2.135,2.685,.91,.065,1.02,wal)
# Room and wall boards
for i in range(24):
 x=-1.725+.15*i
 box(x,0,3.08,.149,4,.095,cream)
for s in (-1,1):
 box(s*1.08,-.2,-.085,1.44,3.66,.08,wal)
 for j in range(10):box(s*(.425+j*.145),-.2,-.04,.144,3.65,.08,oak)
 for i in range(24):
  y=-1.925+.15*i
  box(s*1.835,y,1.5,.08,.149,3.06,cream)
  box(s*1.78,y,.545,.055,.149,1.09,sage)
 box(s*1.74,-.2,1.08,.095,3.68,.074,green)
 box(s*1.74,-.2,.09,.09,3.68,.18,green)
 box(s*1.625,1.65,1.55,.36,.1,3.12,green)
for x in (-.28,-.14,0,.14,.28):
 for y,l in [(-1.778,.445),(.35,2.60)]:box(x,y,-.04,.139,l,.08,oak)
for y in [-1.9,-1.2,-.35,.5,1.45]:box(0,y,2.978,3.62,.115,.14,wal,.008)
for i in range(24):
 x=-1.725+.15*i
 box(x,1.635,.61,.149,.07,1.22,sage)
 box(x,1.645,2.675,.149,.09,.86,cream)
 if not 0<x<.9:
  box(x,-2.05,1.5,.149,.10,3.1,cream)
  box(x,-1.98,.54,.149,.06,1.08,sage)
box(.45,-2.05,2.62,.9,.10,.86,cream)
for x,w in [(-.9,1.8),(1.35,.9)]:box(x,-1.94,1.08,w,.09,.075,green)
for x in (-1.4,1.4,-.66,.66):
 box(x,1.6,1.725,.05 if abs(x)<1 else .1,.006,.95,green,.001)
for z in [1.235,2.235]:box(0,1.60,z,2.85,.006,2*abs(z-(1.25 if z<2 else 2.20)),green)
box(0,1.485,1.1875,3.55,.27,.065,wal,.008)
box(0,1.45,1.13,3.52,.14,.06,green)
box(.12,1.34,1.17,.21,.005,.098,paper)
for x in (.035,.205):cyl(x,1.335,1.207,.005,.005,brass,X)
# Telephone
box(-.4,1.465,1.264,.215,.20,.088,black,.032)
box(-.4,1.488,1.312,.19,.125,.075,black,.025)
for r,h,a in [(.066,.016,iron),(.056,.023,brass),(.032,.028,black),(.022,.031,paper)]:
 cyl(-.4,1.375,1.306,r,h,a,(.84,0,0),40)
for i in range(10):
 t=i*.51+.35;cyl(-.4+.045*cos(t),1.361+.030*sin(t),1.316+.034*sin(t),.008,.012,black,(.84,0,0),14)
box(-.4,1.49,1.413,.245,.049,.039,black,.018)
for x in (-.505,-.295):
 lathe(x,1.49,1.345,[(0,.04),(.01,.043),(.017,.041),(.021,.034),(.071,.031),(.083,.022),(.087,.01)],black)
line([(-.535,1.48,1.39),(-.59,1.42,1.345),(-.596,1.34,1.217),(-.58,1.33,1.155),(-.55,1.33,1.142),(-.53,1.33,1.16),(-.51,1.358,1.255)],.006,rubber)
# Block bell
box(.4,1.47,1.269,.212,.184,.098,varn,.007)
for z in (1.232,1.315):box(.4,1.47,z,.23,.20,.018,wal,.005)
lathe(.4,1.527,1.319,[(0,.048),(.008,.052),(.031,.048),(.046,.035),(.054,.014),(.062,.008)],brass)
cyl(.4,1.414,1.325,.021,.008,brass)
box(.4,1.374,1.273,.119,.012,.044,brass)
# Lever bed with open slots
for s in (-1,1):
 box(0,1.1+s*.24,.105,.90,.048,.21,iron)
for i in range(7):
 x=(i-3)*.135
 box(x,1.1,.105,.10,.45,.19,iron,.012)
 for j in range(-5,6):
  t=j*.083;box(x,1.1+.535*sin(t),-.33+.535*cos(t),.103,.045,.030,iron,.002,(-t,0,0))
 for y in (.87,1.33):cyl(x,y,.207,.015,.016,steel,n=6)
# Back wall
for x in (-.05,.95):box(x,-1.95,1.12,.10,.14,2.24,green,.008)
box(.45,-1.95,2.23,1.1,.14,.095,green)
grp='shut'
box(.45,-2.026,1.095,.9,.06,2.19,green)
for x in (.085,.45,.815):box(x,-1.988,1.09,.14,.042,2.18,sage)
for z in (.11,.95,2.08):box(.45,-1.989,z,.89,.043,.22,sage)
box(.8,-1.956,1.06,.07,.025,.21,iron)
cyl(.8,-1.90,1.08,.04,.09,brass,X)
for i in range(5):box((i-2)*.14,-1.25,-.032,.138,.595,.063,wal)
for x in (-.235,.235):box(x,-1.36,.005,.05,.38,.01,iron)
line([(-.096+.05*cos(i*pi/24),-1.122+.05*sin(i*pi/24),.014) for i in range(49)],.008,steel)
for x in (-.067,.067):box(x,-.994,.017,.022,.091,.034,iron)
grp='open'
box(.371,-1.25,.349,.062,.595,.7,wal,.008,(0,.04,0))
box(.971,-2.445,1.09,.06,.90,2.18,green,.006,(0,0,.155))
box(.45,-9,0,16,.1,18,sky)

grp='fixed'
for s in (-1,1):
 box(.38*s,-1.25,-1,.06,.64,1.99,wal)
 box(0,-1.25+s*.33,-1,.7,.06,1.99,wal)
box(0,-1.25,-2,.8,.7,.1,iron)
box(.0,-.914,.012,.07,.072,.024,iron)
# Desk
box(-.60,-1.64,.765,1.07,.59,.07,wal,.012)
for x in (-1.04,-.15):
 for y in (-1.855,-1.43):box(x,y,.366,.065,.065,.738,wal,.006)
box(-.6,-1.65,.653,.97,.46,.16,wal)
for x in (-.83,-.37):
 box(x,-1.41,.655,.44,.032,.13,oak)
 cyl(x,-1.377,.65,.025,.05,brass,X)
box(-.55,-1.615,.811,.55,.38,.022,red)
for s in (-1,1):box(-.55+.13*s,-1.615,.84,.26,.36,.045,paper,.009,(0,-s*.075,0))
for r,y,h,a in [(.242,-1.95,.10,wal),(.212,-1.887,.05,brass),(.194,-1.856,.02,paper)]:cyl(-.55,y,1.934,r,h,a,X,64)
for i in range(60):
 t=i*pi/30;box(-.55+.17*sin(t),-1.843,1.934+.17*cos(t),.012 if not i%5 else .004,.006,.032 if not i%5 else .012,iron,.001,(0,t,0))
for t,l in [(pi/6,.095),(-.04,.153)]:
 box(-.55+.5*l*sin(t),-1.835,1.934+.5*l*cos(t),.013,.01,l,iron,.003,(0,t,0))
cyl(-.55,-1.821,1.934,.017,.02,brass,X)
# Stove, coat, pendant
cyl(1.39,-1.57,1.76,.087,2.48,iron)
lathe(1.39,-1.57,.06,[(0,.254),(.06,.25),(.1,.164),(.42,.24),(.54,.21),(.65,.16),(.68,.242),(.72,.24)],iron)
for z in (.145,.22,.5,.72):cyl(1.39,-1.57,z,.235,.023,iron)
box(1.39,-1.338,.41,.28,.05,.205,iron,.022)
for i in range(6):box(1.29+.04*i,-1.31,.4,.018,.01,.08,coal)
cyl(-1.42,-1.84,1.97,.035,.23,brass,X)
cyl(0,-.35,2.92,.01,.31,rubber)
lathe(0,-.35,2.715,[(0,.222),(.012,.23),(.028,.215),(.096,.094),(.139,.066),(.17,.044)],green)
lathe(0,-.35,2.61,[(0,.014),(.024,.047),(.06,.053),(.113,.037)],bulb)
exec(compile((root/'patina.py').read_text(),'patina.py','exec'))
# Lighting
def area(name,loc,target,size,color):
 d=b.data.lights.new(name,'AREA');d.shape='DISK';d.size=size;d.color=rgb(color)[:3]
 o=b.data.objects.new(name,d);sc.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
 return o
lamp=area('Pendant',(0,-.35,2.627),(0,-.25,0),.23,'ffbd78')
moon=area('Moor',(0,2.04,2.22),(0,-1.96,.66),2.5,'82c7ed')
# Diffuse return from the moonlit cream wall. Keep lamp and dawn entirely independent.
bounce=area('Window return',(0,-1.72,1.78),(0,1.47,1.07),2.52,'8bbfe0')
bounce.data.specular_factor=.08
stove=area('Grate',(1.39,-1.285,.4),(.94,-.55,.12),.2,'ff4820')
sun=area('Sun',(.45,-2.6,1.46),(0,1,.07),.65,'ffb363')
def rig(mode):
 bounce.data.energy=18 if mode=='moon' else 0
 for k in ('open','shut'):
  for o in groups[k]:o.hide_render=(mode=='dawn')!=(k=='open')
 for o,energy in zip((lamp,moon,stove,sun),{'lamp':(140,22,3,0),'moon':(0,130,4,0),'dawn':(0,105,0,510)}[mode]):o.data.energy=energy
 bulb.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=28 if mode=='lamp' else 0
 sc.view_settings.exposure={'lamp':.15,'moon':.48,'dawn':0.0}[mode]
 bg.inputs[0].default_value=rgb('9ed8ed' if mode!='dawn' else 'ffdfba')
 bg.inputs[1].default_value=.24 if mode!='dawn' else .62
angles=dict(front=(pi/2,0,0),back=(pi/2,0,pi),left=(pi/2,0,pi/2),right=(pi/2,0,-pi/2),up=(pi,0,0),down=(0,0,0))
def render():
 for mode in ('lamp','moon','dawn'):
  rig(mode)
  for face,rot in angles.items():
   name=face+'_'+mode
   if mode=='dawn' and face not in ('front','back','down'):continue
   if 'only' in args and name not in args:continue
   print('FACE',name,flush=True)
   cam.rotation_euler=rot
   res=2048 if face in ('front','back') else 1024
   sc.render.resolution_x=sc.render.resolution_y=res if hi else 512
   sc.render.filepath=str(root/(name+'.png'))
   b.ops.render.render(write_still=True)
   if 'test' in args:continue
   target=out/(name+'.webp')
   subprocess.run([shutil.which('cwebp') or 'cwebp','-quiet',*(['-noalpha'] if face!='front' else []),'-q','86' if hi else '75','-resize',str(res),str(res),sc.render.filepath,'-o',str(root/(name+'.pending.webp'))],check=True)
   os.replace(root/(name+'.pending.webp'),target)
if 'faces' in args:render()
if 'save' in args:
 rig('lamp');cam.rotation_euler=angles['front'];sc.render.resolution_x=sc.render.resolution_y=2048
 sc.render.filepath='//front_lamp.png';sc.render.use_file_extension=True

def choose(objects):
 b.ops.object.select_all(action='DESELECT')
 for o in objects:o.select_set(True)
 b.context.view_layer.objects.active=objects[0]
def finish(name,origin):
 objs=groups[grp];choose(objs)
 b.ops.object.convert(target='MESH')
 if len(objs)>1:b.ops.object.join()
 sc.cursor.location=origin;b.ops.object.origin_set(type='ORIGIN_CURSOR')
 b.ops.object.transform_apply(location=False,rotation=True,scale=True)
 o=b.context.object;o.name=name;o.data.name=name
 props.append(o)
def propgeo():
 global grp
 for i,c in enumerate(['b5241a','17478b','191b1b','7b4125','22704a','ede7d8']):
  grp='Lever_'+str(i+1);x=(i-2.5)*.135;y=1.1
  enamel=mat(grp+' enamel',c,.11,.29);worn(enamel,paint=True)
  box(x,y,.46,.027,.054,.52,enamel,.004)
  lathe(x,y,.68,[(0,.021),(.1,.017),(.134,.024),(.144,.023)],enamel,n=16)
  lathe(x,y,.811,[(0,.024),(.008,.026),(.013,.026),(.018,.019),(.187,.018),(.207,.021),(.226,.021),(.236,.015),(.239,.009)],steel,n=24)
  box(x,y+.039,.517,.012,.013,.535,iron)
  box(x,y+.053,.89,.014,.021,.19,steel,.006,(-.107,0,0))
  box(x,y+.032,.802,.027,.065,.034,iron)
  cyl(x,y+.039,.806,.009,.032,brass,Y,10)
  for h in [.406,.691,.802]:
   box(x,y+.018,h,.033,.064,.023,enamel,.005)
   cyl(x,y+.037,h,.005,.038,steel,Y,10)
  for h in (.84,1.01):cyl(x,y,h,.0205,.008,steel,n=16)
  box(x,y-.027,.77,.10,.008,.05,brass,.003)
  for k in [-1,1]:cyl(x+k*.043,y-.032,.77,.003,.003,steel,X,8)
  finish(grp,(x,y,.20))
 grp='Plunger'
 lathe(.4,1.414,1.32,[(0,.009),(.024,.009),(.027,.023),(.032,.027),(.037,.024),(.04,.014)],brass,n=32)
 finish(grp,(.4,1.414,1.32))
 grp='Bolt'
 cyl(0,-.995,.04,.012,.275,steel,Y,16)
 cyl(-.017,-.995,.062,.01,.05,steel,n=12)
 cyl(-.017,-.995,.09,.02,.02,brass,n=16)
 finish(grp,(0,-.995,.04))
 grp='Board'
 for k in (-1,1):
  box(k*.56,1.45,2.5,.04,.07,.50,varn,.006)
  box(0,1.45,2.5+k*.23,1.08,.07,.04,varn,.006)
  box(0,1.416,2.50+k*.24,1.083,.011,.007,wal)
  box(k*.57,1.416,2.50,.008,.011,.446,wal)
  box(k*.542,1.414,2.5,.007,.008,.429,brass,.002)
  box(0,1.414,2.5+k*.212,1.084,.008,.007,brass,.002)
  for j in (-1,1):
   box(k*.56,1.413,2.5+j*.229,.034,.006,.034,brass)
   cyl(k*.56,1.408,2.5+j*.229,.005,.004,iron,X,12)
 finish(grp,(0,1.45,2.50))
 f=mesh([(-.54,-.031,-.21),(.54,-.031,-.21),(.54,-.031,.21),(-.54,-.031,.21)],[(0,1,2,3)],(0,0,0),paper)
 f.name='BoardFace';f.parent=props[-1];uv=f.data.uv_layers.new()
 for l,co in zip(uv.data,[(0,0),(1,0),(1,1),(0,1)]):l.uv=co
 return f
def export():
 rig('lamp');cam.rotation_euler=angles['front']
 f=propgeo()
 choose(props)
 b.ops.object.mode_set(mode='EDIT');b.ops.mesh.select_all(action='SELECT')
 b.ops.uv.smart_project(angle_limit=1.18,island_margin=.003,margin_method='FRACTION',area_weight=.25,scale_to_bounds=True)
 b.ops.object.mode_set(mode='OBJECT')
 N=2048 if hi else 768
 atlas=b.data.images.new('Lamp',width=N,height=N,alpha=False,float_buffer=True)
 for a in set(a for o in props for a in o.data.materials):
  nodes=a.node_tree.nodes;t=nodes.new('ShaderNodeTexImage');t.image=atlas;nodes.active=t
 sc.cycles.samples=56 if hi else 2
 sc.render.bake.view_from='ACTIVE_CAMERA'
 sc.view_settings.exposure=.40
 b.ops.object.bake(type='COMBINED',margin=4 if hi else 2,margin_type='EXTEND',use_clear=True)
 sc.render.image_settings.file_format='JPEG';sc.render.image_settings.color_mode='RGB';sc.render.image_settings.quality=94
 atlas.save_render(str(root/'lamp.jpg'),scene=sc)
 a=b.data.materials.new('Lamp combined');a.use_nodes=True
 nodes=a.node_tree.nodes;nodes.clear()
 t=nodes.new('ShaderNodeTexImage');t.image=b.data.images.load(str(root/'lamp.jpg'))
 em=nodes.new('ShaderNodeBackground');dest=nodes.new('ShaderNodeOutputMaterial')
 a.node_tree.links.new(t.outputs[0],em.inputs[0]);a.node_tree.links.new(em.outputs[0],dest.inputs[0])
 for o in props:
  o.data.materials.clear();o.data.materials.append(a)
 choose(props+[f])
 b.ops.export_scene.gltf(filepath=str(root/'props.glb'),export_format='GLB',export_yup=True,use_selection=True,export_image_format='JPEG',export_jpeg_quality=94,export_animations=False)
 os.replace(root/'props.glb',out/'props.glb')
props=[]
if 'save' in args:
 face=propgeo()
 for o in props+[face]:o.hide_render=True
 # Leave an inspectable source scene. The ongoing JavaScript animation uses the separate GLB.
 for label,members in [('01 Interior',groups['fixed']),('02 Closed',groups['shut']),('03 Dawn',groups['open']),('04 Moving props',props+[face]),('05 Camera and lights',[cam,lamp,moon,stove,sun,bounce])]:
  collection=b.data.collections.new(label)
  sc.collection.children.link(collection)
  for o in members:
   collection.objects.link(o)
   sc.collection.objects.unlink(o)
  collection.hide_viewport=label=='03 Dawn'
 sc.cursor.location=(0,0,0)
 choose([cam])
 for screen in b.data.screens:
  for area in screen.areas:
   if area.type=='VIEW_3D':area.spaces.active.region_3d.view_perspective='CAMERA'
 b.context.preferences.filepaths.save_version=0
 b.ops.wm.save_as_mainfile(filepath=str(root/'Harrow Moss.blend'),compress=True)
if 'props' in args:export()
