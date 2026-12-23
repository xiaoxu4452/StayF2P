from pathlib import Path
import struct, hashlib
p = Path('public/index.pck')
data = bytearray(p.read_bytes())
offset = struct.unpack_from('<Q', data, 32)[0]
directory = data[offset:]
del data[offset:]
count = struct.unpack_from('<I', directory)[0]
for name, source in [('webfont.gd','webfont.gd'), ('zh.ttf','zh.ttf'), ('override.cfg','override.cfg')]:
    blob = Path(source).read_bytes()
    path = name.encode()
    path += bytes(-len(path) % 4)
    directory.extend(struct.pack('<I', len(path)) + path)
    directory.extend(struct.pack('<QQ16sI',len(data)-112,len(blob),hashlib.md5(blob).digest(),0))
    data.extend(blob)
    data.extend(bytes(-len(data)%16))
    count += 1
struct.pack_into('<I',directory,0,count)
struct.pack_into('<Q',data,32,len(data))
p.write_bytes(data+directory)
