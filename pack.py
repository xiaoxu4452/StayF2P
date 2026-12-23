from pathlib import Path
import struct, hashlib
p = Path('public/index.pck')
data = bytearray(p.read_bytes())
offset = struct.unpack_from('<Q', data, 32)[0]
directory = data[offset:]
del data[offset:]
count = struct.unpack_from('<I', directory)[0]
# Register the Web adapter in the exported settings.
pos = 4
for _ in range(count):
    length = struct.unpack_from('<I', directory, pos)[0]
    name = directory[pos+4:pos+4+length].rstrip(b'\0')
    pos += 4 + length
    if name == b'project.binary':
        start, size = struct.unpack_from('<QQ',directory,pos)
        settings = data[start+112:start+112+size]
        assert settings[:4] == b'ECFG'
        struct.pack_into('<I',settings,4,struct.unpack_from('<I',settings,4)[0]+1)
        def field(value):
            return struct.pack('<I',len(value))+value
        path = b'*res://webfont.gd'
        variant = struct.pack('<I',4)+field(path)+bytes(-len(path)%4)
        settings.extend(field(b'autoload/WebFont')+field(variant))
        struct.pack_into('<QQ16s',directory,pos,len(data)-112,len(settings),hashlib.md5(settings).digest())
        del directory[pos+36:]
        data.extend(settings)
        data.extend(bytes(-len(data)%16))
        break
    pos += 36
else:
    raise ValueError('Missing project settings')
for name, source in [('webfont.gd','webfont.gd'), ('zh.ttf','zh.ttf')]:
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


