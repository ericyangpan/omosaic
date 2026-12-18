"""Check the static gallery against the scored byte hashes and all five answer sheets."""
from score import score, summary_script
from trial import *
from gallery import PREVIEW, SPAN, sample

report=score()
assert (WEB/"summary.js").read_text()==summary_script(report)
assert report==read(WEB/'results.json') and report['scores']==read(BASE/'scores.json')
manifest=read(BASE/'manifest.json')
assert manifest['wheel']==sha(WHEEL.read_bytes())
mt=manifest['cases']
outer={}
for row in read(BASE/'key.json'):
    label=row['id']
    w,h=row['width']+64,row['height']+64
    sheet=Image.open(WEB/'cases'/(label+'.png'))
    assert sheet.size==(w,h*6)
    def edge(img):
        img=img.copy()
        img.paste((0,0,0),(32,32,w-32,h-32))
        return sha(img.tobytes())
    original=sheet.crop((0,0,w,h))
    outside=edge(original)
    assert outside==outer.setdefault(row['kind'],outside)
    for i,m in enumerate(METHODS,1):
        img=sheet.crop((0,i*h,w,(i+1)*h))
        assert edge(img)==outside
        buf=io.BytesIO()
        img.save(buf,'PNG')
        assert sha(buf.getvalue())==mt[label][m]['image']
for k,(x,y,w,h) in read(WEB/'demos/crops.json').items():
    source=Image.open(WEB/'demos'/(k+'-full.png'))
    for b in (8,16,24):
        for j in range(3):
            strip=Image.open(WEB/'demos'/f'{k}-{b}-{j}.png')
            assert strip.size==(w,6*h)
            assert strip.crop((0,0,w,h)).tobytes()==source.crop((x,y,x+w,y+h)).tobytes()

# The opening comparison is a crop of the same 16 px scene as the full gallery.
proof=WEB/'proof'
assert read(WEB/'demos/crops.json')['span']==SPAN
x,y,w,h=SPAN
backgrounds=set()
originals=set()
for i,name in enumerate(['chat','chat-1','chat-2']):
    src=sample(name)
    original=Image.open(proof/f'original-{i}.png')
    assert original.tobytes()==src.crop(PREVIEW).tobytes()
    originals.add(sha(original.tobytes()))
    src.paste((0,0,0),(x,y,x+w,y+h))
    backgrounds.add(sha(src.tobytes()))
assert len(originals)==3 and len(backgrounds)==1
for m in ('sealpixel','omosaic'):
    hashes=set()
    j=1+METHODS.index(m)
    for i in range(3):
        strip=Image.open(WEB/'demos'/f'span-16-{i}.png')
        full=sample('chat')
        full.paste(strip.crop((0,h*j,w,h*(j+1))),(x,y))
        preview=Image.open(proof/f"{m}-{i if m=='omosaic' else 0}.png")
        assert preview.tobytes()==full.crop(PREVIEW).tobytes()
        hashes.add(sha(preview.tobytes()))
    assert len(hashes)==(3 if m=='omosaic' else 1)
print('Verified scores, context, 1800 blind PNGs, all 45 demo strips and opening comparison.')
