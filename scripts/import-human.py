from pathlib import Path
root=Path(__file__).resolve().parents[1]
import bpy,json
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(root/'assets/source/j-toastie/HumanTemplate.fbx'))
print('HUMAN_INFO',json.dumps({'objects':[(o.name,o.type) for o in bpy.context.scene.objects], 'actions':[(a.name,a.frame_range[:]) for a in bpy.data.actions]}))
bpy.ops.export_scene.gltf(filepath=str(root/'public/models/human.glb'),export_format='GLB',export_animations=True,export_yup=True)
