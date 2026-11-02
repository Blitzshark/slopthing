"""Convert the user's readable horror assets; author motion for the unanimated monster rig."""
import bpy,os,math,json
from mathutils import Vector
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
meta=[]
for key,path,height in [('locker','locker/locker.obj',2.2),('flashlight','flashlight/model.obj',.27),('monster','monster/Monster_001.fbx',2.25)]:
 bpy.ops.wm.read_factory_settings(use_empty=True);src=ROOT+'/assets/source/returned/'+path
 if src.endswith('.fbx'):bpy.ops.import_scene.fbx(filepath=src,use_anim=False)
 else:bpy.ops.wm.obj_import(filepath=src)
 meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
 for m in bpy.data.materials:
  m.diffuse_color=(*m.diffuse_color[:3],1)
  if m.use_nodes:
   for n in m.node_tree.nodes:
    if n.type=='BSDF_PRINCIPLED':
     n.inputs['Alpha'].default_value=1
     if key=='monster':n.inputs['Base Color'].default_value=(.22,.14,.13,1);n.inputs['Roughness'].default_value=.4
 def bounds():
  bpy.context.view_layer.update();pts=[o.matrix_world@Vector(v)for o in meshes for v in o.bound_box]
  return Vector(tuple(min(p[i]for p in pts)for i in range(3))),Vector(tuple(max(p[i]for p in pts)for i in range(3)))
 parent=bpy.data.objects.new('Returned_'+key,None);bpy.context.collection.objects.link(parent)
 for o in list(bpy.context.scene.objects):
  if o!=parent and not o.parent:o.parent=parent
 lo,hi=bounds();size=hi-lo;k=height/(max(size) if key=='flashlight' else max(.001,size.z));parent.scale=(k,k,k);lo,hi=bounds();parent.location=(-(lo.x+hi.x)/2,-(lo.y+hi.y)/2,-lo.z)
 if key=='monster':
  arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE');anim=arm.animation_data_create()
  for name,frames in [('Idle',60),('Walk',30),('Run',22),('Attack',24),('Search',60),('Stunned',40)]:
   action=bpy.data.actions.new(name);anim.action=action
   for f in range(frames+1):
    t=f/frames;wave=math.sin(t*math.tau)
    for bone in arm.pose.bones:bone.rotation_mode='XYZ';bone.rotation_euler=(0,0,0)
    def rot(n,x=0,y=0,z=0):
     b=arm.pose.bones.get(n)
     if b:b.rotation_euler=(x,y,z);b.keyframe_insert(data_path='rotation_euler',frame=f)
    rot('spine_02',.04+wave*.018);rot('head',.03,wave*.04);rot('jaw',.1+wave*.035)
    for side,sign in [('L',1),('R',-1)]:
     gait=wave*sign if name in ['Walk','Run']else 0
     rot('upper_arm_01.'+side,gait*.25,0,sign*.26);rot('forearm_01.'+side,-.25)
     rot('thigh_01.'+side,gait*(.38 if name=='Walk'else .55));rot('shin_01.'+side,max(0,-gait)*.5)
     if name=='Attack':rot('upper_arm_01.'+side,-math.sin(t*math.pi)*1.05,0,sign*.26);rot('forearm_01.'+side,-.5*math.sin(t*math.pi))
    if name=='Search':rot('spine_02',math.sin(t*math.pi)*.22);rot('neck',.1,math.sin(t*math.pi)*.2)
    if name=='Stunned':rot('spine_02',-.2+wave*.03);rot('head',-.3)
   anim.action=None;track=anim.nla_tracks.new();track.name=name;track.strips.new(name,0,action)
 for o in bpy.context.scene.objects:
  if o.type=='ARMATURE' and o.animation_data:o.animation_data.action=None
 out=ROOT+'/public/assets/returned_'+key+'.glb'
 bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_animations=key=='monster',export_animation_mode='NLA_TRACKS')
 lo,hi=bounds();meta.append({'id':key,'source':'assets/source/returned/'+path,'dimensions':list(hi-lo)})
 print('RETURNED_EXPORT',key,flush=True)
json.dump(meta,open(ROOT+'/assets/source/returned/conversion.json','w'),indent=2)
