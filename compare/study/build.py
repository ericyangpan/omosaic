"""Compile only the pinned rendering kernels in a private working folder."""
import hashlib, subprocess, sys, urllib.request
from http.client import IncompleteRead
from pathlib import Path
from shutil import copyfile

wide='overpolish/screenwide/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/'
sources={
    'surface.rs': (wide+'imaging/src/surface_colour.rs','3e69a8a9a3e1cf18d6277e1a7ce597e2de9ddd3f5ec14cdadd156f3597f42f1c'),
    'palette.rs': (wide+'annotations/src/redact/palette.rs','9de09640a1f8568b2b7943e5163e7641a5ad340cd6c3c67185949dbcb73b1e33'),
    'redact.wgsl': (wide+'compositor/src/shaders/redact.wgsl','644d411b68bd7cab36e07485e7dbf88b13f6facd360656e83f8b181876e60b7f'),
    'redact.rs': ('9feet/sealpixel/96769401ca0050489c1c37bec69c145f85fc22c8/crates/sealpixel-core/src/kernels/redact.rs','fc20d5383293c95a58d3d96cb0f900b094cd2a8ad2c1e37a509625ad4339361e'),
    'capture.cpp': ('omacom/omasnap/b894dc8f794310247bad223a2f3f36aabf18a65a/src/capture.cpp','c7a7e2340958488c65d1af7dafc806daf7b6d86d84391b73f08f7a4d7172ce60')
}

def fetch(path):
    url='https://raw.githubusercontent.com/'+path
    try:
        with urllib.request.urlopen(url,timeout=45) as response:
            return response.read()
    except IncompleteRead:
        # Some HTTP proxies truncate urllib responses. Verify either transfer below.
        return subprocess.check_output(['curl','-q','--fail','--silent','--show-error','--max-time','45',url])

def build(out):
    here=Path(__file__).resolve().parent
    licenses={'screenwide':'Screenwide-GPL-3.0.txt','sealpixel':'Sealpixel-BUSL-1.1.txt','omasnap':'Omasnap-MIT.txt'}
    for method,filename in licenses.items():
        folder=out/method
        folder.mkdir(parents=True,exist_ok=True)
        copyfile(here/'licenses'/filename,folder/'LICENSE')
    for name,(url,digest) in sources.items():
        method=url.split('/')[1]
        path=out/method/name
        raw=path.read_bytes() if path.exists() else fetch(url)
        if hashlib.sha256(raw).hexdigest()!=digest:
            if hashlib.sha256(raw.rstrip(b'\n')).hexdigest()!=digest:
                raise ValueError('Unexpected revision: '+name)
            raw=raw.rstrip(b'\n')
        path.write_bytes(raw)
    def lines(path,start,end):
        return '\n'.join(path.read_text().splitlines()[start-1:end])+'\n'
    # Keep the upstream code and license with each local research binary.
    seal=out/'sealpixel'
    kernel=seal/'redact.rs'
    notice=''.join('// '+line+'\n' for line in (seal/'LICENSE').read_text().splitlines())
    (seal/'seal.rs').write_text(notice+lines(kernel,133,147)+lines(kernel,216,376))
    for method,adapter in [('screenwide','host.rs'),('sealpixel','sealpixel.rs')]:
        copyfile(here/adapter,out/method/adapter)
        subprocess.run(['rustc','--edition=2021','--crate-type=cdylib','-O',adapter,'-o','render.so'],check=True,cwd=out/method)
    snap=out/'omasnap'
    source=snap/'capture.cpp'
    template=(here/'host.cpp').read_text()
    code=template.replace('// PALETTE',lines(source,920,927)+lines(source,946,1004))
    code=code.replace('// PAINT',lines(source,1029,1048))
    (snap/'snap.cpp').write_text('/*\n'+(snap/'LICENSE').read_text()+'\n*/\n'+code)
    subprocess.run(['clang++','-std=c++20','-O3','-shared','-fPIC','snap.cpp','-o','render.so'],check=True,cwd=snap)

if __name__=='__main__':
    build(Path(sys.argv[1]).resolve())
