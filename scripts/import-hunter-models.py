"""Blender: bake the user-uploaded weapon/decor meshes for local GLB delivery."""
import bpy,os,json
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for entry in json.load(open(ROOT+'/assets/source/hunter-uploads/imports.json')):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    path=ROOT+'/'+entry['source']
    if path.endswith('.fbx'):bpy.ops.import_scene.fbx(filepath=path,use_anim=False)
    else:bpy.ops.wm.obj_import(filepath=path)
    for mat in bpy.data.materials:
        mat.diffuse_color=(*mat.diffuse_color[:3],1)
        if mat.use_nodes:
            for n in mat.node_tree.nodes:
                if n.type=='BSDF_PRINCIPLED':n.inputs['Alpha'].default_value=1
    meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes:o.select_set(True)
    bpy.context.view_layer.objects.active=meshes[0]
    bpy.ops.object.convert(target='MESH')
    for o in meshes:
        matrix=o.matrix_world.copy();o.parent=None;o.matrix_world=matrix
    for o in list(bpy.context.scene.objects):
        if o.type!='MESH':bpy.data.objects.remove(o,do_unlink=True)
    bpy.ops.export_scene.gltf(filepath=ROOT+'/public/assets/hunter_'+entry['id']+'.glb',export_format='GLB',export_animations=False)
    print('HUNTER_EXPORT',entry['id'],flush=True)
