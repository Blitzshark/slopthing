import bpy,json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
for name in ['generator','knife']:
 bpy.ops.wm.read_factory_settings(use_empty=True)
 file=next((root/'assets/source'/name).glob('*.fbx'))
 bpy.ops.import_scene.fbx(filepath=str(file))
 print('PROP',name,[(o.name,o.type) for o in bpy.context.scene.objects])
 bpy.ops.export_scene.gltf(filepath=str(root/'public/models'/(name+'.glb')),export_format='GLB',export_animations=False)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(root/'assets/source/demon/Demon.fbx'))
keep=['Come-out1','Come-out2','Idle1','Walk1','Run1','Punch1','Throw','Death']
for action in list(bpy.data.actions):
 if not any(action.name.endswith(x) for x in keep):bpy.data.actions.remove(action,do_unlink=True)
for obj in bpy.context.scene.objects:
 if obj.type=='ARMATURE':
  obj.animation_data_create()
  obj.animation_data.action=None
  for track in list(obj.animation_data.nla_tracks):obj.animation_data.nla_tracks.remove(track)
  for action in bpy.data.actions:
   track=obj.animation_data.nla_tracks.new();track.name=action.name
   track.strips.new(action.name, int(action.frame_range[0]), action)
   track.mute=True
 if obj.type=='MESH':
  for mat in obj.data.materials:
   if mat:
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    for node in list(nodes):
     if node.type=='TEX_IMAGE':nodes.remove(node)
    shader=next((n for n in nodes if n.type=='BSDF_PRINCIPLED'),None)
    if shader:shader.inputs['Base Color'].default_value=(.23,.16,.2,1);shader.inputs['Roughness'].default_value=.82
bpy.ops.export_scene.gltf(filepath=str(root/'public/models/demon.glb'),export_format='GLB',export_animations=True,export_animation_mode='NLA_TRACKS',export_nla_strips=True)
print('EXPORTED_DEMON',[(a.name,a.frame_range[:]) for a in bpy.data.actions])
