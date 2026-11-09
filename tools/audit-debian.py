#!/usr/bin/env python3
"""Read-only exact-case audit; standard library only. No credentials or DB access."""
import os,re,json,posixpath,unicodedata,argparse
from pathlib import Path
from urllib.parse import unquote,urlsplit
ROOT=Path(__file__).resolve().parents[1]
SKIP={'.git','node_modules','vendor','.temp','.cache'}
files=[];directories=[]
for base,dirs,names in os.walk(ROOT):
 dirs[:]=[d for d in dirs if d not in SKIP]
 directories.append(Path(base).relative_to(ROOT).as_posix())
 files.extend((Path(base)/n).relative_to(ROOT).as_posix() for n in names)
physical=set(files+directories);fold={}
for p in physical:fold.setdefault(p.casefold(),[]).append(p)
result={'php_class_references':[],'case_collisions':[v for v in fold.values() if len(v)>1],'references':[],'php_dynamic':[],'php_classes':[]}
def check(source,line,ref,candidates,kind,optional=False):
 candidates=list(dict.fromkeys(posixpath.normpath(c) for c in candidates))
 for c in candidates:
  if c in physical:return {'source':source,'line':line,'reference':ref,'target':c,'kind':kind,'status':'exact'}
 for c in candidates:
  if c.casefold() in fold:return {'source':source,'line':line,'reference':ref,'target':fold[c.casefold()],'kind':kind,'status':'case_mismatch'}
 return {'source':source,'line':line,'reference':ref,'target':candidates,'kind':kind,'status':'optional_missing' if optional else ('test_fixture_required' if source.startswith(('backend/tests/','frontend/tests/')) and '/.temp' in '/'+candidates[0] else 'missing')}
def refs(source,text,pattern,kind):
 for m in re.finditer(pattern,text,re.M):
  ref=m.group(1);line=text.count('\n',0,m.start())+1
  if re.match(r'^(?:https?:|data:|blob:|mailto:|#|plugin:)',ref) or '${' in ref:continue
  path=unquote(ref.split('?',1)[0].split('#',1)[0])
  if not path:continue
  if kind=='js' and not path.startswith(('.', '/')):continue
  parent=posixpath.dirname(source)
  if path.startswith('/sigae/'):candidates=['frontend/dist/'+path[7:],'frontend/public/'+path[7:]]
  elif path.startswith('/'):candidates=['frontend/'+path[1:],'frontend/public/'+path[1:]]
  else:
   candidates=[posixpath.join(parent,path)]
   if source.startswith('frontend/'):
    candidates += ['frontend/public/'+path.lstrip('./')]
  if kind=='js':candidates += [c+'.js' for c in candidates[:]]+[c+'/index.js' for c in candidates[:]]
  result['references'].append(check(source,line,ref,candidates,kind))
for source in files:
 p=ROOT/source
 if p.suffix.lower() not in {'.js','.jsx','.ts','.tsx','.vue','.html','.css','.php'}:continue
 if p.name.startswith('.env'):continue
 text=p.read_text(encoding='utf-8-sig',errors='replace')
 if p.suffix in {'.js','.jsx','.ts','.tsx','.vue','.html'}:
  refs(source,text,r'''\b(?:import|export)\s+(?:[^;'"\n]*?\s+from\s*)?['"]([^'"\n]+)['"]''','js')
  refs(source,text,r'''\bimport\s*\(\s*['"]([^'"\n]+)['"]''','js')
  refs(source,text,r'''\bnew\s+URL\(\s*['"]([^'"\n]+)['"]\s*,\s*import\.meta\.url''','js')
 if p.suffix in {'.html','.vue'}:
  refs(source,text,r'''\b(?:src|href)\s*=\s*["']([^"']+)["']''','html')
 if p.suffix=='.css':
  refs(source,text,r'''url\(\s*['"]?([^'"\s)]+)''','css')
  # Bare CSS imports are packages (e.g. tailwindcss), not relative files.
  refs(source,text,r'''@import\s+['"]((?:\.|/)[^'"]+)['"]''','css')
 if p.suffix=='.php':
  for m in re.finditer(r'''\b(require_once|include_once|require|include)\b\s*(?:\(\s*)?([^;\n]+)''',text):
   expr=m.group(2);line=text.count('\n',0,m.start())+1
   literal=re.match(r'''__DIR__\s*\.\s*['"]([^'"]+)['"]\s*\)?\s*$''',expr)
   if literal:
    ref=literal.group(1);target=posixpath.dirname(source)+'/'+ref.lstrip('/')
    result['references'].append(check(source,line,ref,[target],'php_include',ref=='/vendor/autoload.php'))
   else:result['php_dynamic'].append({'source':source,'line':line,'operation':m.group(1),'expression':expr})
  for m in re.finditer(r'''\b(file_exists|is_file|is_dir|file_get_contents|fopen|readfile|realpath)\s*\(\s*(__DIR__\s*\.\s*['"]([^'"]+)['"]|[^,;\n]+)''',text):
   line=text.count('\n',0,m.start())+1
   if m.group(3):result['references'].append(check(source,line,m.group(3),[posixpath.dirname(source)+'/'+m.group(3).lstrip('/')],'php_file',source.endswith('bootstrap.php')))
   else:result['php_dynamic'].append({'source':source,'line':line,'operation':m.group(1),'expression':m.group(2)})
  if source.startswith('backend/app/'):
   ns=re.search(r'namespace\s+([\w\\]+)\s*;',text);cls=re.search(r'\b(?:class|interface|trait)\s+(\w+)',text)
   if ns and cls:
    expected='backend/app/'+(ns.group(1)+'\\'+cls.group(1))[4:].replace('\\','/')+'.php'
    result['php_classes'].append({'class':ns.group(1)+'\\'+cls.group(1),'actual':source,'expected':expected,'exact':source==expected})
asset_roots=['frontend/public/','frontend/src/assets/','frontend/dist/','docs/img-logos/']
result['static_files']=[{'path':p,'uppercase':any(c.isupper() for c in posixpath.basename(p)),'generated':p.startswith('frontend/dist/'),'extension_uppercase':Path(p).suffix!=Path(p).suffix.lower()} for p in files if any(p.startswith(root) for root in asset_roots)]
result['uppercase_source_assets']=[p for p in result['static_files'] if p['uppercase'] and not p['generated']]
result['summary']={'physical_files':len(files),'references_checked':len(result['references']),'exact':sum(r['status']=='exact' for r in result['references']),'case_mismatches':sum(r['status']=='case_mismatch' for r in result['references']),'missing':sum(r['status']=='missing' for r in result['references']),'php_classes':len(result['php_classes']),'php_class_mismatches':sum(not r['exact'] for r in result['php_classes']),'dynamic_php_review_required':len(result['php_dynamic'])}

classes={c['class'].casefold():c['class'] for c in result['php_classes']}
for source in [p for p in files if p.endswith('.php')]:
 text=(ROOT/source).read_text(encoding='utf-8-sig',errors='replace')
 names=[(m.group(0).lstrip('\\'),text.count('\n',0,m.start())+1) for m in re.finditer(r'(?<![\w\\])\\?App\\(?:[A-Za-z_]\w*\\)*[A-Za-z_]\w*',text)]
 for m in re.finditer(r'use\s+(App\\[\w\\]+)\\\{([^}]+)\}',text):
  names.extend((m.group(1)+'\\'+name.strip().split()[0],text.count('\n',0,m.start())+1) for name in m.group(2).split(','))
 for name,line in names:
  expected=classes.get(name.casefold())
  if expected:result['php_class_references'].append({'source':source,'line':line,'reference':name,'expected':expected,'exact':name==expected})
result['summary']['php_class_references']=len(result['php_class_references'])
result['summary']['php_class_reference_mismatches']=sum(not r['exact'] for r in result['php_class_references'])

args=argparse.ArgumentParser();args.add_argument('--output',default='.temp/debian-audit.json');a=args.parse_args();out=ROOT/a.output;out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps(result['summary'],ensure_ascii=False));print('Report:',out.relative_to(ROOT))
