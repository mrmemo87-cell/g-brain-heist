# Synthesises the music bed and the SFX for this episode (no external samples needed).
import numpy as np, wave, sys
SR = 44100
def save(name, x):
    x = np.clip(x, -1, 1); y = (x * 32767).astype(np.int16)
    if y.ndim == 1: y = np.stack([y, y], 1)
    with wave.open(name, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes())
def env(n, a=0.005, r=0.2):
    t = np.arange(n) / SR; return np.minimum(1, t / a) * np.exp(-t / r)
def pluck(f, dur, r=0.35, br=3):
    n = int(dur * SR); t = np.arange(n) / SR
    x = sum((0.6 ** k) * np.sin(2 * np.pi * f * (k + 1) * t) for k in range(br))
    return x * env(n, 0.004, r)
rng = np.random.default_rng(7)
# --- music bed: light marimba-ish plucks over soft pads, 112 bpm, I-V-vi-IV in C, 8 bars looped
bpm = 112; beat = 60 / bpm; bars = 8; L = int(bars * 4 * beat * SR)
bed = np.zeros(L)
prog = [[261.6, 329.6, 392.0], [196.0, 246.9, 293.7], [220.0, 261.6, 329.6], [174.6, 220.0, 261.6]]
mel = [0, 2, 1, 2, 0, 1, 2, 1]
for b in range(bars):
    ch = prog[b % 4]; t0 = b * 4 * beat
    # pad
    n = int(4 * beat * SR); tt = np.arange(n) / SR
    pad = sum(np.sin(2 * np.pi * f * tt) for f in ch) * 0.05 * np.minimum(1, tt / 0.3) * np.minimum(1, (4 * beat - tt) / 0.3)
    i0 = int(t0 * SR); bed[i0:i0 + n] += pad
    # bass on 1 and 3
    for q in (0, 2):
        x = pluck(ch[0] / 2, 1.0, 0.25, 2) * 0.22; j = int((t0 + q * beat) * SR); bed[j:j + len(x)] += x[:L - j]
    # eighth-note plucks
    for e in range(8):
        f = ch[mel[e]] * (2 if e % 4 == 3 else 1)
        x = pluck(f * 2, 0.5, 0.12, 3) * (0.12 if e % 2 else 0.16); j = int((t0 + e * beat / 2) * SR); bed[j:j + len(x)] += x[:L - j]
    # soft shaker on off-beats
    for e in range(8):
        n2 = int(0.06 * SR); x = rng.standard_normal(n2) * env(n2, 0.002, 0.02) * 0.035
        x = np.convolve(x, [1, -1], 'same'); j = int((t0 + e * beat / 2 + beat / 4) * SR); bed[j:j + n2] += x[:L - j]
bed /= np.max(np.abs(bed)) * 1.25
save('bed.wav', bed)
# --- sfx
n = int(0.12 * SR); t = np.arange(n) / SR
save('pop.wav', np.sin(2 * np.pi * (500 + 900 * t / 0.12) * t) * env(n, 0.002, 0.04) * 0.8)
n = int(0.45 * SR); t = np.arange(n) / SR; x = rng.standard_normal(n)
from numpy.fft import rfft, irfft
X = rfft(x); fr = np.fft.rfftfreq(n, 1 / SR); X *= np.exp(-((fr - 2500) / 1800) ** 2); x = irfft(X, n)
save('whoosh.wav', x / np.max(np.abs(x)) * np.sin(np.pi * t / 0.45) ** 2 * 0.5)
n = int(0.35 * SR); t = np.arange(n) / SR
save('buzz.wav', np.sign(np.sin(2 * np.pi * 110 * t)) * 0.25 * env(n, 0.005, 0.2) + np.sign(np.sin(2 * np.pi * 116 * t)) * 0.2 * env(n, 0.005, 0.2))
n = int(0.6 * SR); t = np.arange(n) / SR
save('ding2.wav', (np.sin(2 * np.pi * 1318.5 * t) + 0.5 * np.sin(2 * np.pi * 2637 * t)) * env(n, 0.002, 0.25) * 0.5)
# meow: pitch glide with a formant-ish wobble
n = int(0.7 * SR); t = np.arange(n) / SR; f = 520 + 380 * np.sin(np.pi * t / 0.7) - 200 * (t / 0.7)
ph = 2 * np.pi * np.cumsum(f) / SR; x = (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.25 * np.sin(3 * ph)) * np.sin(np.pi * t / 0.7) ** 0.6
save('meow.wav', x * 0.35)
# yawn: low glide down, breathy
n = int(1.2 * SR); t = np.arange(n) / SR; f = 330 - 160 * (t / 1.2)
ph = 2 * np.pi * np.cumsum(f) / SR; x = (np.sin(ph) + 0.4 * np.sin(2 * ph)) * np.sin(np.pi * t / 1.2) * 0.25 + rng.standard_normal(n) * 0.03 * np.sin(np.pi * t / 1.2)
save('yawn.wav', x)
# pencil scratch
n = int(1.6 * SR); t = np.arange(n) / SR; x = rng.standard_normal(n); X = rfft(x); fr = np.fft.rfftfreq(n, 1 / SR); X *= np.exp(-((fr - 4000) / 1500) ** 2); x = irfft(X, n)
save('scratch.wav', x / np.max(np.abs(x)) * (0.5 + 0.5 * np.sin(2 * np.pi * 6 * t)) * 0.18)
print('ok')
