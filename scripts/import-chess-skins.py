import bpy,json, pathlib
from mathutils import Vector
root=pathlib.Path(__file__).resolve().parents[1];out=root/'public/models/chess';out.mkdir(parents=True,exist_ok=True)
def clear():
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def save(objects,name,height):
 data=[];coords=[]
 for o in objects:
  if o.type!='MESH':continue
  m=o.to_mesh();m.calc_loop_triangles();vs=[];ns=[];colors=[]
  for tri in m.loop_triangles:
   material=o.material_slots[tri.material_index].material if o.material_slots else None
   color=list(material.diffuse_color[:3]) if material else [.55,.34,.17]
   for vi in tri.vertices:
    p=o.matrix_world@m.vertices[vi].co;n=o.matrix_world.to_3x3()@m.vertices[vi].normal
    p=Vector((p.x,p.z,-p.y));n=Vector((n.x,n.z,-n.y)).normalized();vs.extend(p);ns.extend(n);colors.extend(color);coords.append(p)
  data.append({'position':vs,'normal':ns,'color':colors});o.to_mesh_clear()
 lo=Vector(tuple(min(p[k] for p in coords) for k in range(3)));hi=Vector(tuple(max(p[k] for p in coords) for k in range(3)));scale=height/(hi.y-lo.y);cx=(lo.x+hi.x)/2;cz=(lo.z+hi.z)/2
 for d in data:
  for i in range(0,len(d['position']),3):
   d['position'][i]=round((d['position'][i]-cx)*scale,6);d['position'][i+1]=round((d['position'][i+1]-lo.y)*scale,6);d['position'][i+2]=round((d['position'][i+2]-cz)*scale,6)
  d['normal']=[round(x,5) for x in d['normal']]
 (out/(name+'.json')).write_text(json.dumps({'source':name,'meshes':data},separators=(',',':')))
 print('EXPORTED',name,len(coords))
clear();bpy.ops.wm.obj_import(filepath=str(root/'assets/source/chess-set/4.88_chess_scene.obj'))
for key,word,h in [('p','pawn',.9),('n','knight',1.25),('b','bishop',1.25),('r','rook',1.15),('q','queen',1.45),('k','king',1.55)]:
 options=[o for o in bpy.context.scene.objects if o.type=='MESH' and word in o.name.lower()];save([options[0]],key,h)
clear();bpy.ops.import_scene.fbx(filepath=str(root/'assets/source/king-sahur/Tung.fbx'));save(list(bpy.context.scene.objects),'sahur',1.55)
