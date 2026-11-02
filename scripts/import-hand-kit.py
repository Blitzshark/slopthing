"""Blender conversion for the user hand and 3Dexter Horror Kit. No source scripts are executed."""
import bpy,os,json,math,numpy as np
from mathutils import Vector,Matrix
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KIT=ROOT+'/assets/source/horror-kit/HorrorKit_3Dexter'
records=[]
def export(name,sources):
 out=ROOT+'/public/assets/'+name+'.glb'
 bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_animations=False,export_morph=True)
 records.append({'file':name+'.glb','sources':sources})
 print('EXPORTED',name,flush=True)
# The supplied mesh includes its forearm. Keep its topology and author a grip shape, rather than
# scaling old fingers or substituting the old FPS-arm geometry.
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.obj_import(filepath=ROOT+'/assets/source/returned-hand/hand.obj')
hand=next(o for o in bpy.context.scene.objects if o.type=='MESH');hand.name='Nouri_RightForearm'
for mat in hand.data.materials:
 mat.use_nodes=True
 for n in mat.node_tree.nodes:
  if n.type=='BSDF_PRINCIPLED':n.inputs['Base Color'].default_value=(.55,.31,.22,1);n.inputs['Roughness'].default_value=.72;n.inputs['Alpha'].default_value=1;n.inputs['Transmission Weight'].default_value=0;n.inputs['Metallic'].default_value=0;n.inputs['IOR'].default_value=1.45
# Source coordinates are centimetre-style units; the measured palm/forearm fits at this scale.
for v in hand.data.vertices:v.co=(v.co-Vector((8.6,6.65,-3.4)))*.024
hand.shape_key_add(name='Rest')
grip=hand.shape_key_add(name='FlashlightGrip')
for point in grip.data:
 x,y,z=point.co/.024+Vector((8.6,6.65,-3.4))
 if x>10.15 and z>-4.65:
  angle=min(2.75,(x-10.15)/1.1)
  point.co.x=(10.15+math.sin(angle)*1.1+(y-6.65)*math.sin(angle)-8.6)*.024
  point.co.y=(6.65-(1-math.cos(angle))*1.1+(y-6.65)*math.cos(angle)-6.65)*.024
 elif x>8.9 and z< -4.65:
  weight=min(1,(x-8.9)/1.3)
  point.co.y-=weight*.015
  point.co.z+=weight*.012
# Preserve smooth surface shading on the uploaded 528-vertex forearm.
for face in hand.data.polygons:face.use_smooth=True
grip.value=1
for name,pos in [('WristAnchor',(0,0,0)),('GripAnchor',(.0372,-.0264,0))]:
 anchor=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(anchor);anchor.parent=hand;anchor.location=pos
export('returned_nouri_hand',['assets/source/returned-hand/hand.obj','assets/source/returned-hand/hand.mtl'])
# The kit contains the same meshes twice with alternative UV layouts. Use Default once, and
# explicitly reconnect its included textures; the FBX's original workstation paths are not used.
for key,prefix,folder,height,forward in [('flashlight','Flashlight','Flashlight',.29,True),('radio','Radio','Radio',.27,False),('padlock','Lock_','Lock&Key',.24,False),('key','Key','Lock&Key',.14,False),('knife','Knife_','Knife',.3,False)]:
 bpy.ops.wm.read_factory_settings(use_empty=True)
 src=KIT+'/Mesh/FBX/PSXHorrorKit_Default.fbx';bpy.ops.import_scene.fbx(filepath=src,use_anim=False)
 chosen=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.name.startswith(prefix)]
 for o in list(bpy.context.scene.objects):
  if o not in chosen:bpy.data.objects.remove(o,do_unlink=True)
 bpy.context.view_layer.update()
 pts=np.array([tuple(o.matrix_world@v.co)for o in chosen for v in o.data.vertices]);center=(pts.min(axis=0)+pts.max(axis=0))/2
 cov=np.cov((pts-center).T);val,vec=np.linalg.eigh(cov);long=vec[:,2];thin=vec[:,0]
 # Longest axis becomes -Z for the torch, +Y for vertical props. The thin axis faces +Z.
 if forward:
  z=-long;y=thin;x=np.cross(y,z);x/=np.linalg.norm(x);y=np.cross(z,x);basis=np.stack([x,y,z])
 else:
  y=long;z=thin;x=np.cross(y,z);x/=np.linalg.norm(x);z=np.cross(x,y);basis=np.stack([x,y,z])
 rot=Matrix(basis.tolist());world={o:o.matrix_world.copy()for o in chosen}
 for o in chosen:
  for v in o.data.vertices:v.co=rot@(world[o]@v.co-Vector(center))
  o.parent=None;o.matrix_world=Matrix.Identity(4)
 allv=[v.co for o in chosen for v in o.data.vertices];lo=Vector(tuple(min(v[i]for v in allv)for i in range(3)));hi=Vector(tuple(max(v[i]for v in allv)for i in range(3)))
 scale=height/((hi-lo).z if forward else (hi-lo).y)
 offset=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2 if forward else lo.y,(lo.z+hi.z)/2))
 imagepath=KIT+'/Textures/Default/'+folder+'/'+{'Lock&Key':'LockAndKey'}.get(folder,folder)+'_Tex_512.png'
 image=bpy.data.images.load(imagepath);image.pack()
 mat=bpy.data.materials.new('3Dexter_'+key);mat.use_nodes=True;bsdf=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED');tex=mat.node_tree.nodes.new('ShaderNodeTexImage');tex.image=image;tex.interpolation='Closest';mat.node_tree.links.new(tex.outputs['Color'],bsdf.inputs['Base Color']);bsdf.inputs['Roughness'].default_value=.7;bsdf.inputs['Alpha'].default_value=1
 for o in chosen:
  for v in o.data.vertices:
   v.co=(v.co-offset)*scale
   if forward:v.co.x=-v.co.x;v.co.z=-v.co.z
   v.co=Vector((v.co.x,-v.co.z,v.co.y))
  o.data.materials.clear();o.data.materials.append(mat)
  for p in o.data.polygons:p.material_index=0
 export('kit_'+key,['assets/source/horror-kit/HorrorKit_3Dexter/Mesh/FBX/PSXHorrorKit_Default.fbx',os.path.relpath(imagepath,ROOT)])
json.dump(records,open(ROOT+'/assets/source/returned-hand/conversion.json','w'),indent=2)
