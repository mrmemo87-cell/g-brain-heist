"""Synthesized sound + music + mix for 'Last Person on Earth'. Reads work/cues.json, writes work/mix.wav (-16 LUFS).
Everything here is generated from scratch (numpy), no samples. The key idea is silence: the room tone and fridge hum
die at the blackout and the bed after that is almost nothing."""
import json, subprocess, numpy as np
from scipy.signal import butter, sosfilt
SR = 44100
C = json.load(open('work/cues.json'))
DUR = C['dur']; T = C['T']; N = int(DUR * SR) + SR
rng = np.random.default_rng(7)
def tt(d): return np.arange(int(d * SR)) / SR
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], 'bandpass', fs=SR, output='sos'), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'lowpass', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'highpass', fs=SR, output='sos'), x)
def pink(n):
    w = rng.standard_normal(n); f = np.fft.rfft(w); k = np.arange(len(f)); k[0] = 1; return np.fft.irfft(f / np.sqrt(k), n) * 30
def brown(n): x = np.cumsum(rng.standard_normal(n)); x -= lp(x, 5, 1); return x / (np.abs(x).max() + 1e-9)
def adsr(n, a=0.01, r=0.2):
    e = np.ones(n); A = min(n, int(a * SR)); R = min(n, int(r * SR))
    if A: e[:A] = np.linspace(0, 1, A)
    if R: e[-R:] *= np.linspace(1, 0, R)
    return e
def norm(x, p=0.9): return x / (np.abs(x).max() + 1e-9) * p
def st(x, pan=0.0): return np.stack([x * np.sqrt(0.5 * (1 - pan)), x * np.sqrt(0.5 * (1 + pan))], 1)
NOTE = lambda m: 440 * 2 ** ((m - 69) / 12)
def piano(f, d=3.0, v=1.0):
    t = tt(d); x = np.zeros_like(t)
    for k, a in enumerate([1, 0.45, 0.22, 0.12, 0.06, 0.03], 1): x += a * np.sin(2 * np.pi * f * k * t * (1 + 0.0004 * k)) * np.exp(-t * (0.9 + 0.7 * k))
    x *= adsr(len(t), 0.004, 0.3); return x * v
def mbox(f, d=1.2, v=1.0): t = tt(d); return v * (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 3 * f * t)) * np.exp(-t * 4.5) * adsr(len(t), 0.002, 0.1)
def pad(freqs, d, att=2.0, rel=2.5, v=1.0, trem=0.15):
    t = tt(d); x = np.zeros_like(t)
    for i, f in enumerate(freqs):
        for det in (-0.12, 0.12): x += np.sin(2 * np.pi * (f + det) * t + i) + 0.25 * np.sin(2 * np.pi * 2 * (f + det) * t)
    x *= (1 - trem + trem * np.sin(2 * np.pi * 0.2 * t)); x = lp(x, 1800); return v * norm(x, 1) * adsr(len(t), att, rel)
def place(buf, x, at, vol=1.0, pan=0.0):
    if x.ndim == 1: x = st(x, pan)
    i = int(at * SR)
    if i < 0: x = x[-i:]; i = 0
    j = min(len(buf), i + len(x)); buf[i:j] += x[:j - i] * vol
# ------------------------------------------------------------------ sfx
def SFX(name):
    if name == 'wind': t = tt(4.0); return bp(pink(len(t)), 250, 900) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.25 * t - 1.5)) * adsr(len(t), 1.2, 1.5) * 0.25
    if name == 'whoosh': t = tt(0.6); x = pink(len(t)); return norm(bp(x, 600, 4000)) * np.sin(np.pi * t / 0.6) ** 2 * 0.6
    if name == 'engine':
        t = tt(3.2); f = 55 + 110 * np.clip(t / 1.6, 0, 1) ** 0.7; ph = 2 * np.pi * np.cumsum(f) / SR
        x = np.sign(np.sin(ph)) * 0.5 + np.sin(2 * ph) * 0.4 + 0.2 * rng.standard_normal(len(t)); x = lp(x, 1400)
        e = np.interp(t, [0, 0.4, 1.4, 2.0, 3.2], [0, 0.6, 1, 0.8, 0]); pan = np.interp(t, [0, 3.2], [-0.9, 0.9])
        return np.stack([x * e * np.sqrt(0.5 * (1 - pan)), x * e * np.sqrt(0.5 * (1 + pan))], 1) * 0.5
    if name == 'boing': t = tt(0.4); f = 160 + 260 * (t / 0.4) + 20 * np.sin(2 * np.pi * 18 * t); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7) * 0.6
    if name == 'door': t = tt(1.3); x = bp(pink(len(t)), 300, 2500) * 0.4 + 0.15 * np.sin(2 * np.pi * 240 * t); return x * np.sin(np.pi * np.clip(t / 1.3, 0, 1)) * 0.6
    if name == 'tick': t = tt(0.05); return np.sin(2 * np.pi * 2200 * t) * np.exp(-t * 120) * 0.6
    if name == 'zap':
        t = tt(0.45); x = np.sign(np.sin(2 * np.pi * 110 * t)) * 0.5 + rng.standard_normal(len(t)) * (rng.random(len(t)) > 0.7)
        return hp(x, 200) * np.exp(-t * 6) * 0.45
    if name == 'ring':
        t = tt(1.0); g = ((t < 0.4) | ((t > 0.6) & (t < 1.0))).astype(float)
        return bp((np.sin(2 * np.pi * 400 * t) + np.sin(2 * np.pi * 450 * t)) * g, 300, 3400) * 0.3
    if name == 'beep': t = tt(0.4); return np.sin(2 * np.pi * 1000 * t) * adsr(len(t), 0.01, 0.05) * 0.3
    if name == 'err': t = tt(0.5); f = np.where(t < 0.25, 880, 620); return bp(np.sin(2 * np.pi * np.cumsum(f) / SR), 300, 3400) * adsr(len(t), 0.01, 0.05) * 0.35
    if name == 'clunk':
        t = tt(1.2); x = np.sin(2 * np.pi * 55 * t) * np.exp(-t * 9) + 0.5 * np.sin(2 * np.pi * np.cumsum(np.interp(t, [0, 0.8], [380, 60])) / SR) * np.exp(-t * 3) * 0.5
        c = rng.standard_normal(len(t)) * np.exp(-t * 300) * 0.6; return (x + c) * 0.7
    if name == 'humstop': t = tt(0.8); x = np.sin(2 * np.pi * np.cumsum(np.interp(t, [0, 0.6], [100, 35])) / SR) * np.exp(-t * 4) * 0.4; return x + rng.standard_normal(len(t)) * np.exp(-t * 400) * 0.6
    if name == 'cough':
        t = tt(0.4); x = bp(rng.standard_normal(len(t)), 300, 1400) * (np.sin(2 * np.pi * 14 * t) > 0) ; return x * np.exp(-t * 6) * 0.7 + np.sin(2 * np.pi * 180 * t) * np.exp(-t * 20) * 0.3
    if name == 'bark':
        d = 0.2; t = tt(d); f0 = rng.uniform(420, 560); f = np.interp(t, [0, d], [f0, f0 * 0.6]); ph = 2 * np.pi * np.cumsum(f) / SR
        x = sum(np.sin(k * ph) / k for k in range(1, 7)) + 0.6 * rng.standard_normal(len(t)); x = bp(x, 250, 1400)
        return x * np.sin(np.pi * t / d) ** 0.6 * 0.6
    if name == 'scratch': t = tt(0.9); return bp(rng.standard_normal(len(t)), 2000, 5000) * (0.5 + 0.5 * np.sin(2 * np.pi * 22 * t)) * adsr(len(t), 0.05, 0.2) * 0.35
    if name == 'thud': t = tt(0.4); return (lp(rng.standard_normal(len(t)), 220) * 3 + np.sin(2 * np.pi * 62 * t)) * np.exp(-t * 14) * 0.8
    if name == 'match':
        t = tt(1.0); s = hp(rng.standard_normal(len(t)), 2000) * np.exp(-t * 25); fl = bp(rng.standard_normal(len(t)), 200, 1500) * np.clip(t * 4, 0, 1) * np.exp(-t * 2) * 0.4; return (s + fl) * 0.5
    if name == 'blow': t = tt(0.7); return bp(rng.standard_normal(len(t)), 400, 2200) * np.sin(np.pi * t / 0.7) ** 1.5 * 0.45
    if name == 'clap':
        t = tt(1.4); x = bp(rng.standard_normal(len(t)), 900, 3500) * np.exp(-t * 60); out = x.copy()
        for k, dl in enumerate([0.045, 0.09, 0.16, 0.25, 0.37]): sh = int(dl * SR); out[sh:] += x[:-sh] * 0.45 / (k + 1)
        return out * 0.8
    if name == 'shimmer':
        out = np.zeros(int(2.2 * SR))
        for k in range(9): f = NOTE(rng.choice([76, 79, 81, 83, 86, 88, 91])); x = mbox(f, 1.2, 0.25); i = int(k * 0.17 * SR); out[i:i + len(x)] += x[:len(out) - i]
        return out
    if name == 'stop':
        out = np.zeros(int(1.6 * SR))
        for k, d in enumerate([0, 0.35, 0.8]): x = lp(rng.standard_normal(int(0.15 * SR)), 900) * np.exp(-tt(0.15) * 25) * (0.5 - k * 0.1); i = int(d * SR); out[i:i + len(x)] += x
        return out
    if name == 'roll': t = tt(1.6); return lp(brown(len(t)), 600) * (0.6 + 0.4 * np.sin(2 * np.pi * 4 * t)) * adsr(len(t), 0.1, 0.3) * 0.5
    raise KeyError(name)
# ------------------------------------------------------------------ music
def MUS(name, d):
    out = np.zeros(int(d * SR) + SR)
    def put(x, at, v=1.0): i = int(at * SR); j = min(len(out), i + len(x)); out[i:j] += x[:j - i] * v
    if name == 'note': put(piano(NOTE(60), 5) + piano(NOTE(67), 5, 0.6), 0)
    elif name == 'joy':
        for k, m in enumerate([72, 76, 79, 84, 79, 84, 88, 91]): put(piano(NOTE(m), 1.6, 0.6), k * 0.17)
        put(piano(NOTE(60), 4) + piano(NOTE(64), 4, 0.7) + piano(NOTE(67), 4, 0.7), 1.45, 0.7)
        for k, m in enumerate([84, 88, 86, 84, 79, 81, 84]): put(piano(NOTE(m), 1.6, 0.4), 2.4 + k * 0.45)
    elif name == 'mid':
        for k, m in enumerate([57, 64, 72, 69, 57, 64, 71, 67, 53, 60, 69, 64]): put(piano(NOTE(m), 3, 0.45), k * 1.25)
    elif name == 'tense':
        t = tt(d); x = 0.6 * np.sin(2 * np.pi * NOTE(33) * t) + 0.3 * np.sin(2 * np.pi * NOTE(45) * t) + 0.15 * np.sin(2 * np.pi * NOTE(52) * t + 0.5 * np.sin(2 * np.pi * 0.1 * t))
        x *= 0.7 + 0.3 * np.sin(2 * np.pi * 0.25 * t); put(x * adsr(len(t), 3, 2) * 0.5, 0)
        for k in range(int(d / 1.0)): put(np.sin(2 * np.pi * 52 * tt(0.25)) * np.exp(-tt(0.25) * 18) * 0.5, k * 1.0); put(np.sin(2 * np.pi * 48 * tt(0.25)) * np.exp(-tt(0.25) * 18) * 0.35, k * 1.0 + 0.28)
    elif name == 'cry':
        put(pad([NOTE(45), NOTE(52), NOTE(57), NOTE(60)], min(d, 16), 2.5, 4, 0.8), 0)
        for k, m in enumerate([69, 67, 64, 60, 62, 64]): put(piano(NOTE(m), 4, 0.35), 1.5 + k * 2.1)
    elif name == 'warm':
        put(pad([NOTE(53), NOTE(57), NOTE(60), NOTE(65)], min(d, 14), 1.5, 3, 0.6), 0)
        for k, m in enumerate([72, 77, 76, 72, 69, 72, 74, 77]): put(piano(NOTE(m), 2.5, 0.4), 0.8 + k * 0.9)
    elif name == 'happy':
        mel = [(67, .75), (67, .25), (69, 1), (67, 1), (72, 1), (71, 2), (67, .75), (67, .25), (69, 1), (67, 1), (74, 1), (72, 2), (67, .75), (67, .25), (79, 1), (76, 1), (72, 1), (71, 1), (69, 2), (77, .75), (77, .25), (76, 1), (72, 1), (74, 1), (72, 2)]
        b = 0.3; tt0 = 0
        for m, l in mel: put(mbox(NOTE(m + 12), 1.0, 0.5), tt0); tt0 += l * b
    elif name == 'low':
        put(pad([NOTE(38), NOTE(45), NOTE(50)], min(d, 14), 2.5, 3, 0.7, 0.3), 0)
    elif name == 'stars':
        put(pad([NOTE(64), NOTE(71), NOTE(76), NOTE(83)], min(d, 22), 3, 5, 0.5, 0.25), 0)
        r = np.random.default_rng(3)
        for k in range(int(min(d, 22) / 0.7)): put(mbox(NOTE(r.choice([76, 79, 83, 86, 88, 91])), 1.5, 0.18), 0.5 + k * 0.7 + r.random() * 0.3)
    elif name == 'run':
        t = tt(d); bpm = 132; b = 60 / bpm
        for k in range(int(d / (b / 2))):
            m = [45, 45, 52, 45, 48, 45, 52, 55][k % 8]; x = np.sin(2 * np.pi * NOTE(m) * tt(b / 2)) * np.exp(-tt(b / 2) * 6); put(x, k * b / 2, 0.35 + 0.25 * min(1, k * b / 2 / d))
            if k % 2 == 0: put(np.sin(2 * np.pi * np.cumsum(np.interp(tt(0.2), [0, 0.2], [120, 40])) / SR) * np.exp(-tt(0.2) * 16), k * b / 2, 0.55 * min(1, k * b / 2 / (d * 0.6)))
        put(pad([NOTE(57), NOTE(64), NOTE(69), NOTE(72)], d, d * 0.8, 0.05, 0.5), 0)
        out[int(d * SR):] = 0
    elif name == 'dawn':
        put(pad([NOTE(48), NOTE(55), NOTE(62), NOTE(64), NOTE(67)], min(d, 16), 3, 4, 0.6), 0)
    elif name == 'end':
        prog = [[48, 55, 64, 67], [43, 55, 62, 67], [45, 57, 64, 69], [41, 53, 60, 69]]
        k = 0; tt0 = 0.2
        while tt0 < d - 1:
            ch = prog[k % 4]
            for j, m in enumerate(ch): put(piano(NOTE(m), 3.5, 0.42 if j else 0.55), tt0 + j * 0.18)
            put(piano(NOTE(ch[-1] + 12), 2.5, 0.25), tt0 + 1.2)
            put(pad([NOTE(x) for x in ch[1:]], 2.8, 0.8, 1.2, 0.25), tt0); tt0 += 2.6; k += 1
    return out[:int(d * SR) + int(0.5 * SR)]
# ------------------------------------------------------------------ build stems
voice = np.zeros((N, 2)); bed = np.zeros((N, 2)); fx = np.zeros((N, 2)); mus = np.zeros((N, 2))
def load(f):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)
for f, at in (C['voice'] or []):
    x = load(f); act = x[np.abs(x) > 0.02]; rms = np.sqrt(np.mean(act ** 2)) if len(act) else 0.1
    g = 0.11 / rms * (0.8 if 'l19' in f else 1.0); place(voice, x * g, at)
# ambience: daylight air + birds until the call; fridge room tone; nothing after the hum dies but faint wind
air = lp(pink(N), 700) * 0.035; tline = np.arange(N) / SR
airg = np.interp(tline, [0, 1.0, T['hum'] - 2, T['hum']], [0, 1, 1, 0])
q0, q1 = T['quiet0'], T['quiet1']; airg *= 1 - np.interp(tline, [q0 - 0.2, q0 + 0.3, q1 - 0.3, q1 + 0.8], [0, 1, 1, 0])
bed += st(air * airg)
for k in range(int(T['hum'] / 2.3)):
    at = k * 2.3 + rng.random() * 1.5
    if at > T['hum'] - 3 or (q0 - 0.5 < at < q1 + 0.5) or (T['l19'][0] - 30 < at < T['hum']): continue
    for j in range(rng.integers(1, 4)):
        d = 0.09; t = tt(d); f = rng.uniform(3200, 4800) + 900 * np.sin(2 * np.pi * 22 * t); place(bed, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) * 0.035, at + j * 0.13, 1, rng.uniform(-0.6, 0.6))
for a in C['amb']:
    d = a['b'] - a['a']; t = tt(d)
    if a['name'] == 'room': x = (0.5 * np.sin(2 * np.pi * 50 * t) + 0.3 * np.sin(2 * np.pi * 100 * t) + 0.12 * np.sin(2 * np.pi * 150 * t)) * 0.05 + lp(brown(len(t)), 300) * 0.03
    elif a['name'] == 'flies': x = bp(np.sign(np.sin(2 * np.pi * (215 + 12 * np.sin(2 * np.pi * 3 * t)) * t)), 150, 2500) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.7 * t)) * 0.06
    else: continue
    x = x * adsr(len(t), a['fi'], a['fo'] if a['name'] != 'room' else 0.005); place(bed, x, a['a'], a['vol'] / 0.35 if a['name'] == 'room' else a['vol'] * 2)
# after the blackout: very sparse wind, long gaps of near silence
k = T['hum'] + 6
while k < DUR - 6:
    place(bed, SFX('wind'), k, 0.35, rng.uniform(-0.5, 0.5)); k += rng.uniform(9, 16)
for name, at, vol, extra in C['sfx']: place(fx, SFX(name), at, vol)
# music: each cue runs until the next one starts (or its natural end); 'run' cuts dead at the lamp
cues = sorted(C['mus'], key=lambda c: c[1])
for i, (name, at, vol) in enumerate(cues):
    nxt = cues[i + 1][1] if i + 1 < len(cues) else DUR
    d = (T['runEnd'] - at) if name == 'run' else min(nxt - at + 1.5, 40)
    x = MUS(name, max(1.0, d)); fo = int((0.06 if name == 'run' else 1.5) * SR); n = len(x)
    if name != 'note' and n > fo: x[-fo:] *= np.linspace(1, 0, fo)
    place(mus, x, at, vol * 0.5)
# ducking from the voice envelope
e = np.abs(voice).max(1); e = lp(e, 6, 1); e = np.clip(e / 0.06, 0, 1)
duck = 1 - 0.5 * e
mixd = voice + fx * 0.9 + (bed + mus) * duck[:, None]
fadeN = int(0.6 * SR); end = int(DUR * SR); mixd = mixd[:end]; mixd[-fadeN:] *= np.linspace(1, 0, fadeN)[:, None]
mixd = np.tanh(mixd * 1.1) / 1.1
import wave
pcm = (np.clip(mixd, -1, 1) * 32767).astype('<i2')
with wave.open('work/premix.wav', 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
err = subprocess.run(['ffmpeg', '-hide_banner', '-i', 'work/premix.wav', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
m = json.loads(err[err.rindex('{'):])
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', 'work/premix.wav', '-af', f"loudnorm=I=-16:TP=-1.5:LRA=11:linear=true:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}", '-ar', '44100', 'work/mix.wav'], check=True)
print('mixed', DUR, 'input_i', m['input_i'])
