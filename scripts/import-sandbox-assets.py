"""Import verified CC0 Poly Pizza models from the retained asset archive."""
import tarfile,json,hashlib,pathlib,argparse
root=pathlib.Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser();parser.add_argument('--archive',required=True);args=parser.parse_args()
names='blob_bird blob_alien blob_yeti chest coin crystal gem_pink tank tank_heavy frog crab slime_green slime_pink ghost mushroom_imp bee dragon_whelp pebble_flyer jelly_flyer dino sword axe greatsword'.split()
source={a['id'].split('.')[-1]:a for a in json.load(open(root/'assets/source/sandbox-poly-pizza.json'))}
with tarfile.open(args.archive) as archive:
 index=json.load(archive.extractfile('package/library/index.json'))['assets'];manifest=[]
 for name in names:
  src=source[name]['source'];assert src['page'].startswith('https://poly.pizza/')
  key='style.lowpoly.'+name; entry=index[key];data=archive.extractfile('package/library/'+entry['path']).read()
  assert hashlib.sha256(data).hexdigest()==entry['sha256']
  dest=root/'public/assets'/('bb_'+name+'.glb');dest.write_bytes(data)
  manifest.append(dict(file=dest.name,asset=name,bytes=len(data),sha256=entry['sha256'],creator='Quaternius',license='CC0-1.0',sourcePage=src['page'],source=src,distribution='@netforge/asset-library-files@0.2.0',description=source[name]['line']))
 (root/'public/assets/sandbox-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
print('Imported',len(manifest),'verified Poly Pizza models')
