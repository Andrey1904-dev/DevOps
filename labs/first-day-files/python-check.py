#!/usr/bin/python3
"""Run learner code only in the isolated container; compare produced artifacts."""
import json, subprocess, tempfile
from pathlib import Path

def fail(text):
    print('ACADEMY_CHECK_FAILED: '+text)
    raise SystemExit(1)
script=Path('/workspace/summarize.py')
if not script.is_file() or script.is_symlink(): fail('Нужен summarize.py')
for records in [[{'name':'garage','status':'ok'},{'name':'city drive','status':'failed'}],[],[{'name':'night','status':'failed'},{'name':'cloud','status':'failed'}]]:
    with tempfile.TemporaryDirectory(dir='/workspace',prefix='case ') as directory:
        source=Path(directory)/'input.json'
        target=Path(directory)/'report.json'
        source.write_text(json.dumps(records))
        try:
            result=subprocess.run(['python3',str(script),str(source),str(target)],capture_output=True,timeout=4)
            if result.returncode: fail('Сбой на корректном списке записей')
            if json.loads(target.read_text())!={'total':len(records),'failed':sum(r['status']=='failed' for r in records)}: fail('Неверные итоговые числа')
            source.write_text('{broken')
            target.write_text('preserve')
            result=subprocess.run(['python3',str(script),str(source),str(target)],capture_output=True,timeout=4)
            if result.returncode==0 or not result.stderr: fail('Повреждённый JSON должен дать ошибку в stderr')
            if target.read_text()!='preserve': fail('Ошибка повредила прежний отчёт')
        except (OSError,ValueError,subprocess.TimeoutExpired): fail('Нет корректного отчёта либо превышено время')
print('JSON, агрегирование, пустой список и безопасный отказ проверены.')
