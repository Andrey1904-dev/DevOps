"""Publish a local exercise HTTP image or fetch it by verified manifest digest."""
import gzip,hashlib,io,json,re,sys,tarfile,urllib.request
from pathlib import Path
from oci_arch import architecture
BASE='http://registry:5000/v2/nexus-release'
ENTRY=['/usr/bin/busybox','httpd','-f','-p','8080','-h','/www']
def sha(data):return 'sha256:'+hashlib.sha256(data).hexdigest()
def encode(obj):return json.dumps(obj,separators=(',',':')).encode()
def request(url,method='GET',data=None,headers=None):
 return urllib.request.urlopen(urllib.request.Request(url,data=data,method=method,headers=headers or {}),timeout=10)
def get(url,headers=None,limit=8*1024*1024):
 with request(url,headers=headers) as response:data=response.read(limit+1)
 if len(data)>limit:raise ValueError('Object too large')
 return data
def upload(data):
 with request(BASE+'/blobs/uploads/','POST',b'') as response:location=response.headers['Location']
 if not location.startswith('http://registry:5000/'):raise ValueError('Unexpected destination')
 with request(location+'&digest='+sha(data),'PUT',data,{'Content-Type':'application/octet-stream'}) as response:
  if response.status!=201:raise ValueError('Upload failed')
 return sha(data)
def tar(files):
 result=io.BytesIO()
 with tarfile.open(fileobj=result,mode='w') as archive:
  for name,(data,mode) in files.items():
   info=tarfile.TarInfo(name);info.size=len(data);info.mode=mode;info.mtime=0
   archive.addfile(info,io.BytesIO(data))
 return result.getvalue()
if sys.argv[1:] == ['publish','v2']:
 raw=tar({'usr/bin/busybox':(Path('/usr/bin/busybox').read_bytes(),0o755),'www/health':(b'v2\n',0o644)})
 layer=gzip.compress(raw,mtime=0)
 config=encode({'architecture':architecture(),'os':'linux','config':{'Entrypoint':ENTRY,'Env':['RELEASE=v2']},'rootfs':{'type':'layers','diff_ids':[sha(raw)]}})
 upload(config);upload(layer)
 def desc(media,data):return {'mediaType':media,'size':len(data),'digest':sha(data)}
 manifest=encode({'schemaVersion':2,'mediaType':'application/vnd.oci.image.manifest.v1+json','config':desc('application/vnd.oci.image.config.v1+json',config),'layers':[desc('application/vnd.oci.image.layer.v1.tar+gzip',layer)]})
 with request(BASE+'/manifests/v2','PUT',manifest,{'Content-Type':'application/vnd.oci.image.manifest.v1+json'}) as response:
  if response.status!=201:raise ValueError('Manifest failed')
 Path('/tmp/release.json').write_text(json.dumps({'release':'v2','digest':sha(manifest)}))
 print('Published v2 '+sha(manifest)+'; plan /tmp/release.json')
elif len(sys.argv)==4 and sys.argv[1]=='pull':
 digest,tag=sys.argv[2:]
 if not re.fullmatch(r'sha256:[0-9a-f]{64}',digest) or not re.fullmatch(r'devops-academy-release:[0-9a-f-]+',tag):raise ValueError('Invalid request')
 data=get(BASE+'/manifests/'+digest,{'Accept':'application/vnd.oci.image.manifest.v1+json'},65536)
 if sha(data)!=digest:raise ValueError('Manifest digest mismatch')
 manifest=json.loads(data)
 if len(manifest['layers'])!=1:raise ValueError('Expected one layer')
 blobs=[]
 for obj in [manifest['config'],manifest['layers'][0]]:
  if not re.fullmatch(r'sha256:[0-9a-f]{64}',obj['digest']):raise ValueError('Invalid blob digest')
  blob=get(BASE+'/blobs/'+obj['digest'])
  if sha(blob)!=obj['digest'] or len(blob)!=obj['size']:raise ValueError('Blob mismatch')
  blobs.append(blob)
 config=json.loads(blobs[0])
 if config['architecture']!=architecture() or config['os']!='linux' or config['config'].get('Entrypoint')!=ENTRY or config['config'].get('Env')!=['RELEASE=v2']:raise ValueError('Unexpected application config')
 with gzip.GzipFile(fileobj=io.BytesIO(blobs[1])) as stream:raw=stream.read(16*1024*1024+1)
 if len(raw)>16*1024*1024 or config['rootfs']['diff_ids']!=[sha(raw)]:raise ValueError('Layer mismatch')
 archive=tar({'config.json':(blobs[0],0o644),'layer.tar':(raw,0o644),'manifest.json':(encode([{'Config':'config.json','RepoTags':[tag],'Layers':['layer.tar']}]),0o644)})
 sys.stdout.buffer.write(archive)
else:raise SystemExit('Use publish v2 or pull digest tag')
