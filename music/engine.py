"""配乐渲染引擎：采样乐器（MuseScore_General，MIT/CC0）加 numpy 合成器。
每条音轨先渲染，再把尾音折回开头，所以循环处没有接缝；混响用环形卷积，同样首尾相接。"""
import numpy as np, fluidsynth, pyloudnorm, re
from scipy.signal import butter, sosfilt, sosfiltfilt
SR = 44100
SF = '/usr/share/sounds/sf2/MuseScore_General_Full.sf2'
_fs = None
def P(n):
    if isinstance(n, (int, float, np.integer, np.floating)): return n
    a, s, o = re.match(r'([A-G])([#b]?)(-?\d)', n).groups()
    return {'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}[a] + {'#':1,'b':-1,'':0}[s] + 12*(int(o)+1)
def hz(p): return 440 * 2 ** ((P(p) - 69) / 12)

class Song:
    def __init__(s, key, bpm, beats, seed):
        s.key, s.bpm, s.beats = key, bpm, beats
        s.N = int(round(beats * 60 / bpm * SR)); s.rng = np.random.default_rng(seed)
        s.air = 0; s.stems = [[], [], []]; s.roll = [[], [], []]; s.tracks = []; s._src = {}
    def t(s, b): return b * 60 / s.bpm
    def fold(s, x):
        out = np.zeros((s.N, 2)); 
        for i in range(0, len(x), s.N): c = x[i:i+s.N]; out[:len(c)] += c
        return out
    def add(s, stem, x, lufs, wet=.25, pan=0, swell=None, hp=None, lp=None, notes=None, drum=False, midi=None):
        """x: 任意长度立体声。lufs: 这条音轨自己的响度目标。midi: 合成音色的 (GM 音色号, 音符)，只供 export.py 导出。"""
        x = s.fold(x)
        for f, kind in ((hp, 'high'), (lp, 'low')):
            if f: q = butter(2, f, kind, fs=SR, output='sos'); x = sosfilt(q, np.vstack([x, x]), axis=0)[s.N:]
        if swell is not None: x = x * swell(np.arange(s.N) / SR * s.bpm / 60)[:, None]
        if pan: x = x * [np.cos((pan+1)*np.pi/4)*1.414, np.sin((pan+1)*np.pi/4)*1.414]
        l = pyloudnorm.Meter(SR).integrated_loudness(x); gain = 10 ** ((lufs - l) / 20)
        x = x * gain
        s.stems[stem].append((x, wet))
        s.tracks.append(dict(stem=stem, x=x, wet=wet, gain=gain, pan=pan, swell=swell, midi=midi, **s._src)); s._src = {}
        if notes: s.roll[stem] += [[round(n[0] % s.beats, 3), round(n[1], 3), -1 if drum else int(P(n[2])), round(min(1, n[3]/110), 2)] for n in notes]
    def play(s, stem, prog, notes, lufs, bank=0, early=0, human=.007, drum=False, **k):
        """notes: (拍, 时值, 音高, 力度[, 起始滑音半音数])"""
        global _fs
        if _fs is None:
            _fs = fluidsynth.Synth(gain=.5, samplerate=float(SR)); _fs.sid = _fs.sfload(SF)
            _fs.setting('synth.reverb.active', 0); _fs.setting('synth.chorus.active', 0)
        f = _fs; f.system_reset(); f.program_select(0, f.sid, bank, prog); f.cc(0, 91, 0); f.cc(0, 93, 0)
        ev = []
        for n in notes:
            b, d, p, v = n[:4]; t0 = s.t(b) - early + s.rng.normal(0, human) + .1; t0 = max(t0, 0); p = int(P(p))
            v = int(np.clip(v + s.rng.normal(0, 3), 8, 126))
            if len(n) > 4:
                for i in range(13): ev.append((t0 + i * .014, 0, 'b', int(n[4] * 4096 * (1 - i/12) ** 1.5), 0))
            ev.append((t0, 2, 'on', p, v)); ev.append((t0 + max(.04, s.t(d) - .005), 1, 'off', p, 0))
        ev.sort(key=lambda e: (e[0], e[1])); out = []; pos = 0
        for t, _, k_, a, v in ev:
            n = int(t * SR)
            if n > pos: out.append(f.get_samples(n - pos)); pos = n
            if k_ == 'on': f.noteon(0, a, v)
            elif k_ == 'off': f.noteoff(0, a)
            else: f.pitch_bend(0, a)
        out.append(f.get_samples(int(SR * 7)))
        x = np.concatenate(out).reshape(-1, 2).astype(float) / 32768
        # 前面留了 0.1 秒给提前量，这里转回去
        r = int(.1 * SR); y = s.fold(x); y = np.roll(y, -r, axis=0)
        s._src = dict(prog=prog, bank=bank, notes_=notes); s.add(stem, y, lufs, notes=notes, drum=drum, **k)
    def ir(s, rt, bright=1):
        n = int(SR * rt * 1.3); t = np.arange(n) / SR; g = np.random.default_rng(7).normal(size=(n, 2)); o = 0
        for lo, hi, m in ((60, 400, 1.1), (400, 2500, 1), (2500, 9000, .5 * bright)):
            o = o + sosfilt(butter(2, (lo, hi), 'band', fs=SR, output='sos'), g, axis=0) * np.exp(-6.9 * t / (rt * m))[:, None]
        o *= np.minimum(1, t / .03)[:, None]; o = np.vstack([np.zeros((int(.022*SR), 2)), o])
        return o / np.sqrt((o ** 2).sum(0))
    def finish(s, y):
        """每层总线上的高频提亮和低切。都是线性处理，可以逐轨做，叠加后结果相同"""
        q = butter(2, 28, 'high', fs=SR, output='sos'); h = butter(1, 3500, 'high', fs=SR, output='sos')
        y = y + (10 ** (s.air / 20) - 1) * sosfilt(h, np.vstack([y, y]), axis=0)[s.N:]
        return sosfilt(q, np.vstack([y, y]), axis=0)[s.N:]
    def mix(s, rt=2.6):
        s.returns = []
        F = np.fft.rfft(s.fold(s.ir(rt)), axis=0); out = []
        for st in s.stems:
            d = sum(x for x, _ in st); w = sum(x * k for x, k in st)
            r = np.fft.irfft(np.fft.rfft(w, axis=0) * F, n=s.N, axis=0)
            s.returns.append(r); out.append(s.finish(d + r))
        return out

def swell(period, lo=.4, phase=0): return lambda b: lo + (1 - lo) * (.5 - .5 * np.cos(2 * np.pi * (b / period + phase)))
def ad(n, a, d): t = np.arange(n) / SR; return np.minimum(1, t / a) * np.exp(-t / d)
def synth(f, dur, cut, a=.01, rel=.08, det=(0,), odd=False, seed=0, slope=4):
    """按泛音叠加的锯齿/方波，cut(t) 为随时间变化的截止频率"""
    n = int((dur + rel) * SR); t = np.arange(n) / SR; c = np.broadcast_to(cut(t), n); r = np.random.default_rng(seed)
    out = np.zeros((n, 2)); top = min(9000, c.max() * 3)
    for j, dc in enumerate(det):
        g = f * 2 ** (dc / 1200); pn = 0 if len(det) == 1 else (j / (len(det) - 1) * 2 - 1) * .7; v = np.zeros(n)
        for k in range(1, int(top / g) + 1, 2 if odd else 1): v += np.sin(2*np.pi*k*g*t + r.uniform(0, 6.28)) / k / (1 + (k * g / c) ** slope)
        out += v[:, None] * [np.cos((pn+1)*np.pi/4), np.sin((pn+1)*np.pi/4)]
    e = np.minimum(1, t / a) * np.clip((dur + rel - t) / rel, 0, 1)
    return out * e[:, None]
