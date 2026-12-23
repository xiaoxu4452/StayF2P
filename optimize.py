from pathlib import Path
import hashlib, gzip, json, re, sys, subprocess

root = Path('public')
if sys.argv[1] == 'font':
    import zstandard
    data = (root/'index.pck').read_bytes()
    chars = set('你能坚持多久不充值？￥，。！？：、（）“”《》…—')
    for match in re.finditer(b'GDSCe\x00\x00\x00', data):
        raw = zstandard.ZstdDecompressor().decompress(data[match.start()+12:])
        for pair in re.findall(rb'[\x01-\x7f\x80-\xff][\x2e-\x9f]\x00\x00|\x00[\x2e-\x9f]\x00\x00', raw):
            chars.add(pair.decode('utf-32le'))
        chars.update(re.findall('[\u3000-\u9fff\uff00-\uffef]', raw.decode('utf8', 'ignore')))
    print('Font characters', len(chars))
    assert len(chars) > 300
    Path('chars.txt').write_text(''.join(sorted(chars)), encoding='utf-8')
    sys.exit()

# Clean template sources so local re-runs are idempotent even after a previous build.
html_template = root/'index.html'
html_text = html_template.read_text(encoding='utf-8')
if '/*LOADER*/' not in html_text:
    html_text = subprocess.run(
        ['git', 'show', 'HEAD:public/index.html'],
        check=True, capture_output=True
    ).stdout.decode('utf-8')

sw_path = root/'sw.js'
sw_text = sw_path.read_text(encoding='utf-8')
if 'VERSION' not in sw_text:
    sw_text = subprocess.run(
        ['git', 'show', 'HEAD:public/sw.js'],
        check=True, capture_output=True
    ).stdout.decode('utf-8')

out = root/'parts'
out.mkdir(exist_ok=True)
for old in out.glob('*.bin'):
    old.unlink()

CHUNK = 256 * 1024
manifest = {}
total = 0
for name in [
    'index.wasm',
    'index.pck',
    'index.js',
    'mobile.js',
    'index.audio.worklet.js',
    'index.audio.position.worklet.js',
]:
    p = root/name
    if not p.exists():
        if name in ('index.wasm', 'index.pck', 'index.js', 'mobile.js'):
            raise FileNotFoundError(p)
        continue
    raw = p.read_bytes()
    packed = gzip.compress(raw, compresslevel=9, mtime=0)
    parts = []
    for i in range(0, len(packed), CHUNK):
        chunk = packed[i:i+CHUNK]
        digest = hashlib.sha256(chunk).hexdigest()
        (out/(digest+'.bin')).write_bytes(chunk)
        parts.append([digest, len(chunk)])
    manifest[name] = [len(raw), parts]
    print(name, len(raw), '->', len(packed), len(parts), 'chunks')
    total += len(packed)
print('Transfer bytes', total)

dist_ref = sys.argv[2] if len(sys.argv) > 2 else 'web-dist'
html = html_text.replace('/*LOADER*/', Path('loader.js').read_text(encoding='utf-8'))
html = html.replace('/*MANIFEST*/{}', json.dumps(manifest, separators=(',', ':')))
html = html.replace('/*DIST*/"web-dist"', json.dumps(dist_ref))
html_template.write_text(html, encoding='utf-8')

version = hashlib.sha256(html.encode('utf-8') + sw_text.encode('utf-8')).hexdigest()[:16]
sw_path.write_text(sw_text.replace('VERSION', version), encoding='utf-8')
