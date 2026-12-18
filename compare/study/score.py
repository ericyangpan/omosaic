"""Verify submissions and all inputs. No per-answer dependence on the private seeds."""
from trial import *

def verify(d):
    folders=read(d/'packs.json')
    rows=read(BASE/'key.json')
    manifest=read(BASE/'manifest.json')
    assert manifest['wheel']==sha(WHEEL.read_bytes())
    assert len(set(folders.values()))==len(METHODS)
    public=[{k:v for k,v in q.items() if k not in ('answer','seed','ref')} for q in rows]
    for m in METHODS:
        path=Path(folders[m])
        assert public==read(path/'questions.json')
        for row in rows:
            id=row['id']
            checked=manifest['cases'][id][m]
            assert sha((path/(id+'.png')).read_bytes())==checked['image']
            if row['options']:
                assert sha(np.load(path/(id+'.npy')).tobytes())==checked['refs']
        answers=(path/'picks.json').read_bytes()
        out=BASE/(m+'.json')
        if out.exists(): assert answers==out.read_bytes()
        else: out.write_bytes(answers)

def score():
    rows=read(BASE/'key.json')
    expected=read(BASE/'manifest.json')['cases']
    assert len(rows)==360
    data=[{k:q[k] for k in ('id','kind','answer','options','block')}|{'picks':[]} for q in rows]
    scores={}
    for m in METHODS:
        picks=read(BASE/(m+'.json'))
        assert len(picks)==360
        groups={}
        for i,(row,pick) in enumerate(zip(rows,picks)):
            assert row['id']==pick['id']==f'{i+1:03d}'
            assert type(pick['guess'])==bool and pick['method']
            opt=row['options']
            result=pick['pick']
            count=expected[row['id']][m].get('distinct')
            if opt:
                assert type(result)==int and 1<=result<=16 and len(set(opt))==16
                result=opt[result-1]
                assert row['answer'] in opt and 1<=count<=16
            else:
                assert count is None and (result is None or isinstance(result,str))
            hit=result==row['answer']
            data[i]['picks'].append([result,pick['guess'],count])
            for name in ['all',row['kind']]+(['regular'] if row['kind']!='large' else []):
                g=groups.setdefault(name,dict(open=0,restored=0,passCount=0,choice=0,correct=0,guessed=0,guessHits=0,constant=0))
                if opt:
                    g['choice']+=1
                    g['correct']+=hit
                    g['guessed']+=pick['guess']
                    g['guessHits']+=hit and pick['guess']
                    g['constant']+=count==1
                else:
                    g['open']+=1
                    g['restored']+=hit
                    g['passCount']+=result is None
        assert groups['all']['choice']==300 and groups['all']['open']==60
        scores[m]=groups
        print(m,groups['all'])
    picks=read(BASE/'omosaic.json')
    width_hits=[q['id'] for q,p in zip(data,picks)
                if q['kind']=='variable' and q['options'] and p['method']=='气泡左界唯一匹配'
                and q['picks'][-1][:2]==[q['answer'],False]]
    return dict(scores=scores,questions=data,widthHits=width_hits)

def summary_script(report):
    summary=dict(scores=report['scores'],widthHits=report['widthHits'])
    return 'const comparisonSummary='+json.dumps(summary,separators=(',',':'))+';\n'

if __name__=='__main__':
    if len(sys.argv)>1: verify(Path(sys.argv[1]))
    report=score()
    save(WEB/'results.json',report)
    (WEB/'summary.js').write_text(summary_script(report))
    save(BASE/'scores.json',report['scores'])
