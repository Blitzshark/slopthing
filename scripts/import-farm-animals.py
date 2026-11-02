"""Blender: import the user-uploaded FBXs and retain their armatures/actions."""
import bpy, os, json, math
from mathutils import Vector
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
heights={'Cow':1.4,'Horse':1.8,'Llama':1.7,'Pig':.75,'Pug':.5,'Sheep':.95,'Zebra':1.65,'Alpaca':1.65,'Bull':1.45,'Deer':1.45,'Donkey':1.5,'Fox':.6,'Husky':.8,'ShibaInu':.65,'Stag':1.8,'WhiteHorse':1.8,'Wolf':.9}
metadata={}
for name,height in heights.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    animated=name not in ['Llama','Pig','Pug','Sheep','Zebra']
    directory='animated-animals' if animated else 'farm-animals'
    folder={'ShibaInu':'Shiba Inu','WhiteHorse':'White Horse'}.get(name,name)
    filename={'WhiteHorse':'Horse_White'}.get(name,name)
    path=os.path.join(ROOT,'assets','source',directory,folder+'.glb',filename+'.fbx')
    bpy.ops.import_scene.fbx(filepath=path,use_anim=True)
    for mat in bpy.data.materials:
        mat.diffuse_color=(*mat.diffuse_color[:3],1)
        if mat.use_nodes:
            for n in mat.node_tree.nodes:
                if n.type=='BSDF_PRINCIPLED': n.inputs['Alpha'].default_value=1
    meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
    def bounds():
        pts=[o.matrix_world@Vector(v) for o in meshes for v in o.bound_box]
        return Vector(tuple(min(p[i] for p in pts) for i in range(3))),Vector(tuple(max(p[i] for p in pts) for i in range(3)))
    lo,hi=bounds();size=hi-lo
    parent=bpy.data.objects.new('Farm_'+name,None);bpy.context.collection.objects.link(parent)
    for o in list(bpy.context.scene.objects):
        if o!=parent and o.parent is None:o.parent=parent
    # Blender Z is vertical. Export converts to glTF Y-up; glTF -Z faces forward.
    if size.x>size.y:parent.rotation_euler.z=math.pi/2
    bpy.context.view_layer.update();lo,hi=bounds();size=hi-lo
    k=height/max(size.z,.001);parent.scale=(k,k,k)
    bpy.context.view_layer.update();lo,hi=bounds();parent.location.x-=(lo.x+hi.x)/2;parent.location.y-=(lo.y+hi.y)/2;parent.location.z-=lo.z
    bpy.context.view_layer.update();lo,hi=bounds();size=hi-lo
    metadata[name.lower()]={'w':round(size.x,4),'h':round(size.z,4),'d':round(size.y,4),'actions':[a.name for a in bpy.data.actions],'source':os.path.relpath(path,ROOT),'pack':'Animated Animal Pack-zip.zip' if animated else 'Farm Animal Pack-zip.zip'}
    # Export each imported take as a separate NLA track, rather than only the active take.
    for obj in bpy.context.scene.objects:
        if obj.type=='ARMATURE':
            anim=obj.animation_data_create()
            anim.action=None
            for track in list(anim.nla_tracks):anim.nla_tracks.remove(track)
            seen=set()
            for action in sorted(bpy.data.actions,key=lambda a:len(a.name)):
                take=action.name.split('|')[-1]
                if take not in ['Idle','Idle_2','Idle_Headlow','Walk','WalkSlow','Run','Gallop','Eating','Jump','Death'] or take in seen:continue
                seen.add(take)
                track=anim.nla_tracks.new();track.name=action.name
                track.strips.new(action.name,int(action.frame_range[0]),action)
    out=os.path.join(ROOT,'public','assets','farm_'+name.lower()+'.glb')
    bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_animations=True,export_yup=True,export_animation_mode='NLA_TRACKS')
    print('FARM_EXPORT',name,metadata[name.lower()],flush=True)
with open(os.path.join(ROOT,'public','assets','farm-sizes.json'),'w') as f:json.dump(metadata,f,indent=2)
