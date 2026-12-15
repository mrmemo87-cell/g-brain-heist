"""Burned-in subtitles: word timing from faster-whisper on each voice clip, words from the script. Writes subs.js (window.SUBS)."""
import json, re, subprocess, numpy as np
from faster_whisper import WhisperModel
D = json.loads(re.sub(r'^window\.EP=|;\s*$', '', open('data.js').read().strip()))
V = D['V']
NARR = [l.split('|', 2)[2].strip() for l in open('narr.txt', encoding='utf-8') if l.strip()]
DLG = {'s1': 'And then she took the dog. The dog, Kevin.', 'q1': 'Okay, so... slide one of eighty-four. Quarterly spreadsheet alignment.', 'p1': 'Hey... we need to talk.', 'p2': 'I’ve been feeling really far away from you lately.'}
STOP = set('the a an and of to in on it its it’s that this you your you’re you’ve you’d i i’m i’ve is are was were be been with for at by from as or but so then they them their there here what which who whom when how all every just like into out up down over about has have had not no do does did one two'.split())
m = WhisperModel('small.en', device='cpu', compute_type='int8')
norm = lambda w: re.sub(r'[^a-z0-9]', '', w.lower())
out = []
for k, q in sorted(V.items(), key=lambda kv: kv[1]['s']):
    if k == 'n56': continue  # the question card already shows these words
    text = NARR[int(k[1:]) - 1] if k[0] == 'n' else DLG.get(k)
    if not text: continue
    a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'voice/{k}.wav', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout, dtype=np.float32)
    segs, _ = m.transcribe(a, word_timestamps=True, language='en')
    aw = [(w.word.strip(), w.start, w.end) for s in segs for w in s.words if norm(w.word)]
    sw = text.split()
    def cum(ws):
        L = [max(1, len(norm(w))) for w in ws]; tot = sum(L); c = 0; r = []
        for x in L: r.append((c / tot, (c + x) / tot)); c += x
        return r
    sc, ac = cum(sw), cum([w[0] for w in aw]) if aw else []
    dur = q['e'] - q['s']
    def at(f):
        if not aw: return f * dur
        for j, (f0, f1) in enumerate(ac):
            if f <= f1 + 1e-9: u = (f - f0) / max(1e-6, f1 - f0); return aw[j][1] + max(0, min(1, u)) * (aw[j][2] - aw[j][1])
        return aw[-1][2]
    W = [{'w': w, 'a': q['s'] + at(sc[i][0]), 'b': q['s'] + at(sc[i][1])} for i, w in enumerate(sw)]
    chunks, cur = [], []
    for w in W:
        cur.append(w); ln = sum(len(x['w']) + 1 for x in cur)
        if re.search(r'[.,?!…:;]["”’]?$', w['w']) and len(cur) >= 2 or len(cur) >= 6 or ln > 30: chunks.append(cur); cur = []
    if cur:
        if chunks and len(cur) <= 2 and len(chunks[-1]) + len(cur) <= 7: chunks[-1] += cur
        else: chunks.append(cur)
    quote = k[0] != 'n'
    for i, c in enumerate(chunks):
        cand = [x for x in c if norm(x['w']) not in STOP and len(norm(x['w'])) >= 4]
        key = max(cand, key=lambda x: len(norm(x['w']))) if cand else None
        words = [{'w': x['w'].upper(), 'hl': x is key} for x in c]
        if quote: words[0]['w'] = '“' + words[0]['w']; words[-1]['w'] += '”'
        b = chunks[i + 1][0]['a'] - 0.05 if i + 1 < len(chunks) else c[-1]['b'] + 0.35
        out.append({'a': round(c[0]['a'] - 0.05, 3), 'b': round(b, 3), 'words': words})
    print(k, ' | '.join(' '.join(w['w'] for w in o['words']) for o in out[-len(chunks):]), flush=True)
for i in range(len(out) - 1): out[i]['b'] = min(out[i]['b'], out[i + 1]['a'] - 0.01)
open('subs.js', 'w').write('window.SUBS=' + json.dumps(out, ensure_ascii=False) + ';\n')
print('chunks', len(out))
