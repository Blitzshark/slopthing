"""Author and bake in-place horror locomotion/actions with Blender IK on the uploaded rigs."""
import bpy,math,os
from mathutils import Vector,Quaternion,Matrix
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for kind,src,height in [('survivor','assets/source/returned/survivor/HumanTemplate.fbx',1.8),('monster','assets/source/returned/monster/Monster_001.fbx',2.25)]:
 if os.environ.get('ANIMATE_KIND') and kind!=os.environ['ANIMATE_KIND']:continue
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.fbx(filepath=ROOT+'/'+src,use_anim=False)
 arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE');arm.animation_data_clear()
 for action in list(bpy.data.actions):bpy.data.actions.remove(action)
 bones=arm.pose.bones
 for b in bones:b.rotation_mode='QUATERNION';b.matrix_basis=Matrix.Identity(4)
 bpy.context.view_layer.update()
 human=kind=='survivor'
 def bn(s):return 'mixamorig:'+s if human else s
 head=bones[bn('Head')if human else'head'];hips=bones[bn('Hips')if human else'root']
 def world(b,tail=False):return arm.matrix_world@(b.tail if tail else b.head)
 up=(world(head)-world(hips)).normalized() if human else Vector((0,0,1))
 feet=[bones[bn(side+'Foot')if human else'foot.'+side[0]]for side in ['Left','Right']]
 toes=[bones[bn(side+'ToeBase')if human else'toe.'+side[0]]for side in ['Left','Right']]
 forward=sum((world(t)-world(f)for t,f in zip(toes,feet)),Vector());forward-=up*forward.dot(up);forward.normalize();right=forward.cross(up).normalized()
 allpts=[o.matrix_world@Vector(c)for o in bpy.context.scene.objects if o.type=='MESH'for c in o.bound_box];rawheight=max(p.z for p in allpts)-min(p.z for p in allpts);unit=rawheight/height
 wp=lambda x,y,z:right*(x*unit)+up*(y*unit)+forward*(z*unit)
 inv=arm.matrix_world.inverted().to_3x3();resthip=world(hips if human else bones['spine_01']);feetrest=[world(f)for f in feet]
 targets=[];constraints=[]
 for side,sign,foot in zip(['Left','Right'],[-1,1],feet):
  for limb in ['leg','arm']:
   if human:bone=bones[bn(side+('Leg'if limb=='leg'else'ForeArm'))];count=2
   else:bone=bones[('shin_02.'if limb=='leg'else'forearm_03.')+side[0]];count=4 if limb=='leg'else 6
   t=bpy.data.objects.new(side+'_'+limb+'_IK',None);pole=bpy.data.objects.new(side+'_'+limb+'_pole',None);bpy.context.collection.objects.link(t);bpy.context.collection.objects.link(pole)
   if limb=='leg':pole.location=resthip+wp(sign*.2,-.4,.9)
   else:pole.location=resthip+wp(sign*.8,.05,-.08)
   c=bone.constraints.new('IK');c.target=t;c.pole_target=pole;c.chain_count=count;c.use_stretch=False;c.iterations=64
   targets.append((side,sign,limb,t));constraints.append((bone,c,pole))
 def rotate(name,axis,angle):
  b=bones.get(name)
  if b:
   local=b.bone.matrix_local.to_quaternion().inverted()@(arm.matrix_world.to_quaternion().inverted()@axis);b.rotation_quaternion=Quaternion(local,angle)
 clips=[('idle',64),('walk',26),('run',20),('crouch',64),('crouchwalk',34),('interact',48),('revive',48),('death',44),('injured',64),('injuredwalk',32)]if human else [('Idle',64),('Walk',32),('Run',24),('Stalk',48),('Attack',32),('AttackLeft',32),('AttackRight',32),('Search',72),('Sense',38),('Roar',44),('Stunned',36)]
 actions=[]
 for name,frames in clips:
  act=bpy.data.actions.new(name);arm.animation_data_create().action=act;actions.append(act);mode=name.lower()
  for frame in range(frames+1):
   bpy.context.scene.frame_set(frame);t=frame/frames;sine=math.sin(t*math.tau)
   for b in bones:b.matrix_basis=Matrix.Identity(4)
   bpy.context.view_layer.update()
   crouch=mode in ['crouch','crouchwalk','revive','death'];moving=mode in ['walk','run','crouchwalk','injuredwalk','stalk'];running=mode=='run';collapse=(t*t*(3-2*t))if mode=='death'else 0
   drop=.36 if crouch else .08 if running else .04 if moving else 0
   if mode=='death':drop=.72*collapse
   bob=(.018 if running else .008)*math.cos(t*math.tau*2)if moving else .003*sine
   hipdelta=wp(.014*sine if moving else .002*sine,-drop+bob,.06 if running else 0)
   mat=hips.matrix.copy();mat.translation+=inv@hipdelta;hips.matrix=mat
   lean=.2 if crouch else .12 if running else .05 if moving else .015
   if mode=='search':lean=.17+.045*math.sin(t*math.pi*2)
   if mode=='death':lean=.6*collapse
   if mode=='stunned':lean=-.19*math.sin(math.pi*t)
   if mode.startswith('injured'):lean=.17
   if mode=='interact':lean=.14
   rotate(bn('Spine1')if human else'spine_02',right,lean)
   rotate(bn('Spine2')if human else'spine_03',up,sine*.045 if moving else .012*sine)
   rotate(bn('Head')if human else'head',up,.035*math.sin(t*math.tau))
   if not human:rotate('jaw',right,.08+(.42*math.sin(math.pi*t)if mode=='roar'else .02*sine))
   for side,sign,limb,target in targets:
    if limb=='leg':
     index=0 if side=='Left'else 1;u=(t+(0 if index==0 else .5))%1
     stride=.58 if running else .35 if moving else 0
     if crouch:stride=.18 if moving else 0
     if u<.58:fz=stride*(1-2*u/.58);lift=0
     else:q=(u-.58)/.42;fz=-stride+2*stride*q*q*(3-2*q);lift=(.15 if running else .09)*math.sin(math.pi*q)
     if not moving:fz=lift=0
     if mode=='injuredwalk' and index==0:fz*=.72;lift*=.65
     if mode=='death':fz=.1*collapse;lift=0
     target.location=feetrest[index]+wp(0,lift,fz)
    else:
     swing=math.sin((t+(0 if side=='Left'else .5))*math.tau)
     x=sign*(.27 if human else .44);y=.20 if human else .06;z=.25 if human else .16
     if human and side=='Right':x=.22;y=.34;z=.3
     if moving:
      if not human or side=='Left':z+=swing*(.18 if running else .1)
      y+=abs(swing)*.025
     if crouch:y-=.22;z+=.05
     if mode.startswith('injured') and side=='Left':x=-.1;y=.05;z=.18
     if mode=='interact':y=.3;z=.47+.025*sine
     if mode=='revive':y=-.42;z=.4+.02*sine
     if mode=='death':y=-.72*collapse;z=.42*collapse
     if mode in ['attack','attackleft','attackright']:
      active=(side=='Left')if mode=='attackleft'else(side=='Right')
      punch=math.sin(math.pi*min(1,t/.65))
      if active:x=sign*(.4-.3*punch);y=.2+.22*punch;z=.12+.8*punch
     if mode=='search':y=.27;z=.5+.04*sine
     if mode in ['sense','roar','stunned']:y=.5 if mode!='roar'else .7;z=.3;x=sign*.35
     target.location=resthip+hipdelta+wp(x,y,z)
   bpy.context.view_layer.update()
   captured={}
   for b in bones:
    captured[b.name]=b.bone.convert_local_to_pose(b.matrix,b.bone.matrix_local,parent_matrix=b.parent.matrix if b.parent else Matrix.Identity(4),parent_matrix_local=b.parent.bone.matrix_local if b.parent else Matrix.Identity(4),invert=True)
   for b in bones:
    b.matrix_basis=captured[b.name];b.keyframe_insert(data_path='location',frame=frame);b.keyframe_insert(data_path='rotation_quaternion',frame=frame);b.keyframe_insert(data_path='scale',frame=frame)
  print('BAKED',kind,name,flush=True)
 for b,c,pole in constraints:b.constraints.remove(c);bpy.data.objects.remove(pole,do_unlink=True)
 for side,sign,limb,t in targets:bpy.data.objects.remove(t,do_unlink=True)
 arm.animation_data.action=None
 for a in actions:
  track=arm.animation_data.nla_tracks.new();track.name=a.name;track.strips.new(a.name,0,a)
 for mat in bpy.data.materials:
  mat.use_nodes=True
  for n in mat.node_tree.nodes:
   if n.type=='BSDF_PRINCIPLED':
    n.inputs['Alpha'].default_value=1
    if not human:n.inputs['Base Color'].default_value=(.27,.17,.15,1);n.inputs['Roughness'].default_value=.44
 # Keep a unit-normalized parent; actors can apply their final measured height at runtime.
 meshes=[o for o in bpy.context.scene.objects if o.type=='MESH'];pts=[o.matrix_world@Vector(c)for o in meshes for c in o.bound_box]
 lo=Vector(tuple(min(p[i]for p in pts)for i in range(3)));hi=Vector(tuple(max(p[i]for p in pts)for i in range(3)));k=height/max(.01,(hi-lo).z)
 parent=bpy.data.objects.new('Returned_'+kind+'_Animated',None);bpy.context.collection.objects.link(parent)
 for o in list(bpy.context.scene.objects):
  if o!=parent and o.parent is None:o.parent=parent
 parent.scale=(k,k,k);parent.location=(-((lo.x+hi.x)/2)*k,-((lo.y+hi.y)/2)*k,-lo.z*k)
 bpy.ops.export_scene.gltf(filepath=ROOT+'/public/assets/returned_'+kind+'_animated.glb',export_format='GLB',export_animations=True,export_animation_mode='NLA_TRACKS')
 print('EXPORTED',kind,flush=True)
