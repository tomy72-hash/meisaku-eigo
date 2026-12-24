"""Print the sentences behind a 「問題作成」 request, with context, to write their review quizzes.

Usage: python -X utf8 tools/quiz_src.py "名作で英語 問題作成: kumo-no-ito/easy/12, bocchan/mid/3"
Quizzes go in works/<id>/quiz.json as {"<level>/<i>": {"qs": [{"k": "structure"|"nuance"|"intent",
"q": "...", "c": ["...", ...], "a": <index of the right choice>, "why": ["why each choice is right/wrong", ...]}]}}
(easy English only; i = the sentence's index in that level, counted through all paragraphs).
"""
import json, re, sys
from pathlib import Path
root = Path(__file__).resolve().parent.parent / 'works'
for key in re.findall(r'[\w-]+/(?:easy|mid|adv)/\d+', ' '.join(sys.argv[1:])):
    wid, lv, i = key.split('/'); i = int(i)
    d = json.loads((root / wid / 'data.json').read_text(encoding='utf-8'))
    m = [(pi, si) for pi, p in enumerate(d['paragraphs']) for si in range(len(p[lv]))]
    pi, si = m[i]
    q = root / wid / 'quiz.json'
    have = q.exists() and f'{lv}/{i}' in json.loads(q.read_text(encoding='utf-8'))
    print(f'== {key}  (paragraph {pi + 1}, sentence {si + 1}){"  [quiz exists]" if have else ""}')
    for j in range(max(0, i - 2), min(len(m), i + 2)):
        a, b = m[j]
        print(('>> ' if j == i else '   ') + d['paragraphs'][a][lv][b])
    print('JA:', d['paragraphs'][pi]['ja'][:300])
    print()
