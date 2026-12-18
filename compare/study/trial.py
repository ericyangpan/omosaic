"""A fresh set of paired questions with exterior context and independent reference textures."""
import ctypes as C
import hashlib, io, json, os, runpy, secrets, sys, tempfile
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from pathlib import Path
import numpy as np
from PIL import Image

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
PARENT=runpy.run_path(str(ROOT/'research/paired-agents.py'))
WHEEL=PARENT['study_wheel']('0.4.0')
sys.path.insert(0,str(WHEEL))
import omosaic
assert str(WHEEL) in omosaic.__file__
METHODS=['classic','screenwide','sealpixel','omasnap','omosaic']
BASE=HERE/'results'
WEB=HERE.parent/'web'
def sha(b): return hashlib.sha256(b).hexdigest()
def save(path,obj): path.write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n')
def read(path): return json.loads(path.read_text())
@lru_cache(None)
def engine(d,method):
    symbol={'screenwide':'zones','sealpixel':'exterior','omasnap':'paint'}[method]
    fn=getattr(C.CDLL(str(d/method/'render.so')),symbol)
    if method=='sealpixel':
        fn.argtypes=[C.c_void_p,C.c_size_t,C.c_size_t,C.c_void_p,C.c_size_t,C.c_uint32]
    else:
        fn.argtypes=[C.c_void_p]+[C.c_uint32]*8
    fn.restype=None
    return fn

def render(d,method,img,boxes,step,seeds):
    w,h=img.size
    assert len(seeds)==len(boxes) and 1<=step<=128 and 0<w*h<2**28
    assert all(0<=x<x+a<=w and 0<=y<y+b<=h and (a<w or b<h) for x,y,a,b in boxes)
    if method in ('classic','omosaic'):
        regions=[dict(x=x,y=y,width=a,height=b,seed=seed) for (x,y,a,b),seed in zip(boxes,seeds)]
        return omosaic.mosaic(img,regions,block_size=step,palette='text',mode='classic' if method=='classic' else 'synthetic').convert('RGB')
    fn=engine(d,method)
    buf=np.array(img.convert('RGBA'),copy=True,order='C')
    if method=='sealpixel':
        coords=np.array([[x,y,x+a,y+b] for x,y,a,b in boxes],np.uint32)
        fn(buf.ctypes.data,w,h,coords.ctypes.data,len(boxes),step)
    else:
        for box,seed in zip(boxes,seeds):
            fn(buf.ctypes.data,w,h,*box,step,seed[0])
    return Image.fromarray(buf).convert('RGB')

def scene(q):
    img=PARENT['source'](q).convert('RGB')
    w,h=img.size
    if q['kind'] in ('fixed','variable'):
        out=Image.new('RGB',(w+64,h+64),'#eeeff2')
        out.paste(img,(32,32))
    else:
        out=Image.fromarray(np.pad(np.asarray(img),((32,32),(32,32),(0,0)),mode='edge'))
    return out,[[32,32,w,h]]

def make_one(args):
    d,q,folders=args
    id=q['id']
    source,boxes=scene(q)
    block=q['block']
    meta={}
    for m,folder in folders.items():
        output=render(d,m,source,boxes,block,[q['seed']])
        target=folder/(id+'.png')
        output.save(target)
        meta[m]=dict(image=sha(target.read_bytes()))
    if q['options']:
        variants=[scene(dict(q,answer=v))[0] for v in q['options']]
        for m,folder in folders.items():
            array=[]
            digests=[]
            for variant in variants:
                rgb=np.asarray(render(d,m,variant,boxes,block,[q['ref']]))[32:-32,32:-32]
                digests.append(sha(rgb.tobytes()))
                # Sample the first pixel of each local tile. The global grid
                # at step 11 is offset for the exterior-only method.
                array.append(rgb[::block,::block].copy())
            data=np.stack(array)
            np.save(folder/(id+'.npy'),data)
            meta[m].update(refs=sha(data.tobytes()),distinct=len(set(digests)))
    return id,meta

def main(d):
    BASE.mkdir(exist_ok=True)
    if not (BASE/'key.json').exists():
        rows=PARENT['questions']()
        for q in rows:
            q['ref']=[secrets.randbits(32),secrets.randbits(32)]
        save(BASE/'key.json',rows)
    rows=read(BASE/'key.json')
    public=[{k:v for k,v in q.items() if k not in ('answer','seed','ref')} for q in rows]
    folders={m:Path(tempfile.mkdtemp(prefix='pack-')) for m in METHODS}
    save(d/'packs.json',{m:str(f) for m,f in folders.items()})
    src=(ROOT/'research/paired-agents.py').read_text()
    helper='import numpy as np, io\nfrom PIL import Image, ImageFont, ImageDraw\n'+src[src.index('BOLD ='):src.index('def questions')]+src[src.index('def source'):src.index('def library')]
    for path in folders.values():
        save(path/'questions.json',public)
        (path/'plain.py').write_text(helper)
    print(folders,flush=True)
    with ProcessPoolExecutor(max_workers=6) as pool:
        manifest={}
        for i,(qid,stats) in enumerate(pool.map(make_one,((d,q,folders) for q in rows)),1):
            manifest[qid]=stats
            if i%30==0: print(i,flush=True)
    save(d/'manifest.json',dict(wheel=sha(WHEEL.read_bytes()),cases=manifest))
    if (BASE/'manifest.json').exists():
        assert (BASE/'manifest.json').read_bytes()==(d/'manifest.json').read_bytes()
    else: (BASE/'manifest.json').write_bytes((d/'manifest.json').read_bytes())
    print('verified',flush=True)

if __name__=='__main__':main(Path(sys.argv[1]).resolve())
