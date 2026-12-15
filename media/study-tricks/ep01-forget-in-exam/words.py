# Word timings for the karaoke pill: faster-whisper word stamps per line, mapped onto the script's own words.
import json, re, subprocess, sys, numpy as np
from faster_whisper import WhisperModel
D = json.loads(open('data.js').read().replace('window.EP=', '').rstrip(';\n'))
rows = [l.split('|', 2)[2] for l in open('narr.txt').read().splitlines() if l.strip()]
m = WhisperModel('small.en', device='cpu', compute_type='int8')
out = {}
for i, text in enumerate(rows):
    lid = 'n%02d' % (i + 1); q = D['V'][lid]
    a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'voice/{lid}.wav', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout, dtype=np.float32)
    segs, _ = m.transcribe(a, language='en', word_timestamps=True)
    ww = [w for s in segs for w in s.words]
    words = [w for w in re.split(r'\s+', text.replace('...', '… ').replace('…', '… ')) if w.strip()]
    words = [w for w in words if re.search(r'\w', w)]
    L = q['e'] - q['s']
    if len(ww) == len(words):
        times = [(q['s'] + w.start, q['s'] + w.end) for w in ww]
    else:  # fall back: spread by character share, anchored to the first/last recognised word
        a0 = ww[0].start if ww else 0; a1 = ww[-1].end if ww else L
        tot = sum(len(w) + 1 for w in words); acc = 0; times = []
        for w in words: s0 = a0 + (a1 - a0) * acc / tot; acc += len(w) + 1; times.append((q['s'] + s0, q['s'] + a0 + (a1 - a0) * acc / tot))
    clean = lambda w: w.upper().strip('"“”,.!?:;()')
    out[lid] = [{'w': clean(w) + ('?' if w.endswith('?') else ''), 'a': round(a, 3), 'b': round(b, 3)} for w, (a, b) in zip(words, times)]
    # extend each word to the next one's start so the highlight never blinks off
    for j in range(len(out[lid]) - 1): out[lid][j]['b'] = out[lid][j + 1]['a']
    print(lid, len(ww), len(words), ' '.join(w.word.strip() for w in ww), flush=True)
open('words.js', 'w').write('window.WORDS=' + json.dumps(out) + ';')
