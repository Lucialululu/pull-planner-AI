"""Synthesises the soundtrack from cues.json. Everything here is generated: no samples.
usage: python audio.py cues.json out.wav"""
import json, sys, wave
import numpy as np

SR, BEAT = 48000, 32 / 60          # 112.5 bpm: one beat is 32 frames of the film
T = lambda bar, beat=0.0: (bar * 4 + beat) * BEAT
DUR = T(22, 1.5)
N = int(SR * DUR)
rng = np.random.default_rng(9)
music, bed, fx, duck = np.zeros((N, 2)), np.zeros((N, 2)), np.zeros((N, 2)), np.ones(N)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
tt = lambda d: np.arange(int(SR * d)) / SR
noise = lambda t: rng.standard_normal(len(t))

def put(bus, t, x, g=1.0, pan=0.0):
    i = int(round(t * SR))
    if i >= N: return
    if i < 0: x, i = x[-i:], 0
    x = x[: N - i]
    p = np.clip(pan, -1, 1) if np.isscalar(pan) else np.clip(pan[: len(x)], -1, 1)
    bus[i:i + len(x), 0] += x * g * np.cos((p + 1) * np.pi / 4) * 1.414
    bus[i:i + len(x), 1] += x * g * np.sin((p + 1) * np.pi / 4) * 1.414

def band(x, lo=0, hi=SR / 2):
    """FFT band filter with soft edges."""
    f = np.fft.rfftfreq(len(x), 1 / SR); X = np.fft.rfft(x)
    if lo: X *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 6)
    if hi < SR / 2: X *= 1 / np.sqrt(1 + (f / hi) ** 6)
    return np.fft.irfft(X, len(x))

def fade(x, a=0.002, r=0.01):
    x = x.copy(); na, nr = max(int(a * SR), 1), max(int(r * SR), 1)
    x[:na] *= np.linspace(0, 1, na); x[-nr:] *= np.linspace(1, 0, nr); return x

def saw(f, d, cut, det=0.0, sweep=None):
    """Sawtooth out of sines, so nothing aliases. `sweep` closes the filter: cut falls to cut * sweep."""
    t = tt(d); x = np.zeros_like(t)
    c = cut if sweep is None else cut * (sweep + (1 - sweep) * np.exp(-t * 14))
    for k in range(1, int(min(cut * 2.6, 13000) / f) + 1):
        x += np.sin(2 * np.pi * f * (1 + det) * k * t + k * 1.7) / k / np.sqrt(1 + (k * f / c) ** 4)
    return x * 0.6

# ------------------------------------------------------------------ drums
def kick(d=0.36):
    t = tt(d); return fade(np.tanh(2.6 * np.sin(2 * np.pi * (46 * t + 5.6 * (1 - np.exp(-t * 36)))) * np.exp(-t * 8.5)) + 0.22 * band(noise(t), 2500) * np.exp(-t * 320))
def snare():
    """A gated one: a big room that is cut off."""
    t = tt(0.3); gate = np.where(t < 0.19, 1, np.exp(-(t - 0.19) * 70))
    body = np.sin(2 * np.pi * (185 * t + 1.2 * (1 - np.exp(-t * 50)))) * np.exp(-t * 20)
    return fade((0.8 * body + band(noise(t), 700, 9000) * (0.75 * np.exp(-t * 26) + 0.3)) * gate * 0.62)
def hat(d=0.04):
    t = tt(d + 0.03); return fade(band(noise(t), 8000) * np.exp(-t / d * 4))
def tom(f):
    t = tt(0.34); return fade(np.tanh(1.8 * np.sin(2 * np.pi * (f * t + 1.6 * (1 - np.exp(-t * 26)))) * np.exp(-t * 11)) + band(noise(t), 300, 3000) * np.exp(-t * 60) * 0.25)
def boom(d=2.2, f=34.6):
    t = tt(d); return fade(np.tanh(2 * np.sin(2 * np.pi * (f * t + 8 * (1 - np.exp(-t * 16)))) * np.exp(-t * 2.3)) + band(noise(t), 200, 4000) * np.exp(-t * 9) * 0.35, r=0.25)
def crash(d=2.2):
    t = tt(d); return fade(band(noise(t), 4200) * np.exp(-t * 2.2), r=0.4)

# ------------------------------------------------------------------ instruments
ROOT = [37, 33, 30, 32]            # C sharp minor: C#m, A, F#m, G#
CHORD = [[52, 56, 61, 63, 68], [52, 57, 61, 64, 68], [54, 57, 61, 64, 69], [51, 56, 60, 63, 68]]
def bass(m, d=0.14, g=1.0):
    t = tt(d); return fade(np.tanh(1.8 * (0.9 * np.sin(2 * np.pi * hz(m) * t) + saw(hz(m), d, 900 * g, sweep=0.25))) * np.exp(-t * 5), 0.003, 0.02)
def arp(m, d=0.2, cut=3200):
    return fade((saw(hz(m), d, cut, -.002, 0.2) + saw(hz(m), d, cut, .003, 0.2)) * np.exp(-tt(d) * 13), 0.002, 0.02)
def bell(m, d=1.1):
    t = tt(d); f = hz(m); return fade(np.sin(2 * np.pi * f * t + 2.2 * np.exp(-t * 9) * np.sin(2 * np.pi * f * 3.01 * t)) * np.exp(-t * 4.2), 0.002, 0.1)
def lead(m, d):
    t = tt(d + 0.12); vib = 1 + 0.004 * np.sin(2 * np.pi * 5.4 * t) * np.clip((t - 0.15) * 5, 0, 1)
    x = np.zeros_like(t)
    for det in (-.006, 0, .006):
        ph = 2 * np.pi * np.cumsum(hz(m) * (1 + det) * vib) / SR
        for k in range(1, 12): x += np.sin(k * ph + k) / k / np.sqrt(1 + (k * hz(m) / 3600) ** 4)
    return fade(x * 0.3 * np.where(t < d, 1, np.exp(-(t - d) * 30)), 0.008, 0.02)
def pad(ch, d, cut, a=0.3, r=0.4):
    x = np.zeros(int(SR * d))
    for m in ch:
        for dd in (-.005, 0, .006): x += saw(hz(m), d, cut, dd)[: len(x)]
    return fade(x * 0.045, a, r)
def swell(x, fro=0.0, power=1.5):
    u = np.linspace(0, 1, len(x)); return x * (fro + (1 - fro) * u ** power)

def riser(d):
    """Wind that climbs and turns faster and faster around the head, and a rising tone in it."""
    t = tt(d); u = t / d; n = noise(t); out = np.zeros_like(t)
    for lo, hi, c in ((200, 800, .1), (800, 2200, .4), (2200, 6000, .72), (6000, 14000, 1.0)):
        out += band(n, lo, hi) * np.exp(-((u - c) / 0.32) ** 2)
    ph = 2 * np.pi * np.cumsum(hz(37) * 2 ** (u ** 1.5 * 3)) / SR
    tone = sum(np.sin(k * ph) / k for k in range(1, 7))
    x = fade((out * 0.6 + 0.16 * tone * u) * u ** 1.4, r=0.02)
    return x, 0.75 * u * np.sin(2 * np.pi * np.cumsum(0.5 + 4 * u ** 2) / SR)
def faller(d):
    x, pan = riser(d); return x[::-1].copy(), pan[::-1]
def whoosh(d=0.6, peak=0.6):
    t = tt(d); u = t / d; n = noise(t)
    return fade(band(n, 200, 1200) * np.sin(np.pi * u) ** 2 + 0.6 * band(n, 1200, 6500) * np.exp(-((u - peak) / .2) ** 2), r=0.05)

def hit_kick(t, g=1.0):
    put(music, t, kick(), 0.85 * g)
    i = int(t * SR); n = min(int(0.3 * SR), N - i)
    duck[i:i + n] = np.minimum(duck[i:i + n], 1 - g * 0.78 * (1 - np.linspace(0, 1, n) ** 1.3))

def echo(bus, t, x, g, pan=0.4, times=3, step=0.75):
    """A dotted echo that jumps from side to side."""
    for k in range(times + 1): put(bus, t + k * step * BEAT, x, g * 0.42 ** k, pan * (-1) ** k)

# ------------------------------------------------------------------ the piece
FIGURE = [0, 2, 4, 2, 3, 4, 1, 3, 0, 2, 4, 3, 2, 4, 1, 3]
def groove(first, last, arps=1.0, kicks=(0, 1.5, 2.5), fill=True, drive=1.0, base=0):
    """`first` to `last` in bars; the chord follows the bar."""
    for b in range(int(round(first * 4)), int(round(last * 4))):
        bar, beat, t = b // 4, b % 4, b * BEAT
        ch, root = CHORD[(bar - base) % 4], ROOT[(bar - base) % 4]
        closing = fill and b >= last * 4 - 1
        for k in kicks:
            if int(k) == beat and not (closing and k > 2): hit_kick(t + (k % 1) * BEAT)
        if beat % 2: put(music, t, snare(), 0.62)
        if closing:
            for k in range(4): put(music, t + k * BEAT / 4, tom([150, 126, 104, 84][k]), 0.42, 0.6 - 0.4 * k)
        for k in range(4):
            put(music, t + k * BEAT / 4, hat(0.09 if k == 2 else 0.028), 0.17 if k == 2 else 0.075, 0.25 * (-1) ** k)
            s = beat * 4 + k
            if s % 4: put(bed, t + k * BEAT / 4, bass(root + (12 if s % 8 == 6 else 0), 0.13, drive), 0.42)
            else: put(bed, t, bass(root, 0.13, drive), 0.3)
            if arps: put(bed, t + k * BEAT / 4, arp(ch[FIGURE[s]] + 12, cut=2600 * drive), 0.16 * arps, 0.55 * (-1) ** s)
        if beat == 0: put(bed, t, pad(ch, min(4, last * 4 - b) * BEAT, 1500 * drive, 0.02, 0.1), 0.9)

def tune(first, notes, g=0.34):
    """Notes are (beat, length, pitch), counted from the bar `first`."""
    for b, d, m in notes: echo(bed, T(first, b), lead(m, d * BEAT), g, 0.35, 2)

# bars 0 to 4: alone in space, then the ship charges up and jumps
put(bed, 0, swell(pad([25, 37, 44], T(4), 420, 1.5, 0.1), 0.45), 2.4)
for bar, ch in ((0, 0), (1, 1), (2, 0), (3, 3)): put(bed, T(bar), pad(CHORD[ch], T(1), 650 + 260 * bar, 0.5, 0.3), 0.9)
for k in range(17):
    if k > 1: echo(bed, k * BEAT / 2, bell(CHORD[[0, 1, 0][min(k // 8, 2)]][FIGURE[k % 16]] + 24, 0.7), 0.07 + 0.03 * (k % 4 == 2), 0.6)
for b in (4, 4.5, 6, 6.5, 8, 8.5): put(music, b * BEAT, kick(), 0.42 if b % 1 == 0 else 0.26)
wind, turn = riser(T(4) - T(2, 1))
put(music, T(2, 1), wind, 0.62, turn)
for b in range(10, 16):                                    # toms that hurry
    step = 1 if b < 12 else 2 if b < 14 else 4
    for k in range(step):
        u = (b + k / step - 10) / 6
        if b + k / step < 15.7: put(music, (b + k / step) * BEAT, tom(70 + 70 * u), 0.26 + 0.34 * u, 0.4 * (-1) ** (b * step + k))
for k in range(20): put(bed, T(2, 2) + k * BEAT / 4, arp(CHORD[0 if k < 6 else 3][FIGURE[k % 16]] + 12 * (k > 9), cut=700 + 160 * k), 0.07 + 0.007 * k, 0.6 * (-1) ** k)

# bars 4 to 9.5: inside
groove(4, 6, drive=1.0)
groove(6, 7, arps=0.5, kicks=(0,), fill=True, drive=0.55)
groove(7, 9.5, drive=1.15)
tune(8, [(0, 1.4, 80), (1.5, .4, 78), (2, .9, 76), (3, .9, 73), (4, 1.4, 76), (5.5, .4, 75)], 0.26)
# 9.5 to 12: the team
for k in range(8): put(bed, T(9, 2) + k * BEAT / 4, bass(33, 0.13, 0.6), 0.36)
hit_kick(T(9, 2)); put(bed, T(9, 2), pad(CHORD[1], BEAT * 2, 1100, 0.02, 0.1), 0.9)
groove(10, 12, drive=1.15)
tune(10, [(3, .9, 73), (4, .9, 75), (5, .9, 76), (6, .9, 80), (7, .9, 84)], 0.2)

# bars 12 to 14: holding one's breath
for bar, ch, cut in ((12, 1, 700), (13, 3, 1100)): put(bed, T(bar), pad(CHORD[ch] + [ROOT[ch]], T(1) - 0.05, cut, 0.05, 0.2), 1.5)
for b in range(48, 56):
    if b < 55: put(music, b * BEAT, kick(), 0.5); put(music, (b + 0.42) * BEAT, kick(), 0.24)
wind, turn = riser(T(1) - 0.1)
put(music, T(13), wind, 0.55, turn)
for k in range(15): put(music, T(13) + k * BEAT / 4, hat(0.03), 0.06 + 0.012 * k, 0.4 * (-1) ** k)
for k in range(10): put(music, T(13, 2) + k * BEAT / (4 if k < 8 else 8) * (1 if k < 8 else 2), snare(), 0.08 + 0.03 * k) if k < 7 else None

# bars 14 to 15.25: the answer; to 17: weightless, up through the hatch; to 19.5: out of the window
groove(14, 15.25, drive=1.4, fill=False, kicks=(0, 1.5, 2, 2.5), base=14)
groove(15.25, 17, arps=1.3, kicks=(0,), drive=0.6, base=14)
for k in range(14): echo(bed, T(15, 1) + k * BEAT / 2, bell(CHORD[1 if k < 6 else 2][k % 5] + 12 * (1 + k // 5), 0.8), 0.1, 0.6 * (-1) ** k, 2)
put(music, T(17), crash(1.6), 0.2)
groove(17, 19.5, drive=1.5, fill=False, kicks=(0, 1.5, 2, 2.5), base=14)
tune(14, [(0, 1.4, 80), (1.5, .4, 83), (2, .9, 85), (3, .4, 83), (3.5, .4, 80), (4, 1.4, 81)], 0.34)
tune(17, [(0, 1.4, 80), (1.5, .4, 78), (2, .9, 75), (3, .9, 78), (4, 1.4, 80), (5.5, .4, 83), (6, .9, 85), (7, .9, 88), (8, 1.9, 85)], 0.34)
# 19.5 to 21: back through the warp
wind, turn = riser(T(21) - T(19, 2.5) - 0.06)
put(music, T(19, 2.5), wind, 0.55, turn)
put(bed, T(19, 2.5), pad([44, 51, 56, 60, 63], T(21) - T(19, 2.5), 1300, 0.1, 0.05), 1.3)
for k in range(10):
    b = 80 + k * 0.5 if k < 4 else 82 + (k - 4) * 0.25
    if b < 83.6: put(music, b * BEAT, tom(76 + 9 * k), 0.3 + 0.03 * k, 0.5 * (-1) ** k)
# 21: the name, ringing out
last = [37, 49, 56, 61, 63, 64, 68]
rest = DUR - T(21); x = tt(rest)
ring = sum(saw(hz(m), rest, 2200, dd) for m in last for dd in (-.004, .005)) * np.exp(-x * 0.85) * 0.05
put(bed, T(21), fade(ring, 0.004, 1.0), 1.5)
put(bed, T(21), fade(np.sin(2 * np.pi * hz(25) * x) * np.exp(-x * 0.9), 0.01, 0.8), 0.55)
for k in range(7): echo(bed, T(21, 1 + k * 0.5), bell([80, 85, 87, 92, 88, 87, 85][k], 1.0), 0.13 * 0.9 ** k, 0.6)
music += bed * duck[:, None]

# ------------------------------------------------------------------ the picture's own sounds
def tick():
    t = tt(0.05); return fade(band(noise(t), 1500, 7000) * np.exp(-t * 170) + 0.4 * np.sin(2 * np.pi * 240 * t) * np.exp(-t * 110))
def blip(m, d=0.16):
    t = tt(d); return fade(np.sin(2 * np.pi * np.cumsum(hz(m) * (1 + 0.6 * np.exp(-t * 60))) / SR) * np.exp(-t * 26))
def slide(d=0.34):
    t = tt(d); u = t / d; return fade(band(noise(t), 500, 5000) * np.sin(np.pi * u ** 0.6) ** 2, r=0.05)
def thud():
    t = tt(0.3); return fade(np.tanh(2 * np.sin(2 * np.pi * (58 * t + 2.4 * (1 - np.exp(-t * 30)))) * np.exp(-t * 14)) + band(noise(t), 200, 1800) * np.exp(-t * 45) * 0.5)
def impact(t, g=1.0):
    put(fx, t, boom(), 0.9 * g); put(fx, t, crash(), 0.3 * g)
def before(t, d=0.6, g=0.4):
    put(fx, t - d * 0.62, whoosh(d), g)

UP = [68, 72, 75, 80, 84, 87, 92]
for c in json.load(open(sys.argv[1])):
    t, name, v = c['t'], c['name'], c['v']
    if name == 'title': impact(t, 0.55); before(t, 0.9, 0.35)
    elif name == 'board': put(fx, t, tick(), 1.0); put(fx, t, boom(1.4, 52), 0.7); put(fx, t, whoosh(1.1, 0.75), 0.35)
    elif name in ('drop', 'verdict', 'end'): impact(t, 1.0)
    elif name == 'click': put(fx, t, tick(), 0.9); put(fx, t + 0.008, blip(80), 0.32)
    elif name == 'fly': put(fx, t, whoosh(1.9, 0.6), 0.55, np.linspace(-0.6, 0.4, int(SR * 1.9)))
    elif name == 'whoosh': before(t, 0.55, 0.42)
    elif name == 'cut': before(t, 0.5, 0.45); put(fx, t, thud(), 0.5)
    elif name == 'add': put(fx, t, tick(), 0.5); echo(fx, t, bell(UP[v], 0.5), 0.22, 0.12 * (v - 3), 1)
    elif name == 'open': before(t, 0.5, 0.35); put(fx, t, thud(), 0.6); echo(fx, t, bell(85, 0.9), 0.2, 0.3, 2)
    elif name == 'flip': put(fx, t, slide(), 0.5, [0.4, 0, 0, 0.4][v]); put(fx, t, tick(), 0.6)
    elif name == 'pick': put(fx, t, tick(), 0.7); put(fx, t + 0.12, slide(0.42), 0.3, 0.2 * (v - 1.5))
    elif name == 'land': put(fx, t, thud(), 0.55, 0.25 * (v - 1.5)); put(fx, t, bell([73, 75, 80, 84][v], 0.6), 0.2, 0.25 * (v - 1.5))
    elif name == 'premium':
        put(fx, t, tick(), 0.8)
        for k in range(8): put(fx, t + k * BEAT / 8, bell([68, 72, 75, 80, 84, 87, 92, 96][k], 0.8), 0.13, 0.5 * (-1) ** k)
    elif name == 'question': before(t, 0.6, 0.45); impact(t, 0.7)
    elif name == 'think':
        for k in range(7): put(fx, t + k * BEAT / 2, blip(68 + (k % 2) * 7, 0.1), 0.16, 0.3 * (-1) ** k)
    elif name == 'room': before(t, 0.45, 0.4); put(fx, t, boom(0.8, 44), 0.6); put(fx, t, crash(0.6), 0.14)
    elif name == 'climb':
        wind, turn = riser(3.0); put(fx, t, wind, 0.3, turn)
        for k in range(12): put(fx, t + k * BEAT / 2, bell([61, 64, 68, 73, 76, 80, 85, 88, 92, 97, 100, 104][k], 0.9), 0.05 + 0.006 * k, 0.5 * (-1) ** k)
    elif name == 'space': put(fx, t, boom(1.6, 40), 0.5); put(fx, t, whoosh(2.6, 0.45), 0.6, np.linspace(0.5, -0.4, int(SR * 2.6)))
    elif name == 'arrive': put(fx, t, boom(1.8, [44, 37][v]), 0.55); put(fx, t, crash(1.4), 0.13); echo(fx, t, bell([85, 80][v], 1.2), 0.16, 0.4, 3)
    elif name == 'leave': put(fx, t, faller(0.8)[0], 0.4)
    else: raise SystemExit(f'No sound for {name}')

mix = music * 0.72 + fx * 0.62
# a large, dark room around everything but the drums
ir = rng.standard_normal((int(SR * 2.2), 2)) * np.exp(-np.arange(int(SR * 2.2)) / SR * 3.1)[:, None]
n = 1 << int(np.ceil(np.log2(N + len(ir))))
for ch in (0, 1):
    wet = np.fft.irfft(np.fft.rfft(band(bed[:, ch] * 0.6 + fx[:, ch] * 0.5, 300, 5200), n) * np.fft.rfft(ir[:, ch], n), n)[:N]
    mix[:, ch] += wet * 0.0105
mix = np.stack([band(mix[:, ch], 26) for ch in (0, 1)], 1)
# more air, and wider above the bass
side = (mix[:, 0] - mix[:, 1]) / 2; mid = (mix[:, 0] + mix[:, 1]) / 2
mid, side = mid + 0.5 * band(mid, 2200), 1.5 * band(side, 180) + 0.5 * band(side, 2200)
mix = np.stack([mid + side, mid - side], 1)
mix = np.tanh(mix * 0.75)
mix[-int(0.9 * SR):] *= np.linspace(1, 0, int(0.9 * SR))[:, None] ** 1.5
mix *= 0.89 / np.abs(mix).max()
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
