# 訓練「粗估」用的權重。用法：python3 train/fit.py          只看成績
#                          python3 train/fit.py 輸出檔    順便匯出 weights.mjs
# 教材：labels.json 是 Claude 逐則判的（最重），model-labels.json.gz 是開源模型判的，先照 Claude 的標準校正再用
import gzip, json, os, re, subprocess, sys, tempfile
import numpy as np, scipy.sparse as sp
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.model_selection import KFold

HERE = os.path.dirname(os.path.abspath(__file__))
num = lambda y: 0 if y[0] == '0' else (1 if y[0] == 'u' else -1) * int(y[1])
hand = [dict(t=t, y=num(y), k=k) for t, y, k in json.load(open(f'{HERE}/labels.json'))]
model = {t: dict(t=t, y=num(y), p=p) for t, y, p in json.load(gzip.open(f'{HERE}/model-labels.json.gz', 'rt'))}
exam = [o for o in hand if o['k'] in ('舊新聞', '2026-12-30', '另外找的')]          # 考題：交叉驗證，考的時候一定沒看過
extra = [o for o in hand if o['k'] in ('追蹤表', '模板')]
seen = {o['t'] for o in exam}
rest = [o for t, o in model.items() if t not in seen]

with tempfile.TemporaryDirectory() as d:
    al = exam + extra + rest
    json.dump([o['t'] for o in al], open(f'{d}/a', 'w'))
    subprocess.run(['node', f'{HERE}/feats.mjs', f'{d}/a', f'{d}/b'], check=True)
    for o, f in zip(al, json.load(open(f'{d}/b'))): o['f'] = dict(f)

def look(o):  # 模型的答案和把握程度
    v, (u, d) = o['y'], [x / 100 for x in (o['p'] or [100 * (o['y'] > 0), 100 * (o['y'] < 0)])]
    U, D = max(v, 0) / 3, max(-v, 0) / 3
    return [u, d, u - d, U, D, U * u, D * d]
def calibrate(ex):  # 模型的分數 → Claude 的標準
    e = [o for o in ex if o['t'] in model]
    return Ridge(1.).fit([look(model[o['t']]) for o in e], [o['y'] for o in e])

SCALE = lambda k: 4 if k[:2] == 'g:' else 1.4 if k[:2] == 'x:' else .7
def fit(ex):
    docs = ex + extra + rest; df = {}
    for o in docs:
        for k in o['f']: df[k] = df.get(k, 0) + 1
    voc = {k: i for i, k in enumerate(k for k, c in df.items() if c >= 3 or k[:2] not in ('g:', 'x:'))}
    y = np.concatenate([[o['y'] for o in ex + extra], calibrate(ex).predict([look(o) for o in rest])])
    w = np.concatenate([np.ones(len(ex)), np.full(len(extra), .5), np.ones(len(rest))])
    X = matrix(docs, voc); return voc, Ridge(alpha=6).fit(X, y, sample_weight=w), X
def matrix(docs, voc):
    r, c, x = [], [], []
    for i, o in enumerate(docs):
        z = 4 / np.sqrt(max(sum(k[:2] == 'g:' for k in o['f']), 8))
        for k, v in o['f'].items():
            if k in voc: r.append(i); c.append(voc[k]); x.append(z if k[:2] == 'g:' else v * SCALE(k))
    return sp.csr_matrix((x, (r, c)), shape=(len(docs), len(voc)))

S = np.zeros(len(exam)); y = np.array([o['y'] for o in exam])
for tr, te in KFold(5, shuffle=True, random_state=1).split(exam):
    voc, m, _ = fit([exam[i] for i in tr]); S[te] = m.predict(matrix([exam[i] for i in te], voc))
cut = re.search(r'est: \[\[(.*?)\], \[(.*?)\]\]', open(f'{HERE}/../scripts/score.mjs').read()); up, dn = [[float(x) for x in g.split(',')] for g in cut.groups()]
v = sum((S >= c).astype(int) for c in up) - sum((S <= -c).astype(int) for c in dn); n, big, s, g = y != 0, np.abs(y) >= 3, np.sign(v), np.sign(y)
print(f'考題 {len(y)} 則｜有方向的：對 {(s[n] == g[n]).mean():.0%} 反 {(s[n] == -g[n]).mean():.0%} 給0 {(s[n] == 0).mean():.0%}｜中性誤給 {(s[~n] != 0).mean():.0%}｜大消息 {big.sum()} 則：對 {(s[big] == g[big]).mean():.0%} 反 {(s[big] == -g[big]).mean():.0%}｜總分 估 {v.sum()} 判 {y.sum()}')

if len(sys.argv) > 1:
    voc, m, X = fit(exam); df = np.asarray((X != 0).sum(0)).ravel(); w = {k: m.coef_[j] * SCALE(k) for k, j in voc.items()}
    keep = set(sorted((k for k in w if k[:2] == 'g:'), key=lambda k: -abs(w[k]) * np.sqrt(df[voc[k]]))[:18000])  # 影響小的字組不留，檔案小一點
    a = sorted(((k[2:], round(w[k] * 1000)) for k in keep), key=lambda x: (-abs(x[1]), x[0])); b = sorted(((k, round(w[k] * 1000)) for k in w if k[:2] != 'g:'), key=lambda x: (-abs(x[1]), x[0]))
    a = [x for x in a if x[1]]; assert not any(c in k for k, _ in a + b for c in '`\\$\n|')
    js = "// 自動產生的權重（單位是千分之一分），不要手改。做法見 score.mjs 開頭\n" + f"const G = `{'|'.join(f'{k} {x}' for k, x in a)}`;\nconst O = `{'|'.join(f'{k} {x}' for k, x in b)}`;\n"
    js += "const read = (s, p) => s.split('|').map(x => { const i = x.lastIndexOf(' '); return [p + x.slice(0, i), x.slice(i + 1) / 1000]; });\n" + f"export const W = {{ b: {m.intercept_:.4f}, w: new Map([...read(G, 'g:'), ...read(O, '')]) }};\n"
    open(sys.argv[1], 'w', encoding='utf8').write(js); print('匯出', len(a) + len(b), '個權重', round(len(js.encode()) / 1024), 'KB')
