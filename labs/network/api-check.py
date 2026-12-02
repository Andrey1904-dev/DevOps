#!/usr/bin/python3
import json,subprocess,tempfile,urllib.request
from pathlib import Path

def fail(text):
 print('ACADEMY_CHECK_FAILED: '+text)
 raise SystemExit(1)
script=Path('/workspace/client.py')
if not script.is_file() or script.is_symlink():fail('Нужен client.py')
url=Path('/workspace/api.url').read_text().strip()
for path in ['/api/nodes','/api/empty']:
 with tempfile.TemporaryDirectory(dir='/workspace',prefix='api ') as directory:
  target=Path(directory)/'report.json'
  try:
   data=json.load(urllib.request.urlopen(url+path,timeout=2))
   result=subprocess.run(['python3',str(script),url+path,str(target)],capture_output=True,timeout=5)
   expected={'total':len(data),'failed':sum(row['status']=='failed' for row in data)}
   if result.returncode or json.loads(target.read_text())!=expected:fail('Проверь отчёт по данным HTTP API')
   target.write_text('preserve')
   result=subprocess.run(['python3',str(script),url+'/api/missing',str(target)],capture_output=True,timeout=5)
   if result.returncode==0 or not result.stderr:fail('HTTP 404 должен дать ошибку в stderr')
   if target.read_text()!='preserve':fail('Ошибка HTTP повредила прежний отчёт')
  except (OSError,ValueError,subprocess.TimeoutExpired):fail('Не получен корректный отчёт')
print('Живой HTTP API, JSON, пустой список и безопасный отказ при 404 проверены.')
