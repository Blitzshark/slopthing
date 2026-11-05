"""Locally authored screenshot-reference meshes. Blender 4.3; no downloaded game files."""
import bpy, math
from mathutils import Vector, Quaternion
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'public/models/camouflage';OUT.mkdir(parents=True,exist_ok=True)
def reset():
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.context.preferences.filepaths.save_version=0
def material(name,color,metal=0,rough=.55):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True;s=m.node_tree.nodes.get('Principled BSDF');s.inputs['Base Color'].default_value=(*color,1);s.inputs['Metallic'].default_value=metal;s.inputs['Roughness'].default_value=rough;return m
def sphere(name,location,scale,mat=None):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,location=location);o=bpy.context.object;o.name=name;o.scale=scale;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 if mat:o.data.materials.append(mat)
 for p in o.data.polygons:p.use_smooth=True
 return o
def pill(name,a,b,r,mat=None):
 a,b=Vector(a),Vector(b);d=b-a;mid=(a+b)/2
 bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12,location=mid);o=bpy.context.object;o.name=name;o.scale=(r,r,d.length/2+r);o.rotation_mode='QUATERNION';o.rotation_quaternion=d.to_track_quat('Z','Y');bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 if mat:o.data.materials.append(mat)
 for p in o.data.polygons:p.use_smooth=True
 return o
reset();white=material('Paintable_White',(.94,.96,.95),rough=.62)
parts=[sphere('Torso',(0,0,1.04),(.235,.145,.40)),sphere('Pelvis',(0,0,.72),(.22,.14,.23)),sphere('Neck',(0,0,1.41),(.105,.105,.15)),sphere('Head',(0,-.01,1.64),(.155,.142,.195))]
for side in [-1,1]:
 parts.append(pill('Arm',(.20*side,0,1.28),(.75*side,0,1.27),.105));parts.append(sphere('Hand',(.78*side,-.002,1.27),(.12,.095,.09)))
 parts.append(pill('Leg',(.108*side,0,.66),(.108*side,-.005,.145),.101));parts.append(sphere('Foot',(.108*side,-.009,.105),(.10,.103,.12)))
bpy.ops.object.select_all(action='DESELECT')
for o in parts:o.select_set(True)
bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join();body=bpy.context.object;body.name='Rounded_Character'
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
remesh=body.modifiers.new('Seamless rounded body','REMESH');remesh.mode='VOXEL';remesh.voxel_size=.018;remesh.use_smooth_shade=True;bpy.ops.object.modifier_apply(modifier=remesh.name)
smooth=body.modifiers.new('Soft silhouette','SMOOTH');smooth.factor=.85;smooth.iterations=6;bpy.ops.object.modifier_apply(modifier=smooth.name)
dec=body.modifiers.new('Game mesh','DECIMATE');dec.ratio=.52;bpy.ops.object.modifier_apply(modifier=dec.name)
for p in body.data.polygons:p.use_smooth=True
body.data.materials.clear();body.data.materials.append(white)
xs=[v.co.x for v in body.data.vertices];zs=[v.co.z for v in body.data.vertices];xmin,xmax,zmin,zmax=min(xs),max(xs),min(zs),max(zs)
uv=body.data.uv_layers.new(name='FrontPaint')
for p in body.data.polygons:
 for li in p.loop_indices:
  co=body.data.vertices[body.data.loops[li].vertex_index].co;uv.data[li].uv=((co.x-xmin)/(xmax-xmin),(co.z-zmin)/(zmax-zmin))
bpy.ops.object.armature_add(enter_editmode=True,location=(0,0,0));rig=bpy.context.object;rig.name='Character_Rig';arm=rig.data;arm.edit_bones.remove(arm.edit_bones[0])
spec=[('Hips',(0,0,.65),(0,0,1.0),None),('Chest',(0,0,1),(0,0,1.40),'Hips'),('Head',(0,0,1.40),(0,0,1.79),'Chest')]
for side,sign in [('L',1),('R',-1)]:spec += [(f'UpperArm_{side}',(.20*sign,0,1.28),(.49*sign,0,1.28),'Chest'),(f'Forearm_{side}',(.49*sign,0,1.28),(.80*sign,0,1.28),f'UpperArm_{side}'),(f'Thigh_{side}',(.108*sign,0,.65),(.108*sign,0,.36),'Hips'),(f'Shin_{side}',(.108*sign,0,.36),(.108*sign,0,.08),f'Thigh_{side}')]
for name,a,b,parent in spec:
 bone=arm.edit_bones.new(name);bone.head=a;bone.tail=b
 if parent:bone.parent=arm.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')
for name,*_ in spec:body.vertex_groups.new(name=name)
for v in body.data.vertices:
 x,y,z=v.co;side='L' if x>=0 else 'R';ax=abs(x);weights={}
 if ax>.24 and z>1.02:
  t=max(0,min(1,(ax-.39)/.20));weights={f'UpperArm_{side}':1-t,f'Forearm_{side}':t}
  shoulder=max(0,min(1,(ax-.22)/.16));weights={k:w*shoulder for k,w in weights.items()};weights['Chest']=1-shoulder
 elif z>1.37:
  t=max(0,min(1,(z-1.37)/.12));weights={'Chest':1-t,'Head':t}
 elif z<.66:
  t=max(0,min(1,(.48-z)/.20));weights={f'Thigh_{side}':1-t,f'Shin_{side}':t};hip=max(0,min(1,(z-.53)/.13));weights={k:w*(1-hip)for k,w in weights.items()};weights['Hips']=hip
 else:
  t=max(0,min(1,(z-.76)/.35));weights={'Hips':1-t,'Chest':t}
 for name,w in weights.items():
  if w>0:body.vertex_groups[name].add([v.index],w,'REPLACE')
body.parent=rig;mod=body.modifiers.new('Character skin','ARMATURE');mod.object=rig
for bone in rig.pose.bones:bone.rotation_mode='QUATERNION'
def pose(name,axis,angle):
 bone=rig.pose.bones[name];rest=bone.bone.matrix_local.to_quaternion();bone.rotation_quaternion=rest.inverted()@Quaternion(axis,angle)@rest
for title,frames,speed in [('Idle',61,0),('Walk',31,.44),('Run',23,.72)]:
 action=bpy.data.actions.new('Character_'+title);rig.animation_data_create();rig.animation_data.action=action
 for frame in range(1,frames+1):
  t=(frame-1)/(frames-1);phase=t*2*math.pi
  for bone in rig.pose.bones:bone.rotation_quaternion=Quaternion((1,0,0),0);bone.location=(0,0,0)
  for side,sign in [('L',1),('R',-1)]:
   pose('UpperArm_'+side,(0,1,0),sign*(1.27+.03*math.sin(phase)))
   if speed:
    bone=rig.pose.bones['UpperArm_'+side];rest=bone.bone.matrix_local.to_quaternion();bone.rotation_quaternion=rest.inverted()@Quaternion((1,0,0),-sign*math.sin(phase)*speed*.6)@rest@bone.rotation_quaternion
    pose('Thigh_'+side,(1,0,0),sign*math.sin(phase)*speed);pose('Shin_'+side,(1,0,0),max(0,-sign*math.sin(phase))*speed*.7)
  pose('Chest',(0,1,0),math.sin(phase)*(.015 if speed==0 else .035))
  for bone in rig.pose.bones:bone.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=bone.name)
  rig.pose.bones['Hips'].location.z=math.sin(phase*2)*(.006 if speed==0 else .018);rig.pose.bones['Hips'].keyframe_insert(data_path='location',frame=frame)
 rig.animation_data.action=None;track=rig.animation_data.nla_tracks.new();track.name=action.name;track.strips.new(action.name,1,action);track.mute=True
for bone in rig.pose.bones:bone.rotation_quaternion=Quaternion((1,0,0),0);bone.location=(0,0,0)
bpy.context.scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets/source/camouflage/rounded-character.blend'))
bpy.ops.export_scene.gltf(filepath=str(OUT/'rounded-character.glb'),export_format='GLB',export_animations=True,export_animation_mode='NLA_TRACKS',export_nla_strips=True)
print('CHARACTER',len(body.data.vertices),len(body.data.polygons))
# Shotgun: +Y in Blender becomes forward -Z in the exported glTF.
reset();steel=material('Blued steel',(.035,.045,.055),.82,.29);rubber=material('Black grip',(.022,.027,.031),.08,.72);silver=material('Polished fittings',(.42,.47,.49),.9,.23)
colors=[material('Paint '+n,c,.45,.3)for n,c in [('magenta',(.93,.01,.60)),('violet',(.36,.025,.95)),('cyan',(.01,.75,.9)),('lime',(.25,.9,.04)),('yellow',(.96,.8,.015)),('orange',(1,.18,.02))]]
def box(name,loc,size,mat,bevel=.015):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.dimensions=size;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(mat)
 if bevel:
  m=o.modifiers.new('Machined edges','BEVEL');m.width=bevel;m.segments=3;bpy.ops.object.modifier_apply(modifier=m.name)
 for p in o.data.polygons:p.use_smooth=True
 try:m=o.modifiers.new('Weighted face normals','WEIGHTED_NORMAL');bpy.ops.object.modifier_apply(modifier=m.name)
 except:pass
 return o
def tube(name,a,b,r,mat):
 a,b=Vector(a),Vector(b);bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=r,depth=(b-a).length,location=(a+b)/2);o=bpy.context.object;o.name=name;o.rotation_mode='QUATERNION';o.rotation_quaternion=(b-a).to_track_quat('Z','Y');o.data.materials.append(mat)
 for p in o.data.polygons:p.use_smooth=True
 bevel=o.modifiers.new('Edge rounds','BEVEL');bevel.width=.002;bevel.segments=2;bpy.ops.object.modifier_apply(modifier=bevel.name)
 return o
# Local coordinates: x across, y along barrel, z up (becomes glTF y).
receiver=box('Receiver',(0,-.07,.165),(.09,.40,.12),steel)
box('Receiver paint magenta',(.0455,-.03,.18),(.0008,.12,.065),colors[0],.004);box('Receiver paint lime',(-.0455,.02,.18),(.0008,.13,.065),colors[3],.004)
box('Ejection port',(.047,-.02,.185),(.006,.12,.045),rubber,.004);box('Bolt',(.052,-.015,.185),(.005,.07,.028),silver,.003)
# Pistol grip slants down and back.
grip=box('Pistol grip',(0,-.30,.015),(.085,.095,.20),rubber,.02);grip.rotation_euler.x=-.26
for i in range(5):box('Grip rib '+str(i),(0,-.35+i*.003,-.055+i*.027),(.088,.012,.01),silver,.002)
# Open trigger guard, not a solid lump.
tube('Trigger guard L',(-.037,-.23,.12),(-.037,-.24,.025),.007,silver);tube('Trigger guard R',(.037,-.23,.12),(.037,-.24,.025),.007,silver);tube('Trigger guard bottom',(-.037,-.24,.025),(.037,-.24,.025),.007,silver);tube('Trigger',(0,-.215,.115),(0,-.235,.07),.006,steel)
# Upper barrel and lower magazine tube, with dark recessed muzzles.
tube('Upper barrel',(0,.10,.195),(0,1.04,.195),.025,steel);tube('Magazine tube',(0,.12,.115),(0,.99,.115),.023,steel)
for z,y,r in [(.195,1.041,.023),(.115,.991,.021)]:tube('Dark muzzle',(0,y,z),(0,y+.002,z),r,rubber)
for y in [.70,.98]:
 tube('Barrel band',(0,y-.01,.195),(0,y+.01,.195),.028,silver)
box('Front sight',(0,.94,.226),(.012,.04,.025),steel,.003)
# A child group whose origin remains at zero so the existing pump animation can translate it.
pump=bpy.data.objects.new('pump',None);bpy.context.collection.objects.link(pump)
body=box('Fore-end',(0,.29,.113),(.105,.31,.095),rubber,.025);body.parent=pump
for i in range(11):
 y=.15+i*.027;rib=box('Pump rib '+str(i),(0,y,.113),(.116,.014,.105),colors[0]if i<3 else colors[1]if i>8 else steel,.007);rib.parent=pump
# Broken rainbow paint patches across the receiver, echoing the supplied reference.
for i in range(20):
 y=-.23+i*.023;patch=box('Paint stripe '+str(i),((-.0455 if i%2 else .0455),y,.18+math.sin(i*2)*.025),(.0008,.035,.035),colors[(i//3)%len(colors)],.006)
 patch.rotation_euler.x=math.sin(i)*.3
for i in range(6):
 box('Top paint mark '+str(i),(.015*math.sin(i),-.19+i*.055,.2255),(.052,.04,.0008),colors[i],.003)
# Model metadata for muzzle flashes and grip target authoring.
root=bpy.data.objects.new('Reference_Shotgun',None);bpy.context.collection.objects.link(root)
for obj in list(bpy.context.scene.objects):
 if obj!=root and not obj.parent:obj.parent=root
root['muzzle']=[0,.195,-1.045];root['reference_reconstruction']=True
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets/source/camouflage/rainbow-shotgun.blend'))
bpy.ops.export_scene.gltf(filepath=str(OUT/'rainbow-shotgun.glb'),export_format='GLB',export_animations=False)
print('SHOTGUN',sum(len(o.data.polygons)for o in bpy.context.scene.objects if o.type=='MESH'))
