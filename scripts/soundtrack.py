"""Makes src/assets/soundtrack.m4a, the music of the app: calm, spacey lo-fi that runs in a loop.
Everything is generated here, no samples. Usage: uv run --no-project --with numpy --with imageio-ffmpeg python scripts/soundtrack.py [out.wav]"""
import subprocess, sys, tempfile, wave
from pathlib import Path
import numpy as np

SR, BPM, BARS = 44100, 76, 24
BEAT = 60 / BPM
N = int(round(SR * BARS * 4 * BEAT))
EDGE = SR // 2  # half a second of the loop again on both sides, so that it closes without a gap; see src/state/music.ts
rng = np.random.default_rng(23)
keys, low, drums, air = (np.zeros((N, 2)) for _ in range(4))
duck = np.ones(N)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
tt = lambda d: np.arange(int(SR * d)) / SR
noise = lambda t: rng.standard_normal(len(t))
T = lambda bar, beat=0.0: (bar * 4 + beat) * BEAT

def put(bus, t, x, g=1.0, pan=0.0):
    """Adds a sound. What rings on past the end comes back at the start, so the loop has no seam."""
    at = (int(round(t * SR)) + np.arange(len(x))) % N
    np.add.at(bus[:, 0], at, x * g * np.cos((pan + 1) * np.pi / 4) * 1.414)
    np.add.at(bus[:, 1], at, x * g * np.sin((pan + 1) * np.pi / 4) * 1.414)

def band(x, lo=0, hi=SR / 2, order=4):
    f = np.fft.rfftfreq(len(x), 1 / SR); X = np.fft.rfft(x)
    if lo: X *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** order)
    if hi < SR / 2: X *= 1 / np.sqrt(1 + (f / hi) ** order)
    return np.fft.irfft(X, len(x))

def fade(x, a=0.004, r=0.05):
    x = x.copy(); na, nr = max(int(a * SR), 1), max(int(r * SR), 1)
    x[:na] *= np.linspace(0, 1, na); x[-nr:] *= np.linspace(1, 0, nr); return x

# ------------------------------------------------------------------ instruments
def rhodes(m, d, v=0.7):
    """An electric piano: a sine bent by another one, softer when played softly, with a little metal at the start."""
    t = tt(d + 0.5); f = hz(m)
    body = np.sin(2 * np.pi * f * t + 1.5 * v * np.exp(-t * 2.2) * np.sin(2 * np.pi * f * t))
    tine = 0.09 * v * np.sin(2 * np.pi * f * 7.02 * t) * np.exp(-t * 16)
    return fade((body + tine) * np.exp(-t * (0.55 + m / 90)) * np.where(t < d, 1, np.exp(-(t - d) * 9)) * v, 0.005, 0.08)
def flute(m, d, v=0.6):
    """The voice of the tune: round, a little breathy, with a slow vibrato."""
    t = tt(d + 0.35); f = hz(m) * (1 + 0.0045 * np.sin(2 * np.pi * 4.6 * t) * np.clip((t - 0.25) * 3, 0, 1) - 0.02 * np.exp(-t * 30))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) + 0.16 * np.sin(2 * ph) + 0.07 * np.sin(3 * ph) + 0.05 * band(noise(t), 900, 3500)
    return fade(x * np.where(t < d, 1, np.exp(-(t - d) * 11)) * v, 0.05, 0.1)
def bell(m, d=2.2, v=0.5):
    t = tt(d); f = hz(m); return fade(np.sin(2 * np.pi * f * t + 0.9 * np.exp(-t * 6) * np.sin(2 * np.pi * f * 3.01 * t)) * np.exp(-t * 2.4) * v, 0.004, 0.3)
def pad(ch, d, cut):
    t = tt(d); x = np.zeros_like(t)
    for m in ch:
        for det, ph in ((-.004, 0.3), (.0045, 2.1)):
            for k in range(1, 9): x += np.sin(2 * np.pi * hz(m) * (1 + det) * k * t + ph * k) / k / np.sqrt(1 + (k * hz(m) / cut) ** 4)
    return fade(x * 0.09, 1.1, 1.3)
def bass(m, d):
    t = tt(d + 0.12); f = hz(m); return fade(np.tanh(1.3 * np.sin(2 * np.pi * f * t) + 0.22 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 0.7) * np.where(t < d, 1, np.exp(-(t - d) * 22)), 0.012, 0.04)
def kick():
    t = tt(0.42); return fade(np.sin(2 * np.pi * (45 * t + 3.4 * (1 - np.exp(-t * 28)))) * np.exp(-t * 8) + 0.05 * band(noise(t), 600, 2500) * np.exp(-t * 180))
def snare():
    t = tt(0.32); return fade(0.35 * np.sin(2 * np.pi * (178 * t + 0.6 * (1 - np.exp(-t * 40)))) * np.exp(-t * 24) + 0.5 * band(noise(t), 900, 5200) * np.exp(-t * 19), 0.002)
def rim():
    t = tt(0.09); return fade(np.sin(2 * np.pi * 820 * t) * np.exp(-t * 95) + 0.3 * band(noise(t), 1500, 5000) * np.exp(-t * 130), 0.001, 0.02)
def hat(d):
    t = tt(d + 0.05); return fade(band(noise(t), 6200, 11000) * np.exp(-t / d * 3.5), 0.002, 0.03)

# ------------------------------------------------------------------ the piece, in D flat major
# a chord is its root for the bass and four notes for the piano
GB, FM, EB, DB, AB, BB = (42, (58, 61, 65, 68)), (41, (56, 60, 63, 67)), (39, (54, 58, 61, 65)), (37, (53, 56, 60, 63)), (32, (54, 58, 61, 65)), (34, (56, 61, 65, 72))
SONG = [GB, FM, EB, DB, GB, FM, EB, AB,  EB, AB, DB, BB, EB, AB, GB, FM,  BB, GB, DB, AB, BB, GB, EB, AB]
QUIET = range(16, 20)                                    # the drums rest here
TUNE = {  # bar: beat, length, note
    1: [(2.5, 1.2, 80)], 3: [(1, .9, 77), (2, 1.6, 75)], 5: [(2.5, .5, 80), (3, .9, 82)], 7: [(1, .9, 77), (2, .5, 75), (2.5, 1.2, 73)],
    8: [(.5, .9, 77), (1.5, .5, 75), (2, 1.5, 73)], 9: [(.5, .5, 70), (1, 1.3, 73), (2.5, 1.4, 75)], 10: [(0, 1.4, 77), (1.5, .5, 80), (2, 1.8, 75)], 11: [(1, .9, 73), (2, 1.8, 68)],
    12: [(.5, .9, 77), (1.5, .5, 80), (2, 1.5, 82)], 13: [(.5, .5, 80), (1, 1.3, 77), (2.5, 1.4, 75)], 14: [(0, 1.4, 73), (1.5, .5, 75), (2, 1.8, 77)], 15: [(1, .9, 75), (2, 1.8, 72)],
}
swing = lambda b: b + (0.09 if round(b * 4) % 4 == 2 else 0.045 if round(b * 4) % 2 else 0)   # the off-beats come late
loose = lambda: rng.normal(0, 0.006)

def echo(bus, t, x, g, pan, times=3):
    for k in range(times + 1): put(bus, t + k * 0.75 * BEAT, x if k == 0 else band(x, 300, 2600 / k), g * 0.45 ** k, pan * (-1) ** k)

for bar, (root, chord) in enumerate(SONG):
    calm, bright = bar in QUIET, 8 <= bar < 16
    # piano: the chord, rolled a little, then lighter answers off the beat
    hits = [(0, 2.9, .62)] if calm else [(0, 1.5, .74), (1.5, .8, .42), (2.5, 1.3, .55)] if bar % 2 == 0 else [(0, 2.2, .7), (2.5, .5, .4), (3.5, .5, .36)]
    for beat, long, v in hits:
        for i, m in enumerate(chord): put(keys, T(bar, swing(beat)) + i * 0.013 + loose(), rhodes(m, long * BEAT, v * rng.uniform(.88, 1.05)), 0.24, (i - 1.5) * 0.28)
    put(air, T(bar) - 0.5, pad([m for m in chord] + [root + 12], 4 * BEAT + 1.3, 1100 if calm else 620), 1.15 if calm else 0.62, 0.35 * (-1) ** bar)
    # bass: the root, and a step towards the next one
    if calm: put(low, T(bar), bass(root, 3.4 * BEAT), 0.3)
    else:
        put(low, T(bar), bass(root, 1.35 * BEAT), 0.42)
        put(low, T(bar, swing(1.5)), bass(root, .45 * BEAT), 0.3)
        put(low, T(bar, swing(2.5)), bass(root + (7 if bar % 2 else 0), .9 * BEAT), 0.36)
        if bar % 4 == 3: put(low, T(bar, swing(3.5)), bass(SONG[(bar + 1) % BARS][0] - 5, .4 * BEAT), 0.28)
    for beat, long, m in TUNE.get(bar, []): echo(keys, T(bar, swing(beat)) + loose(), flute(m, long * BEAT) if bright else bell(m), 0.13 if bright else 0.12, 0.3, 3)
    # slow arpeggio of stars while the drums rest
    if calm:
        for k in range(8): echo(keys, T(bar, k / 2), bell((chord * 2)[k] + (24 if k % 4 > 1 else 12), 1.6), 0.055, 0.6 * (-1) ** k, 2)
    else:
        for beat, v in [(0, 1), (1.75, .45), (2.5, .8)] if bar % 2 == 0 else [(0, 1), (2.5, .85), (3.75, .35)]:
            t = T(bar, swing(beat)); put(drums, t, kick(), 0.62 * v)
            at = (int(t * SR) + np.arange(int(0.32 * SR))) % N; duck[at] = np.minimum(duck[at], 1 - 0.34 * v * (1 - np.linspace(0, 1, len(at))) ** 1.4)
        for beat in (1, 3): put(drums, T(bar, beat) + 0.012, snare(), 0.3); put(drums, T(bar, beat) + 0.012, rim(), 0.1, 0.2)
        for k in range(8): put(drums, T(bar, swing(k / 2)) + loose(), hat(0.13 if k == 5 and bar % 2 else 0.05), (0.085 if k % 2 else 0.05) * rng.uniform(.7, 1.1), 0.3)
        if bar % 8 == 7: [put(drums, T(bar, swing(3 + k / 4)), rim(), 0.07 + 0.03 * k, 0.5 - 0.3 * k) for k in range(4)]

# far away: a wind that comes and goes with the sections
t = np.arange(N) / N
wind = np.stack([band(rng.standard_normal(N), 250, 900) for _ in (0, 1)], 1) * (0.35 + 0.65 * np.sin(np.pi * t * 3) ** 2)[:, None]
# the record: hiss, and crackle where dust lies
dust = np.zeros(N); at = rng.integers(0, N, 620); dust[at] = rng.exponential(0.5, 620) * rng.choice([-1, 1], 620)
record = band(dust, 900, 6500) * 0.5 + band(rng.standard_normal(N), 1500, 7000) * 0.0032

wet = lambda bus, g: bus * duck[:, None] * g
dry = wet(keys, 1.15) + wet(low, 0.6) + drums * 1.15 + wet(air, 0.34) + wind * 0.012
ring = np.arange(int(SR * 3)) / SR
room = rng.standard_normal((len(ring), 2)) * np.exp(-ring * 2.0)[:, None]
for ch in (0, 1):
    src = band(keys[:, ch] * 0.75 + air[:, ch] * 0.5 + drums[:, ch] * 0.09, 280, 3800)
    dry[:, ch] += np.fft.irfft(np.fft.rfft(src) * np.fft.rfft(room[:, ch], N), N) * 0.011   # round and round, like everything here
dry *= 0.62 / np.quantile(np.abs(dry), 0.999)
# an old tape: it runs a little unevenly, and has lost its highest notes
i = np.arange(N); slip = SR * (0.0011 * np.sin(2 * np.pi * 37 * t) + 0.00045 * np.sin(2 * np.pi * 101 * t + 1) + 0.000018 * np.sin(2 * np.pi * 517 * t))
mix = np.stack([np.interp((i + slip) % N, np.arange(N + 1), np.append(dry[:, ch], dry[0, ch])) for ch in (0, 1)], 1)
mix = np.stack([band(np.tanh(mix[:, ch] + 0.9 * band(mix[:, ch], 1400)), 34, 9000, 3) + record for ch in (0, 1)], 1)
mix *= 0.7 / np.abs(mix).max()

out = Path(__file__).parent.parent / 'src/assets/soundtrack.m4a'
full = np.concatenate([mix[-EDGE:], mix, mix[:EDGE]])
wav = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(tempfile.mkdtemp()) / 'soundtrack.wav'
with wave.open(str(wav), 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((full * 32767).astype('<i2').tobytes())
import imageio_ffmpeg
out.parent.mkdir(exist_ok=True)
subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-y', '-loglevel', 'error', '-i', str(wav), '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', str(out)], check=True)
if len(sys.argv) < 2: wav.unlink(); wav.parent.rmdir()
print(f'{out.name}: {N / SR:.6f} s in the loop, {out.stat().st_size / 1e6:.2f} MB')
