"""Rebuild the scenario illustrations with blender -b -t 4 -P scripts/artwork.py."""
import bpy as b, math, os
from mathutils import Vector
from math import radians as R, pi
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene
sc.render.engine='CYCLES'
sc.cycles.samples=34
sc.cycles.use_denoising=False
sc.render.film_transparent=True
sc.render.resolution_x=sc.render.resolution_y=380
sc.render.resolution_percentage=100
sc.view_settings.view_transform="AgX"
sc.view_settings.look='AgX - Medium High Contrast'
sc.world=b.data.worlds.new('ambient')
sc.world.color=(.33,.34,.41)
def aim(ob):ob.rotation_euler=(-ob.location).to_track_quat('-Z','Y').to_euler()
b.ops.object.camera_add(location=(4,-10,4.5))
cam=sc.camera=b.context.object
aim(cam);cam.data.type='ORTHO';cam.data.ortho_scale=4
def light(p,power,size,col):
 b.ops.object.light_add(type='AREA',location=p)
 a=b.context.object;aim(a);a.data.energy=power;a.data.shape='DISK';a.data.size=size;a.data.color=col
light((-4,-5,6),640,5,(1,.95,.94))
light((3,3,5),950,4,(.82,.9,1))
light((-5,2,1),450,3,(1,.82,.98))
light((5,-4,0),200,3,(.77,.82,1))
def mat(h,metal=.12,rough=.27):
 m=b.data.materials.new(h);m.use_nodes=True
 s=m.node_tree.nodes.get('Principled BSDF')
 s.inputs['Base Color'].default_value=tuple((v/255)**2.2 for v in bytes.fromhex(h))+(1,)
 s.inputs['Metallic'].default_value=metal;s.inputs['Roughness'].default_value=rough
 return m
milky=mat('fffaff');lilac=mat('a57aff');plum=mat('5528c2');lilac2=mat('e1c9ff');silver=mat('d4e5ff',.78,.19)
sky=mat('59aeff');blue=mat('1d52b7');aqua=mat('82ffdd');coral=mat('ff4861');cream=mat('ffdbc4');red=mat('ae253b')
gold=mat('ffae21',.58,.23);honey=mat('ffd164',.55);orange=mat('cf6517',.56);mint=mat('39f5a6',.17)
def finish(m,bevel=0):
 ob=b.context.object;ob.data.materials.append(m)
 if ob.type=='MESH':
  for p in ob.data.polygons:p.use_smooth=True
  if bevel:
   mod=ob.modifiers.new('Edge','BEVEL');mod.width=bevel;mod.segments=7;mod.harden_normals=True
  ob.modifiers.new('Normals','WEIGHTED_NORMAL')
 return ob
def box(p,d,m,bv=.06,rot=(0,0,0)):
 b.ops.mesh.primitive_cube_add(location=p)
 o=b.context.object;o.dimensions=d;b.ops.object.transform_apply(location=False,rotation=False,scale=True);o.rotation_euler=rot
 return finish(m,bv)
def disk(p,r,h,m,front=False,bv=.045):
 b.ops.mesh.primitive_cylinder_add(vertices=96,radius=r,depth=h,location=p,rotation=(pi/2 if front else 0,0,0))
 return finish(m,bv)
def rod(p,q,r,m):
 a,c=Vector(p),Vector(q);o=disk((a+c)*.5,r,(a-c).length,m,bv=r*.4);o.rotation_euler=(c-a).to_track_quat('Z','Y').to_euler()
def render(name,tilt,scale):
 b.ops.object.empty_add()
 root=b.context.object
 for o in list(sc.objects):
  if o.type in ('MESH','FONT'):o.parent=root
 root.rotation_euler[1]=R(tilt)
 cam.data.ortho_scale=scale
 sc.render.filepath=os.path.abspath('artwork/'+name+'.png')
 b.ops.render.render(write_still=True)
 for o in list(sc.objects):
  if o.type in ('MESH','FONT','EMPTY'):b.data.objects.remove(o,do_unlink=True)
def coin(x,y,z):
 disk((x,y,z),.81,.25,gold)
 disk((x,y,z+.12),.68,.03,honey)
 disk((x,y,z+.14),.60,.025,gold)
 b.ops.object.text_add(location=(x,y,z+.16));o=finish(honey);o.data.body='$';o.data.size=1.08;o.data.align_x='CENTER';o.data.align_y='CENTER';o.data.extrude=.018;o.data.bevel_depth=.022
for i in range(5):coin(-.55,.09,-1.12+i*.26)
for i in range(3):coin(.59,-.49,-1.12+i*.26)
# Upward arrow
pts=[(-.25,-.45),(.25,-.45),(.25,.57),(.78,.57),(0,1.46),(-.78,.57),(-.25,.57)]
verts=[(x+.55,y,z) for y in (-.15,.29) for x,z in pts]
mesh=b.data.meshes.new('raise')
mesh.from_pydata(verts,[],[tuple(range(7)),tuple(reversed(range(7,14)))]+[(i,i+7,(i+1)%7+7,(i+1)%7) for i in range(7)])
ob=b.data.objects.new('rise',mesh);sc.collection.objects.link(ob);b.context.view_layer.objects.active=ob;finish(mint,.10)
render('raise',-7,3.64)
disk((-.14,0,-.09),1.43,.61,plum,True,.17)
for i,m in enumerate([lilac,milky,lilac,milky,plum]):
 disk((-.14,-.31-i*.046,-.09),1.34-i*.265,.12,m,True,.049)
rod((-.14,-.55,-.09),(1.36,-1.64,1.54),.071,silver)
for i in [0,.16,.32]:
 box((1.09+i,-1.52-i*.67,1.26+i),(.55,.19,.24),gold,.073,(0,-.38,0))
 box((1.09+i,-1.52-i*.67,1.26+i),(.22,.19,.6),honey,.07,(0,-.38,0))
render('target',-9,3.77)
box((0,0,-.11),(2.85,.78,2.55),red,.29)
box((0,-.14,-.11),(2.83,.67,2.49),cream,.24)
box((0,-.25,-.14),(2.79,.61,2.36),milky,.21)
box((0,-.1,.8),(2.88,1,.83),coral,.18)
for x in [-.82,.82]:
 disk((x,-.6,.89),.195,.055,red,True)
 rod((x,-.68,.86),(x,-.68,1.35),.13,silver)
 rod((x,-.68,1.34),(x,.02,1.34),.13,silver)
for i in range(4):
 for j in range(2):
  box((-.89+.6*i,-.55,-.1-.62*j),(.423,.147,.424),coral if i==3 else mat('ffc2ab'),.071)
render('week',-9,3.96)
box((0,0,.93),(1.23,.37,1.19),blue,.17)
box((0,-.04,.91),(.81,.45,.78),silver,.15)
box((0,0,-.19),(3.16,1.09,2.25),blue,.3)
box((0,-.2,-.20),(3.07,.96,2.19),sky,.24)
box((0,-.3,.29),(3.1,.88,1.17),mat('77c6ff'),.21)
for x in [-.98,.98]:
 box((x,-.44,-.19),(.26,.71,2.19),blue,.12)
 box((x,-.82,-.19),(.32,.195,.52),silver,.09)
box((0,-.79,-.19),(.57,.255,.53),honey,.105)
box((0,-.93,-.19),(.23,.03,.09),orange,.014)
render('offer',9,4.04)
