"""python3 render.py [曲名…]  → out/<曲名>-<层>.mp3 与 out/<曲名>.json（音符，供试听页画图）"""
import sys, json, subprocess, os, numpy as np, pyloudnorm
from concurrent.futures import ProcessPoolExecutor
from engine import SR
from songs import ALL
MIX = [[1, 0, 0], [.85, 1, 0], [.55, .8, 1]]; PAD = int(.25 * SR)   # 前后各多录 0.25 秒，循环点落在里面，不受 MP3 补白影响
def curve(x, th):
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    e = np.abs(x).max(1); g = np.minimum(1, th / np.maximum(maximum_filter1d(e, 441, mode='wrap'), 1e-9)); return uniform_filter1d(g, 441, mode='wrap')[:, None]
def master(s, rt):
    """返回三层成品，以及每层的增益曲线（限幅乘响度），export.py 用它把同样的处理分到每条轨上"""
    st = s.mix(rt); L = pyloudnorm.Meter(SR).integrated_loudness; c = [curve(x, np.quantile(np.abs(x), .9997)) for x in st]; st = [x * g for x, g in zip(st, c)]
    tgt = (-21, -17.5, -14.5); gs = [10 ** ((tgt[0] - L(st[0])) / 20)]; out = [st[0] * gs[0]]   # 三种局势的整体响度，四套一致
    for i in (1, 2):
        base = sum(o * m for o, m in zip(out, MIX[i])); lo, hi = .02, 20
        for _ in range(16): g = (lo * hi) ** .5; lo, hi = (g, hi) if L(base + st[i] * g) < tgt[i] else (lo, g)
        gs.append(g); out.append(st[i] * g)
    return out, [a * g for a, g in zip(c, gs)]
def one(k):
    s, rt = ALL[k](); out, _ = master(s, rt); L = pyloudnorm.Meter(SR).integrated_loudness
    rep = dict(key=k, sec=s.N / SR)
    for i, n in enumerate(('open', 'guard', 'strike')):
        m = sum(o * w for o, w in zip(out, MIX[i])); rep[n] = dict(lufs=round(L(m), 1), peak=round(20 * np.log10(np.abs(m).max()), 1), stem=round(L(out[i]), 1))
        x = out[i] * .5; x = np.vstack([x[-PAD:], x, x[:PAD]])           # 文件整体低 6 dB，留出叠加余量
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-b:a', '128k', f'out/{k}-{n}.mp3'], input=x.astype('<f4').tobytes(), check=True)
    json.dump(dict(beats=s.beats, bpm=s.bpm, sec=s.N / SR, n=s.N, roll=[sorted(r) for r in s.roll]), open(f'out/{k}.json', 'w'), separators=(',', ':'))
    return rep
if __name__ == '__main__':
    os.makedirs('out', exist_ok=True)
    with ProcessPoolExecutor(4) as p:
        for r in p.map(one, sys.argv[1:] or ALL): print(r)
