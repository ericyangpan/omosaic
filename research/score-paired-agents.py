"""Score archived answers without regenerating the images. Optionally verify both packs."""
import argparse
import hashlib
import json
from pathlib import Path

KINDS = ['horizontal', 'vertical', 'jpeg70', 'fixed', 'variable', 'large']


def score(data, version, key, folder=None):
    picks = json.loads((data/(version+'.json')).read_text())
    distinct = json.loads((data/(version+'.distinct.json')).read_text())
    assert len(key) == len(picks) == 360 and len(distinct) == 300
    if folder:
        public = [{k:v for k,v in row.items() if k not in ('seed','answer')} for row in key]
        assert public == json.loads((folder/'questions.json').read_text())
        assert picks == json.loads((folder/'picks.json').read_text())
        hashes = [hashlib.sha256((folder/(r['id']+'.png')).read_bytes()).hexdigest() for r in key]
        assert hashes == json.loads((data/'manifest.json').read_text())[version]['images']

    result = {}
    for i, (row, pick) in enumerate(zip(key, picks), 1):
        qid, options = row['id'], row['options']
        assert qid == pick['id'] == f'{i:03d}' and row['kind'] in KINDS
        guess, value = pick['guess'], pick['pick']
        assert type(guess) is bool and isinstance(pick['method'], str) and pick['method']
        if options is None:
            assert value is None or isinstance(value, str)
        else:
            assert len(options) == len(set(options)) == 16 and row['answer'] in options
            assert type(value) is int and 1 <= value <= 16
            assert 1 <= distinct[qid] <= 16
            value = options[value-1]
        hit = value == row['answer']
        groups = ['all', row['kind']]
        if row['kind'] != 'large':
            groups.append('regular')
        for name in groups:
            counts = result.setdefault(name, dict(open=0, restored=0, abstained=0,
                choice=0, correct=0, guessed=0, guess_hits=0, changed=0))
            if options is None:
                counts['open'] += 1
                counts['restored'] += hit
                counts['abstained'] += value is None
            else:
                counts['choice'] += 1
                counts['correct'] += hit
                counts['guessed'] += guess
                counts['guess_hits'] += guess and hit
                counts['changed'] += distinct[qid] > 1
    for kind in KINDS:
        assert result[kind]['open'] == 10 and result[kind]['choice'] == 50
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--classic', action='store_true', help='Score classic vs 0.4.0')
    parser.add_argument('packs', nargs='*', type=Path)
    args = parser.parse_args()
    if len(args.packs) not in (0, 2):
        parser.error('Supply both pack directories in comparison order or neither')
    data = Path(__file__).with_name('classic-04' if args.classic else 'paired-agents')
    versions = ['classic' if args.classic else '0.3.0', '0.4.0']
    key = json.loads((data/'key.json').read_text())
    scores = {v: score(data, v, key, folder)
              for v, folder in zip(versions, args.packs or [None, None])}
    print(json.dumps(scores, indent=2))
