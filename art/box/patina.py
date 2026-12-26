# Executed by box.py in the scene namespace
def worn(a,grain=None,paint=False):
 ns=a.node_tree.nodes
 ln=a.node_tree.links.new
 s=ns['Principled BSDF'];base=s.inputs['Base Color'].default_value[:]
 def node(kind,**kwargs):
  t=ns.new('ShaderNode'+kind)
  for k,v in kwargs.items():t.inputs[k.replace('_',' ')].default_value=v
  return t
 def binary(op,x,y):
  t=node('Math');t.operation=op
  for i,v in enumerate([x,y]):
   if isinstance(v,(int,float)):t.inputs[i].default_value=v
   else:ln(v,t.inputs[i])
  return t.outputs[0]
 def ramp(x,lo,hi,low,high):
  t=node('ValToRGB')
  for e,p,c in zip(t.color_ramp.elements,(lo,hi),(low,high)):e.position=p;e.color=c
  ln(x,t.inputs[0]);return t.outputs[0]
 def tint(v):return tuple(min(1,q*v) for q in base[:3])+(1,)
 obj=node('TexCoord').outputs['Object'];rand=node('ObjectInfo').outputs['Random']
 v=node('VectorMath');v.operation='ADD';ln(obj,v.inputs[0]);ln(binary('MULTIPLY',rand,13),v.inputs[1])
 def noise(scale,detail=4,stretch=None):
  t=node('TexNoise',Scale=scale,Detail=detail,Roughness=.62,Distortion=.26)
  v0=v.outputs[0]
  if stretch:
   u=node('VectorMath');u.operation='MULTIPLY';u.inputs[1].default_value=stretch;ln(v0,u.inputs[0]);v0=u.outputs[0]
  ln(v0,t.inputs[0]);return t.outputs[0]
 grainNoise=noise(40,4,grain) if grain else noise(93,3)
 blot=noise(5.7); erosion=noise(21); fine=noise(460,2)
 factor=binary('ADD',binary('MULTIPLY',.53,grainNoise),binary('MULTIPLY',.47,blot))
 factor=binary('ADD',factor,binary('MULTIPLY',binary('SUBTRACT',rand,.5),.055))
 color=ramp(factor,.33,.68,tint(.61 if grain else .54),tint(1.30))
 if paint or grain:
  point=node('NewGeometry').outputs['Pointiness']
  wear=binary('ADD',binary('MULTIPLY',point,1.33),binary('MULTIPLY',erosion,.65))
  chips=ramp(wear,1.165,1.21,(0,0,0,1),(.78,.78,.78,1))
  t=node('MixRGB');ln(chips,t.inputs[0]);ln(color,t.inputs[1]);t.inputs[2].default_value=rgb('b39268' if grain else '95918a');color=t.outputs[0]
 ln(color,s.inputs['Base Color'])
 r=s.inputs['Roughness'].default_value
 ln(binary('ADD',r-.17,binary('MULTIPLY',.34,erosion)),s.inputs['Roughness'])
 bump=node('Bump',Strength=.28,Distance=.0014 if grain else .00038)
 ln(binary('ADD',grainNoise,binary('MULTIPLY',fine,.42)),bump.inputs['Height']);ln(bump.outputs[0],s.inputs['Normal'])
for a in [sage,green,cream]:worn(a,(3.6,3.6,.23),True)
for a in [varn,wal]:worn(a,(.18,4.2,4.2))
worn(oak,(4.8,.16,4.8))
for a in [iron,steel,brass,wax,black,paper,red]:worn(a,paint=a==iron)

# Smooth gradient sky with receding moorland silhouettes seen through the door
def scenery(name,colour,power):
 a=mat(name,colour,0,.99,power)
 t=a.node_tree.nodes['Principled BSDF'];t.inputs['Base Color'].default_value=(0,0,0,1)
 return a
grp='open'
nodes=sky.node_tree.nodes;links=sky.node_tree.links
c=nodes.new('ShaderNodeTexCoord');split=nodes.new('ShaderNodeSeparateXYZ');links.new(c.outputs['Generated'],split.inputs[0])
grad=nodes.new('ShaderNodeValToRGB');links.new(split.outputs['Z'],grad.inputs[0]);g=grad.color_ramp
g.elements[0].position=.55;g.elements[0].color=rgb('ffb070');g.elements[1].position=.77;g.elements[1].color=rgb('d89985')
g.elements.new(.588).color=rgb('ffedb8');g.elements.new(.63).color=rgb('ffcf90')
links.new(grad.outputs[0],nodes['Principled BSDF'].inputs['Emission Color'])
nodes['Principled BSDF'].inputs['Emission Strength'].default_value=3.1
for k,(height,tint,power) in enumerate([(1.56,'fbc286',1.91),(1.28,'e39364',1.48),(.96,'b26b51',1.32),(.57,'995f4c',1.1),(.05,'835749',.95)]):
 a=scenery('Heather '+str(k),tint,power);a.use_backface_culling=True
 verts=[];faces=[]
 for i in range(181):
  x=-3+i*.06
  z=height+.24*sin(x*1.06+2*k)+.084*sin(3.6*x+k)+.042*cos(6.4*x+k)+random.random()*.028
  verts.extend([(x,0,-7),(x,0,z)])
  if i:faces.append((2*i-2,2*i-1,2*i+1,2*i))
 h=mesh(verts,faces,(0,-8.5+.6*k,0),a);h.visible_shadow=False;h.visible_diffuse=False
# Brass-edged threshold and outside landing
for i in range(6):box(.45,-2.11-.145*i,-.029,1.4,.14,.052,oak)
for y in (-2.16,-2.70):
 box(.887+.155*(-y-2),y,1.09,.03,.076,2.12,sage,.004,(0,0,.155))
box(.964,-2.67,1.04,.047,.065,.17,iron)
cyl(.899,-2.67,1.07,.034,.098,brass,Y)
# Hatch raised on its hinge
for j in range(2):
 box(.328,-1.42+j*.32,.333,.027,.048,.61,iron,.004,(0,-.04,0))
grp='fixed'
box(.45,-1.988,.005,.897,.1,.013,brass)
for s in (-1,1):
 box(.366*s,-1.25,.002,.029,.65,.006,iron)
 box(0,-1.25+.313*s,.002,.73,.026,.006,iron)
 for j in range(4):cyl(s*.366,-1.52+.18*j,.006,.005,.006,steel,n=12)
 cyl(.345,-1.25+.16*s,.019,.018,.093,iron,X)
# Instrument shelf and flanking block indicators
for k in (-1,1):
 for x in [.625,1.248]:
  x*=k
  box(x,1.572,1.007,.051,.048,.273,iron)
  box(x,1.469,1.026,.021,.028,.294,iron,.003,(.72,0,0))
  for z in (.91,1.092):cyl(x,1.54,z,.01,.013,brass,X,8)
 x=k*1.004
 box(x,1.475,1.24,.325,.206,.038,wal,.008)
 box(x,1.48,1.413,.257,.158,.314,varn,.012)
 box(x,1.48,1.581,.29,.19,.036,wal,.007)
 box(x,1.392,1.463,.212,.018,.161,black,.008)
 for r,y,a in [(.073,1.379,brass),(.066,1.374,paper)]:cyl(x,y,1.467,r,.01,a,X,48)
 for j in range(-6,7):
  t=.184*j;box(x+.052*sin(t),1.368,1.467+.052*cos(t),.002,.003,.011,iron,.0006,(0,t,0))
 line([(x-.03*k,1.364,1.505),(x,1.364,1.446)],.0023,red)
 for i in range(-1,2):
  cyl(x+i*.072,1.384,1.32,.023,.046,brass,X)
  cyl(x+i*.072,1.35,1.32,.017,.041,black,X)
 for j in (-1,1):
  cyl(x+j*.073,1.48,1.608,.018,.042,brass)
  line([(x+j*.073,1.48,1.624),(x+j*.073,1.578,1.65),(x+j*.151,1.578,1.63),(x+j*.16,1.578,1.26)],.003,rubber)
 # Brass transom fittings
 x=k*.66
 for z in (1.285,2.158):
  box(x,1.588,z,.04,.018,.064,brass)
  for q in (-1,1):cyl(x,1.573,z+.021*q,.005,.008,iron,X,12)
 box(x,1.579,1.726,.019,.033,.835,sage)
 box(x,1.561,1.42,.023,.025,.098,brass)
 cyl(x,1.528,1.42,.012,.054,brass,X)
 cyl(x,1.499,1.42,.012,.086,brass,Y)
 box(k*1.388,1.555,1.74,.07,.082,1.085,sage)
box(0,1.54,2.261,2.94,.132,.052,green,.005)
box(0,1.578,1.233,2.74,.04,.015,sage)
box(0,1.35,1.155,3.50,.015,.013,brass)
box(0,1.589,.102,3.54,.04,.166,green)
for x in [-1.24,-.78,-.67,.685,.839,1.22]:
 line([(x,1.546,1.155),(x,1.575,.65),(x-.042,1.572,.59),(x-.042,1.57,.1)],.005,rubber)
 for z in (.89,.26):box(x if z>.5 else x-.042,1.562,z,.027,.021,.014,brass)
# Desk blotter, curled register leaves and loose fountain pen
box(-.566,-1.644,.804,.8,.492,.006,green)
for k in (-1,1):
 for j in range(8):
  box(-.55+k*.128,-1.616,.836+j*.0038,.254+random.uniform(0,.006),.357+random.uniform(0,.005),.0032,paper,.001,(0,-k*.053,0))
 for j in range(17):box(-.55+k*.135,-1.456-j*.019,.867,.216,.00075,.00055,sage,.0001,(0,-k*.053,0))
 for dx in (.045,.146):box(-.55+k*dx,-1.614,.86+.053*dx,.00095,.314,.0006,red,.0001)
box(-.55,-1.495,.869,.009,.204,.003,red)
cyl(-.21,-1.555,.816,.007,.18,black,(1.57,0,-.16))
cyl(-.203,-1.515,.816,.008,.009,brass,(1.57,0,-.16))
# Chipped tea mug
lathe(-.966,-1.612,.806,[(0,.036),(.008,.043),(.094,.049),(.098,.052),(.104,.051),(.1041,.046),(.019,.037)],cream)
cyl(-.966,-1.612,.881,.043,.002,wal)
line([(-.966-.045-.03*sin(i*pi/22),-1.612,.856+.031*cos(i*pi/22)) for i in range(23)],.007,cream)
for z in (.891,.9):cyl(-.966,-1.612,z,.05,.003,green)
# Door hardware
grp='shut'
for z in (.266,1.82):
 box(.18,-1.96,z,.355,.024,.045,iron)
 cyl(.003,-1.946,z,.017,.13,iron)
 for x in (.048,.163,.31):cyl(x,-1.94,z,.009,.018,steel,X,10)
box(.45,-1.962,.156,.7,.02,.126,brass)
for x in (.12,.78):
 for z in (.108,.204):cyl(x,-1.944,z,.005,.007,iron,X)
cyl(.8,-1.911,1.08,.051,.037,brass,X)
cyl(.8,-1.936,1.015,.01,.012,brass,X)
box(-.086,-1.105,.008,.09,.048,.019,iron)
for k in (-1,1):
 for j in range(4):cyl(.235*k,-1.19-.108*j,.015,.009,.012,steel,n=10)
 for q in (-1,1):cyl(.066*k,-.99+.033*q,.034,.006,.015,brass,n=8)
grp='fixed'
# Side wall shelves with blank ledgers, battery boxes and coiled cable
for k in (-1,1):
 x=k*1.669
 for z in (1.41,1.831):
  box(x,-.03,z,.255,1.455,.041,wal,.005)
  for j in (-1,1):
   box(k*1.725,j*.59,z-.153,.041,.041,.301,green)
   box(k*1.667,j*.59,z-.139,.028,.04,.29,green,.003,(0,-.598*k,0))
 for i in range(8 if k<0 else 5):
  h=random.uniform(.239,.353);y=-.59+.068*i;z=1.432
  box(x,y,z+h/2,.202,.065,h,random.choice([red,green,wal,iron]))
  for t in (.04,.062,h-.05):box(x-k*.101,y,z+t,.004,.064,.006,brass)
 for y in ((.222,.507) if k<0 else (-.082,.23,.507)):
  box(x,y,1.566,.19,.211,.27,wal,.006)
  box(x-k*.1,y,1.60,.018,.14,.061,brass,.002)
  for q in (-1,1):cyl(x,y+q*.061,1.717,.014,.053,brass)
 for z in [1.99,2.015,2.04]:
  line([(k*1.739,-1.8,z),(k*1.739,-.4,z-.039),(k*1.739,.8,z-.012),(k*1.739,1.47,z)],.006,rubber)
 for y in (-1.2,-.41,.38,1.17):
  box(k*1.751,y,1.995,.051,.034,.126,cream)
 if k>0: continue
 for i in range(5):
  line([(k*(1.678-i*.012),1.19+(.169+i*.004)*sin(j*pi/28),1.31+.251*cos(j*pi/28)) for j in range(57)],.007,rubber)
 cyl(k*1.67,1.19,1.538,.019,.237,brass,Y)
# Folded oilskin on its peg
def cloth(x,y,z,profile,sleeve=0):
 n=80;v=[];f=[]
 for j,(h,r) in enumerate(profile):
  for i in range(n):
   t=i*2*pi/n;d=(1+.094*sin(9*t+h)+.067*sin(14*t-h*2)+.076*sin(5*t-3*h))
   v.append((r*cos(t)*d+sleeve*(.242-.071*h),r*sin(t)*d*(.57 if not sleeve else .89)+sleeve*.022*sin(5*h),h+.014*sin(6*t+h)))
   if j:
    a=(j-1)*n+i;u=(j-1)*n+(i+1)%n;f.append((a,u,u+n,a+n))
 o=mesh(v,f,(x,y,z),wax)
 for p in o.data.polygons:p.use_smooth=True
 m=o.modifiers.new('Drape','SUBSURF');m.levels=1;m.render_levels=1
cloth(-1.42,-1.803,.58,[(0,.231),(.03,.233),(.2,.229),(.51,.194),(.75,.161),(.96,.176),(1.134,.225),(1.18,.199),(1.228,.112),(1.26,.097),(1.288,.098),(1.318,.02)])
for k in (-1,1):
 cloth(-1.42,-1.756,.58,[(.29,.074),(.335,.075),(.35,.066),(.53,.068),(.724,.075),(.893,.075),(1.075,.084),(1.149,.064),(1.172,.001)],k)
 line([(-1.42+.088*k,-1.744,1.858),(-1.42+.135*k,-1.691,1.751),(-1.42+.04*k,-1.681,1.654),(-1.42,-1.684,1.495)],.012,wax)
for i in range(5):cyl(-1.403,-1.682,1.459-i*.14,.014,.008,iron,X)
# Tiled hearth and cold scuttle
box(1.398,-1.553,.026,.689,.79,.052,iron)
for i in range(5):
 for j in range(4):box(1.132+.133*i,-1.844+.192*j,.057,.13,.188,.01,red)
for z in (.96,1.95,2.793):cyl(1.39,-1.57,z,.1,.047,iron)
box(1.39,-1.293,.54,.238,.032,.031,steel,.005)
cyl(1.183,-1.305,.51,.017,.208,iron,Y)
lathe(1.582,-.91,.005,[(0,.109),(.012,.118),(.252,.157),(.27,.164),(.276,.158),(.227,.145)],iron)
line([(1.582+.156*cos(j*pi/26),-.91,.236+.177*sin(j*pi/26)) for j in range(27)],.006,steel)
for i in range(28):
 t=random.uniform(0,2*pi);r=random.uniform(0,.12)
 box(1.582+r*cos(t),-.91+r*sin(t),.258+random.uniform(-.014,.029),.05,.05,.051,rubber,.012,(t,t*.65,t*2))
# Further wear and workshop fittings
for k in (-1,1):
 for y in (-1.845,1.497):box(k*1.691,y,1.53,.112,.102,3.06,green,.008)
 for j in range(10):
  x=k*(.425+j*.145)
  for y in (-1.74,-.94,-.135,.66,1.45):
   for offset in [-.048,.048]:cyl(x+offset,y+random.uniform(-.008,.008),.0002,.0036,.001,iron,n=8)
 for j in range(4):
  x=(.54+k*.082)+j*.09
  cyl(x,1.49,1.238,.009,.039,brass)
  cyl(x,1.49,1.263,.015,.018,cream)
 for x in [k*.782,k*1.174]:
  box(x,1.582,2.49,.039,.031,.433,green)
  box(x,1.558,2.309,.074,.029,.026,brass)
# Coiled telephone lead and severed tip, restrained reminder at the left
line([(-.504-.062*i/189+.008*cos(.46*i),1.362+.008*sin(.46*i),1.24+.142*i/189) for i in range(190)],.0038,rubber)
line([(-.468,1.38,1.229),(-.479,1.321,1.173),(-.46,1.32,1.148),(-.421,1.321,1.132)],.0046,rubber)
for k in (-1,1):line([(-.421,1.321,1.132),(-.407,1.322,1.122+k*.007)],.0017,brass)
# Brass winding ring, contact strips, desk drawers
for k in (-1,1):
 cyl(.40+.048*k,1.365,1.274,.004,.008,iron,X)
 cyl(-.55+k*.066,-1.841,1.888,.009,.017,brass,X)
 for z in (1.265,1.286):box(.4+k*.074,1.375,z,.019,.013,.006,brass)
 for y in (-1.842,-1.421):box(-.59+.445*k,y,.181,.087,.088,.046,wal)
for y in (-1.842,-1.425):box(-.592,y,.171,.914,.046,.051,wal)
for k in (-1,1):
 cyl(1.727,1.03+.096*k,1.641,.014,.139,brass,Y)
 cyl(1.661,1.03+.096*k,1.432,.014,.53,oak)
 for j in range(8):
  cyl(1.648-.012*sin(.73*j),1.03+.096*k+.010*j,1.327+.018*cos(.55*j),.019,.336,red if k<0 else green,n=12)
# Cast iron formers, draw rods and polished runners
for j in range(6):
 x=(j-2.5)*.135
 box(x,1.1,.012,.052,.53,.024,rubber)
 box(x,.866,.16,.042,.035,.051,iron)
 cyl(x,.832,.16,.012,.042,brass,X,10)
 for k in (-1,1):
  line([(x+.021*k,1.1+.535*sin(.015*i),-.311+.535*cos(.015*i)) for i in range(-29,30)],.005,steel)
# Leather hanging loop over the peg, seen from the desk.
line([(-1.46,-1.78,1.855),(-1.447,-1.805,1.977),(-1.436,-1.808,2.004),(-1.414,-1.807,2.011),(-1.39,-1.804,1.999),(-1.383,-1.794,1.857)],.008,wal)
cyl(-1.42,-1.724,1.97,.043,.017,brass,X)
cyl(-1.42,-1.714,1.97,.008,.009,iron,X)
