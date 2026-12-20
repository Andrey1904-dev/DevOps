from pathlib import Path
import re, json,hashlib
root=Path("static/DevOps")
html=(root/"index.html").read_bytes()
top=json.load(open("content/service-route.json"))
routes=['port-shift','workshop','academy','career','labs']+['workshop/'+t['id'] for t in top]+['lesson/'+l['id'] for l in json.load(open("content/lessons/index.json"))]
assert len(routes)==112==len(set(routes))
for route in routes:
 assert re.fullmatch('[a-z0-9/-]+',route)
 p=root/route/"index.html";p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(html)
(root/'.nojekyll').touch()
assets=list((root/'assets').iterdir())
assert {a.suffix for a in assets}=={'.css','.js','.png'} and len(assets)==4
assert {a.read_bytes() for a in assets if a.suffix=='.png'}=={Path('../packages/nexus-r1/art',n+'.png').read_bytes() for n in ('cover','lucia')}
assert set(p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file())=={r+'/index.html' for r in routes}|{'index.html','licenses.txt','.nojekyll'}|{'assets/'+a.name for a in assets}
js=next(a for a in assets if a.suffix=='.js').read_text()
assert all(t['title'] in js for t in top)
for p in [root/'index.html',*assets,root/'licenses.txt']:
 if p.suffix=='.png': continue
 s=p.read_text()
 print(p,hashlib.sha256(p.read_bytes()).hexdigest())
 print('email patterns',list(set(re.findall(r'[\w.+-]+@[\w.-]+\.[a-z]+',s)))[:8])
 if p.suffix=='.js':print('URLs',list(set(re.findall(r'https?://[a-zA-Z0-9.:-]+',s)))[:20])
 hits=re.findall(r'(?i)gh[pousr]_[0-9a-z]{12}|github_pat_|\.env\b|/Users/|\.local/|supabase|token=|password=|VITE_|127\.0\.0\.1:4318|secret[_-]key|BEGIN [A-Z ]*KEY|/workspace/|incident-report|\.jsonl|devops-academy-v1|__academy/receipt|publish-release\.py|sourceMappingURL',s)
 print("sensitive matches",set(hits))
print("public files",sum(f.is_file() for f in root.rglob('*')))

# Audit the public handoff without importing any private local checkers.
guides=json.load(open("content/junior.json"))
blocks=json.load(open("content/first-job.json"))
assert len(blocks)==7 and len(top)==42
assert len([lab for b in blocks for lab in b["labs"]])==20
assert sorted(g["id"] for g in guides)==list(range(1,10))
assert all(g["after"] in {b["topics"][-1] for b in blocks} for g in guides)
assert all(g["title"] in js and g["where"] and g["evidence"] and g["start"] for g in guides)
assert {g["id"]:g["parts"] for g in guides if g["parts"]}=={
    4:["compose"],5:["monitor"],6:["bash","python","sql"],7:["network","infra"],8:["exam"]}
assert not any(item in js for item in ("labs/junior/test_", "labs/junior/inside.py",
    "labs/junior/ticket.py", "observations.json", "/Users/", "/private/tmp/", "BEGIN PRIVATE KEY"))
print("Junior route: 9 guides, 8 separate technical checks, 20 original labs")

final=json.load(open("content/junior-final.json"))
assert len(final)==9 and {t["id"] for t in final}=={
    "ubuntu","repository","release","incident","ansible","plan","kube","signals","storage"}
for t in final:
    assert t["guide"] in range(1,10) and "lesson/"+t["lesson"] in routes
    assert len(set(t["answers"]))==len(t["answers"])==4
    assert len(set(t["cases"]))==len(t["cases"])==2
    assert t["title"] in js and all(t.values())
print("Junior final: four integrated, four extended, one optional")

# Check the build, without printing any answers.
for t in top:
    digest = hashlib.sha256((t['id']+'\n'+t['exam'][1]).encode()).hexdigest()
    assert digest in js, t['id']
    assert json.dumps(t['exam'],ensure_ascii=False,separators=(',',':')) not in js
assert 'Первая смена у порта' in js

assert 'Первое собеседование' in js and 'Чек №017' in js

# SDK source checks a literal key prefix. Reject actual private credentials.
assert not re.search(r'sb_secret_[A-Za-z0-9_-]+|eyJ[A-Za-z0-9_-]{20,}\.|/Users/macbook|127\.0\.0\.1:4567|PRIVATE KEY', js)
assert len(set(re.findall(r'sb_publishable_[A-Za-z0-9_-]{20,}',js)))==1
assert "connect-src https://diepjfzehaxqrklormgw.supabase.co;" in html.decode()

# The catalogue and mission route share IDs but have independent checks.
lessons = json.load(open("content/lessons/index.json"))
story = json.load(open("../packages/nexus-r1/story.json"))
missions = [m for chapter in story["chapters"] for m in chapter["missions"]]
assert len(lessons) == len({lesson["id"] for lesson in lessons}) == 65
assert len(missions) == len(top) == len({t["id"] for t in top}) == 42
seen, prompts = set(), set()
for lesson in lessons:
    tasks = lesson["practiceTasks"]
    assert tasks and [t["id"] for t in tasks] == lesson["assessmentIds"], lesson["id"]
    for task in tasks:
        options = task["options"]
        ids = {o["id"] for o in options}
        labels = {o["text"].strip().casefold() for o in options}
        correct = task["correctOptionIds"]
        assert len(ids) == len(labels) == len(options) >= 4 and "" not in labels, task["id"]
        assert 0 < len(correct) == len(set(correct)) < len(ids) and set(correct) <= ids, task["id"]
        assert task["id"] not in seen and task["prompt"] not in prompts, task["id"]
        seen.add(task["id"])
        prompts.add(task["prompt"])
assert len(seen) == 132
for number,(t,m) in enumerate(zip(top,missions),1):
    assert (t["id"],t["lesson"],number)==(m["topic"],m["lesson"],m["number"])
    assert t["lesson"] in {l["id"] for l in lessons}
    assert all(t[field].strip() for field in ("why","example","question","task","format"))
    assert len(set(t["choices"])) == len(t["choices"]) == len(t["feedback"]) >= 4
    assert 0 <= t["right"] < len(t["choices"]) and all(t["feedback"])
    a,b=t["practice"],t["exam"]
    assert a[0]!=b[0] and a[1]!=b[1] and all(a+b) and len(a[1].split())==len(b[1].split())==len(t["format"].split()),t["id"]
    assert t["format"] not in [a[1],b[1]],t["id"]
print("NEXUS: 42 mission chains and 132 unique catalogue questions verified")

for lesson in lessons:
    assert all(lesson[key].strip() for key in ("concept", "example", "walk")), lesson["id"]
    for task in lesson["practiceTasks"]:
        assert len(set(task["hints"])) == len(task["hints"]) == 2, task["id"]
        assert task["explanation"].strip() and all(task["hints"]), task["id"]
        wrong = [o for o in task["options"] if o["id"] not in task["correctOptionIds"]]
        assert all(o.get("reason", "").strip() for o in wrong), task["id"]
        assert len(set(o["reason"] for o in wrong)) == len(wrong), task["id"]
        assert all("reason" not in o for o in task["options"] if o not in wrong), task["id"]
for t in top:
    assert t["nudge"].strip() and t["hint"].strip() and t["nudge"] != t["hint"], t["id"]
    assert t["exam"][0] != t["sample"] and t["practice"][0] != t["sample"], t["id"]
print("First explanations, worked examples and choice-specific feedback checked")
