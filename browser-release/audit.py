from pathlib import Path
import re, json,hashlib
root=Path("static/DevOps")
html=(root/"index.html").read_bytes()
top=json.load(open("content/service-route.json"))
routes=['workshop','academy','career','labs']+['workshop/'+t['id'] for t in top]+['lesson/'+l['id'] for l in json.load(open("content/lessons/index.json"))]
assert len(routes)==111==len(set(routes))
for route in routes:
 assert re.fullmatch('[a-z0-9/-]+',route)
 p=root/route/"index.html";p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(html)
(root/'.nojekyll').touch()
assets=list((root/'assets').iterdir())
assert {a.suffix for a in assets}=={'.css','.js'} and len(assets)==2
assert set(p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file())=={r+'/index.html' for r in routes}|{'index.html','licenses.txt','.nojekyll'}|{'assets/'+a.name for a in assets}
js=next(a for a in assets if a.suffix=='.js').read_text()
assert all(t['title'] in js for t in top)
for p in [root/'index.html',*assets,root/'licenses.txt']:
 s=p.read_text()
 print(p,hashlib.sha256(p.read_bytes()).hexdigest())
 print('email patterns',list(set(re.findall(r'[\w.+-]+@[\w.-]+\.[a-z]+',s)))[:8])
 if p.suffix=='.js':print('URLs',list(set(re.findall(r'https?://[a-zA-Z0-9.:-]+',s)))[:20])
 hits=re.findall(r'(?i)gh[pousr]_[0-9a-z]{12}|github_pat_|\.env\b|/Users/|\.local/|supabase|token=|password=|VITE_|127\.0\.0\.1:4318|secret[_-]key|BEGIN [A-Z ]*KEY|/workspace/|incident-report|\.jsonl|devops-academy-v1|__academy/receipt|publish-release\.py|sourceMappingURL',s)
 print("sensitive matches",set(hits))
print("public files",sum(f.is_file() for f in root.rglob('*')))
