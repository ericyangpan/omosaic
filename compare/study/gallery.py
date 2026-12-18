"""Static gallery. All images are fictional, with trial targets verified against the pack."""
from trial import *
from PIL import ImageDraw, ImageFont
import random

SPAN = [162,320,704,192]
PREVIEW = (120,286,976,540)

def pattern_seeds(idx,boxes):
    rng=random.Random(432+idx)
    return [[rng.getrandbits(32),rng.getrandbits(32)] for _ in boxes]

def proof(d):
    """Render the same rectangle for all nine text/seed pairs before deduplication."""
    folder=WEB/'proof'
    folder.mkdir(exist_ok=True)
    originals=[sample(n) for n in ('chat','chat-1','chat-2')]
    for i,im in enumerate(originals):
        im.crop(PREVIEW).save(folder/f'original-{i}.png')
    for method in ('sealpixel','omosaic'):
        patterns=[]
        for idx in range(3):
            seeds=pattern_seeds(idx,[SPAN])
            outputs=[render(d,method,im,[SPAN],16,seeds) for im in originals]
            assert len({out.tobytes() for out in outputs})==1, (method,idx)
            patterns.append(outputs[0].crop(PREVIEW))
        count=1 if method=='sealpixel' else 3
        assert len({im.tobytes() for im in patterns})==count
        for i,out in enumerate(patterns[:count]):
            out.save(folder/f'{method}-{i}.png')

def strip(images,path):
    w,h=images[0].size
    out=Image.new('RGB',(w,6*h))
    for i,img in enumerate(images):
        assert img.size==(w,h)
        out.paste(img,(0,h*i))
    out.save(path)

def sample(kind):
    if kind=='gradient':
        a=np.linspace(0,1,1100)
        colors=[106,163,221]+a[:,None]*[123,77,32]
        img=Image.fromarray(np.broadcast_to(colors,(640,1100,3)).astype(np.uint8))
        c=ImageDraw.Draw(img)
        for s,y,size in [('ACCESS CODE',185,32),('703926',329,148),('EXPIRES IN  05:00',474,26)]:
            c.text((550,y),s,fill='#10395f',font=ImageFont.truetype(PARENT['BOLD'],size),anchor='mm')
        return img
    return Image.open(HERE/'originals'/('chat.png' if kind=='span' else kind+'.png')).convert('RGB')

def demos(d):
    folder=WEB/'demos'
    folder.mkdir(exist_ok=True)
    schemes={
        'chat':[[638,325,122,58],[285,447,204,58]],
        'span':[SPAN],
        'digits':[[230,320,640,116]],
        'ticket':[[44,378,208,64],[44,538,288,66]],
        'gradient':[[220,240,660,172]]}
    for kind,boxes in schemes.items():
        img=sample(kind)
        img.resize((110,64),Image.Resampling.LANCZOS).save(folder/(kind+'.png'))
        for b in (8,16,24):
            for idx in range(3):
                seeds=pattern_seeds(idx,boxes)
                outs=[render(d,m,img,boxes,b,seeds) for m in METHODS]
                # Save only the bounding crop shared by all masks, with the full original separate.
                l=min(x for x,y,w,h in boxes); t=min(y for x,y,w,h in boxes)
                r=max(x+w for x,y,w,h in boxes); bot=max(y+h for x,y,w,h in boxes)
                rect=(l,t,r,bot)
                for out in outs:
                    copy=img.copy()
                    copy.paste(out.crop(rect),rect)
                    assert copy.tobytes()==out.tobytes()
                strip([i.crop(rect) for i in [img]+outs],folder/f'{kind}-{b}-{idx}.png')
        img.save(folder/f'{kind}-full.png')
        schemes[kind]=[l,t,r-l,bot-t]
    save(folder/'crops.json',schemes)

def archive(d):
    folder=WEB/'cases'
    folder.mkdir(exist_ok=True)
    packs=read(d/'packs.json')
    manifest=read(BASE/'manifest.json')['cases']
    for q in read(BASE/'key.json'):
        label=q['id']
        imgs=[scene(q)[0]]
        for m in METHODS:
            raw=(Path(packs[m])/(label+'.png')).read_bytes()
            assert sha(raw)==manifest[label][m]['image']
            imgs.append(Image.open(io.BytesIO(raw)).convert('RGB'))
        strip(imgs,folder/(label+'.png'))

if __name__=='__main__':
    d=Path(sys.argv[1]).resolve()
    proof(d)
    if '--proof' in sys.argv: sys.exit()
    demos(d)
    archive(d)
