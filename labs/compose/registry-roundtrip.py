"""Build and distribute a tiny, runnable image inside the isolated lab network."""
import gzip,hashlib,io,json,sys,tarfile,urllib.request
from pathlib import Path
from oci_arch import architecture
BASE='http://registry:5000/v2/nexus'

def sha(data):return 'sha256:'+hashlib.sha256(data).hexdigest()
def request(url,method='GET',data=None,headers=None):
 return urllib.request.urlopen(urllib.request.Request(url,data=data,method=method,headers=headers or {}),timeout=10)
def upload(data):
 with request(BASE+'/blobs/uploads/','POST',b'') as response: location=response.headers['Location']
 if not location.startswith('http://registry:5000/'):raise ValueError('Unexpected upload destination')
 with request(location+'&digest='+sha(data),'PUT',data,{'Content-Type':'application/octet-stream'}) as response:
  if response.status!=201:raise ValueError('Blob upload failed')
 return sha(data)
def encode(value):return json.dumps(value,separators=(',',':')).encode()
def descriptor(media,data):return {'mediaType':media,'digest':sha(data),'size':len(data)}
binary=Path('/usr/bin/busybox').read_bytes()
layer_io=io.BytesIO()
with tarfile.open(fileobj=layer_io,mode='w') as archive:
 info=tarfile.TarInfo('bin/busybox');info.mode=0o755;info.size=len(binary);info.mtime=0
 archive.addfile(info,io.BytesIO(binary))
raw=layer_io.getvalue();layer=gzip.compress(raw,mtime=0)
config=encode({'architecture':architecture(),'os':'linux','config':{'Entrypoint':['/bin/busybox','echo','NEXUS image accepted']},'rootfs':{'type':'layers','diff_ids':[sha(raw)]},'history':[{'created_by':'NEXUS isolated registry exercise'}]})
for blob in [config,layer]:upload(blob)
manifest=encode({'schemaVersion':2,'mediaType':'application/vnd.oci.image.manifest.v1+json','config':descriptor('application/vnd.oci.image.config.v1+json',config),'layers':[descriptor('application/vnd.oci.image.layer.v1.tar+gzip',layer)]})
with request(BASE+'/manifests/exercise','PUT',manifest,{'Content-Type':'application/vnd.oci.image.manifest.v1+json'}) as response:
 if response.status!=201:raise ValueError('Manifest upload failed')
with request(BASE+'/manifests/'+sha(manifest),headers={'Accept':'application/vnd.oci.image.manifest.v1+json'}) as response: restored=json.load(response)
retrieved=[]
for item in [restored['config'],*restored['layers']]:
 with request(BASE+'/blobs/'+item['digest']) as response: data=response.read()
 if sha(data)!=item['digest'] or len(data)!=item['size']:raise ValueError('Digest mismatch')
 retrieved.append(data)
# Export only the bytes pulled back from Registry, not original build buffers.
config_name='config.json';layer_name='layer.tar'
files={config_name:retrieved[0],layer_name:gzip.decompress(retrieved[1]),'manifest.json':encode([{'Config':config_name,'RepoTags':[sys.argv[1]],'Layers':[layer_name]}])}
with tarfile.open('/tmp/registry-image.tar','w') as archive:
 for name,data in files.items():
  info=tarfile.TarInfo(name);info.size=len(data);info.mode=0o644
  archive.addfile(info,io.BytesIO(data))
print(sha(manifest))
