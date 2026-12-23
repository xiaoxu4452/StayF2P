from pathlib import Path
import hashlib, gzip, json, re, sys
root = Path('public')
if sys.argv[1] == 'font':
    import zstandard
    data = (root/'index.pck').read_bytes()
    chars = set('你能坚持多久不充值？￥，。！？：、（）“”《》…—')
    for match in re.finditer(b'GDSCe\x00\x00\x00',data):
        raw = zstandard.ZstdDecompressor().decompress(data[match.start()+12:])
        for pair in re.findall(rb'[\x01-\x7f\x80-\xff][\x2e-\x9f]\x00\x00|\x00[\x2e-\x9f]\x00\x00',raw):
            chars.add(pair.decode('utf-32le'))
        chars.update(re.findall('[\u3000-\u9fff\uff00-\uffef]',raw.decode('utf8','ignore')))
    print('Font characters',len(chars))
    assert len(chars)>300
    Path('chars.txt').write_text(''.join(sorted(chars)))
    sys.exit()
out = root/'parts'
out.mkdir(exist_ok=True)
manifest = {}
total = 0
for name in ['index.wasm','index.pck']:
    raw = (root/name).read_bytes()
    packed = gzip.compress(raw, compresslevel=9, mtime=0)
    parts = []
    for i in range(0,len(packed),768*1024):
        chunk = packed[i:i+768*1024]
        digest = hashlib.sha256(chunk).hexdigest()
        (out/(digest+'.bin')).write_bytes(chunk)
        parts.append([digest,len(chunk)])
    manifest[name] = [len(raw),parts]
    print(name,len(raw),'->',len(packed))
    total += len(packed)
print('Transfer bytes',total)
html = root/'index.html'
html.write_text(html.read_text().replace("/*LOADER*/",Path("loader.js").read_text()).replace('/*MANIFEST*/{}',json.dumps(manifest)))
sw = root/'sw.js'
files = [p for p in root.glob('*') if p.suffix in ('.js','.html') and p!=sw]
version = hashlib.sha256(b''.join(p.read_bytes() for p in sorted(files))+sw.read_bytes()).hexdigest()[:16]
sw.write_text(sw.read_text().replace('VERSION',version).replace('/*FILES*/[]',json.dumps([p.name for p in files])))

