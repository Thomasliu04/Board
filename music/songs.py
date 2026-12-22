"""四套原创配乐。共同动机 C-G-E 取自游戏里的应答口令（523/784/659 Hz）。
每套三层：0 展开（一直在），1 护卫，2 突击。"""
from engine import *

def countersign():
    s = Song('countersign', 66, 64, 1)
    CH = [['A2','E3','C4','G4'],['F2','C3','A3','E4'],['E2','G3','C4','E4'],['G2','D3','B3','D4'],['D2','A2','F3','C4'],['A2','F3','C4','E4'],['E2','A3','C4','E4'],['E2','B3','E4']]
    MEL = [[(0,'C5'),(1.5,'G5'),(2.5,'E5')],[(0,'C5'),(1.5,'G5'),(2.5,'E5'),(6,'D5'),(7,'C5')],[(0,'C5'),(1.5,'G5'),(2.5,'E5'),(6,'G4')],[(0,'D5'),(1.5,'G5'),(2.5,'B4'),(6,'A4'),(7,'B4')],
           [(0,'C5'),(1.5,'G5'),(2.5,'E5'),(6,'D5'),(7,'E5')],[(0,'C5'),(1.5,'A5'),(2.5,'G5'),(4,'E5'),(6,'D5')],[(0,'C5'),(1.5,'G5'),(2.5,'E5')],[(0,'B4'),(1.5,'E5'),(2.5,'B4'),(4,'A4'),(6,'G#4')]]
    pn, lh, pad, ans = [], [], [], []
    for i, (c, m) in enumerate(zip(CH, MEL)):
        b = i * 8; r = P(c[0])
        for j, (t, p) in enumerate(m):
            nx = m[j+1][0] if j + 1 < len(m) else 8
            pn.append((b+t, nx-t+.4, p, 62 - 4*(t >= 4)))
        lh += [(b, 7.8, r, 46), (b+.5, 7.3, r+{2:8, 5:8, 6:5}.get(i, 7), 36), (b+4, 3.8, r+12, 34)]
        pad += [(b, 8.3, p, 58) for p in c]
        if i == 7: pad += [(b, 6, 'A3', 50), (b+6, 2.2, 'G#3', 50)]
    for i, ns in ((1, 'C'), (2, 'CG'), (4, 'CG'), (6, 'CGE')):          # 远处的回应，一次比一次完整
        for t, p in zip((4, 5.5, 6.5), ns): ans.append((i*8+t-.5, 2.5, p + '6', 50))
    s.play(0, 0, pn, -23, bank=8, wet=.45); s.play(0, 0, lh, -28, bank=8, wet=.4)
    s.play(0, 49, pad, -29, early=.12, wet=.4, swell=swell(8, .5)); s.play(0, 8, ans, -32, wet=1.1, pan=.45)
    cel, bas, vla, tim = [], [], [], []
    CEL = [('A2','E3','C4'),('F2','C3','A3'),('E2','C3','G3'),('G2','D3','B3'),('D2','A2','F3'),('F2','C3','A3'),('E2','C3','A3'),('E2','B2','E3')]
    VL = [('E4','G4'),('A4','G4'),('G4','E4'),('D4','G4'),('F4','E4'),('E4','C4'),('C4','E4'),('E4','B3')]
    for i in range(8):
        a, q, h = map(P, CEL[i])
        for bar in (0, 4):
            b = i*8 + bar
            for k, p in enumerate((a, q, h, a, q, h, a, q)): cel.append((b+k*.5, .38, p, 88 if k in (0, 3, 6) else 62))
            for t in (0, 1.5, 3): bas.append((b+t, .5, a if a < 41 else a-12, 84 if t == 0 else 66))
            vla.append((b, 4.1, VL[i][bar//4], 66)); tim += [(b, 1, 45 if a % 12 in (9, 5, 2) else 40, 58), (b+3.5, .5, 45 if a % 12 in (9, 5, 2) else 40, 42)]
    s.play(1, 48, cel, -23, bank=40, pan=.25, wet=.28, early=.03); s.play(1, 45, bas, -26, bank=50, pan=.35, wet=.3)
    s.play(1, 49, vla, -26, bank=30, pan=-.1, early=.1, wet=.4, swell=swell(4, .6)); s.play(1, 47, tim, -29, wet=.4)
    vn, hn, lo, tk, bd, cy, pl, rv = [], [], [], [], [], [], [], []
    AR = [('A4','C5','E5'),('A4','C5','F5'),('G4','C5','E5'),('G4','B4','D5'),('A4','D5','F5'),('A4','C5','F5'),('A4','C5','E5'),('G#4','B4','E5')]
    for i in range(8):
        a, q, h = map(P, AR[i]); r = P(CH[i][0]); r = 29 if i == 5 else r
        if i == 7: arp = lambda k: (P('A4') if k < 24 else a, q, h)
        else: arp = lambda k: (a, q, h)
        for k in range(32): x = arp(k); vn.append((i*8+k*.25, .2, x[(0,1,2,1)[k % 4]] if k % 16 < 12 else x[(2,1)[k % 2]], 96 if k % 16 in (0, 3, 6, 10, 12) else 66))
        big = [(0,2,MEL[i][0][1]),(2,2,MEL[i][1][1]),(4,4.1,MEL[i][2][1])]
        if i == 7: big = [(0,2,'B4'),(2,4,'E5'),(6,2.1,'G#4')]
        hn += [(i*8+t, d, P(p)-12, 96) for t, d, p in big]
        lo += [(i*8, 7.9, r, 92), (i*8, 7.9, r+12 if r < 34 or r == 38 else r-12 if r > 40 else r+{2:8, 6:5}.get(i, 7), 84)]
        for bar in (0, 4):
            b = i*8+bar
            for k, v in ((0,118),(3,84),(6,100),(8,70),(11,86),(14,96),(15,74)): tk.append((b+k*.25, .4, 43 if k in (0, 6) else 50, v))
            bd.append((b, 1, 36, 110)); bd.append((b+1.5, 1, 36, 80))
            for k in range(8): pl.append((b+k*.5, .45, r-12 if r > 36 else r, 92 if k in (0,3,6) else 70))
    for b in (30, 31, 62, 63): tk += [(b+k*.25, .3, 48 - k, 80+8*k) for k in range(4)]
    cy = [(0, 6, 57, 96), (32, 6, 57, 88)]; rv = [(29, 3, 60, 90), (61, 3, 60, 100)]
    s.play(2, 48, vn, -23, bank=20, pan=-.35, early=.03, wet=.28); s.play(2, 60, hn, -21, early=.05, pan=-.15, wet=.45)
    s.play(2, 57, lo, -24, early=.05, pan=.2, wet=.35, swell=swell(8, .55, .45)); s.play(2, 116, tk, -20, wet=.4, drum=True); s.play(2, 48, bd, -24, bank=128, wet=.4, drum=True)
    s.play(2, 48, cy, -33, bank=128, wet=.5, drum=True); s.play(2, 119, rv, -34, wet=.4, drum=True); s.play(2, 0, pl, -28, wet=.25)
    s.air = 4; return s, 2.8

def resonance():
    s = Song('resonance', 112.5, 120, 2); st = .5                      # 60 个八分音符 = 16 秒，三种周期在此重新对齐
    C5 = [('C4','G4','D4','E4','A4'),('A3','E4','C4','G4','D4'),('F3','C4','A3','E4','G4'),('G3','D4','B3','E4','A4')]
    C4 = [('E4','A4','G4','D5'),('C5','E4','G4','A4'),('A4','C5','E4','G4'),('B4','D5','G4','E4')]
    C3 = [('C6','G5','E5')]*3 + [('D6','G5','B5')]
    PD = [('C3','G3','D4','E4'),('A2','E3','C4','G4'),('F2','C3','A3','E4'),('G2','D3','B3','E4')]
    ma, vb, ce, pad = [], [], [], []
    for q in range(4):
        o = q * 60
        for k in range(60):
            ma.append(((o+k)*st, .5, C5[q][k % 5], 84 if k % 5 == 0 else 56)); vb.append(((o+k)*st, 1.1, C4[q][k % 4], 74 if k % 4 == 0 else 46))
            if not (q == 0 and k < 30): ce.append(((o+k)*st, .8, C3[q][k % 3], 70 if k % 3 == 0 else 46))
        pad += [(o*st, 30.4, p, 56) for p in PD[q]]
    s.play(0, 12, ma, -24, pan=-.4, wet=.25, swell=swell(30, .55, .1)); s.play(0, 11, vb, -27, pan=.4, wet=.35, swell=swell(24, .4))
    s.play(0, 8, ce, -31, wet=.5, pan=.1, swell=swell(40, .25, .2)); s.play(0, 49, pad, -29, early=.12, wet=.45, swell=swell(15, .55))
    R = [36, 33, 29, 31]; bs, cl, fg, hp, wb, vc = [], [], [], [], [], []
    CL = [('E4','G4','D4','G4'),('C4','E4','G4','E4'),('A4','G4','E4','C4'),('D4','B4','G4','D4')]
    for q in range(4):
        o = q * 60; r = R[q]; ps = sorted(P(x) for x in C5[q])
        for k in range(60):
            if k % 5 == 0: bs.append(((o+k)*st, .6, r, 92))
            elif k % 5 == 3: bs.append(((o+k)*st, .4, r+7, 66))
            if k % 3 == 0: wb.append(((o+k)*st, .2, 76 if k % 15 else 72, 62 if k % 15 else 84))
            if k % 4 == 0 or k % 5 == 0: vc.append(((o+k)*st, .32, r+12 if k % 5 == 0 else r+19, 88 if k % 20 == 0 else 66))
        for j in range(4):
            cl.append(((o+j*15)*st, 7.6, CL[q][j], 62)); fg.append(((o+j*15)*st, 7.4, r+12+(7 if j % 2 else 0), 56))
            for i in range(10): hp.append(((o+j*15)*st+i*.25, 2, ps[i % 5]+12*(i//5), 50+3*i))
    s.play(1, 45, bs, -24, bank=50, pan=.2, wet=.25); s.play(1, 71, cl, -27, pan=-.2, early=.05, wet=.4, swell=swell(7.5, .5)); s.play(1, 70, fg, -30, pan=.3, early=.05, wet=.35)
    s.play(1, 46, hp, -28, pan=-.5, wet=.4); s.play(1, 115, wb, -35, wet=.4, pan=.5, drum=True); s.play(1, 48, vc, -26, bank=40, pan=.3, early=.03, wet=.25)
    tb, tp, tm, sn, bd, vn, cy, hn = [], [], [], [], [], [], [], []
    BR = [('C3','G3','E4'),('A2','E3','C4'),('F2','C3','A3'),('G2','D3','B3')]
    for q in range(4):
        o = q * 60; r = R[q]
        for k in range(60):
            t = (o+k)*st
            if k % 5 == 0: tb += [(t, .4, p, 100 if k % 15 == 0 else 80) for p in BR[q]]; tm.append((t, .5, r+12 if r+12 < 46 else r, 96 if k % 15 == 0 else 74))
            if k % 4 == 0: tp += [(t, .3, P(C4[q][(k//4) % 4]), 84)]
            if k % 3 == 0: sn.append((t, .2, 38, 74 if k % 12 == 0 else 48))
            if k % 20 == 0 or k % 20 == 15: bd.append((t, 1, 36, 112))
            for h in (0, .25): i = 2*k + (h > 0); vn.append((t+h, .2, P(C5[q][(i*3) % 5])+12, 92 if i % 10 == 0 or i % 8 == 0 else 62))
        cy.append((o*st, 5, 57, 96)); m = [P(x) for x in C3[q]]
        for j in range(2): hn += [((o+j*30)*st, 5, m[0]-12, 92), ((o+j*30+10)*st, 5, m[1]-12, 94), ((o+j*30+20)*st, 5.1, m[2]-12, 96)]
        sn += [((o+56+i*.5)*st, .15, 38, 50+6*i) for i in range(8)]
    s.play(2, 57, tb, -22, pan=.25, early=.03, wet=.3); s.play(2, 56, tp, -26, pan=-.3, early=.02, wet=.3); s.play(2, 47, tm, -23, wet=.35, drum=True); s.play(2, 48, sn, -28, bank=128, wet=.35, pan=.1, drum=True)
    s.play(2, 48, bd, -23, bank=128, wet=.35, drum=True); s.play(2, 48, vn, -25, bank=20, pan=-.4, early=.03, wet=.25); s.play(2, 48, cy, -33, bank=128, wet=.4, drum=True); s.play(2, 60, hn, -22, early=.05, wet=.4)
    s.air = 2; return s, 2.0

def silent():
    s = Song('silent', 100, 96, 3); BL = 16; r = s.rng
    RT = ['A1','F1','D2','A1','Bb1','E1']
    PAD = [('A2','E3','C4','G4'),('F2','C3','A3','E4'),('D3','A3','C4','F4'),('A2','E3','C4','E4'),('Bb2','F3','A3','D4'),('E2','B2','A3','E4')]
    MOT = [('C5','G5','E5'),('C5','G5','E5'),('C5','G5','E5'),('C5','G5','E5'),('D5','A5','F5'),('B4','A5','E5')]
    def buf(): return np.zeros((s.N + SR*12, 2))
    def put(B, b, x, g=1): i = int(s.t(b)*SR); n = min(len(x), len(B)-i); B[i:i+n] += x[:n]*g
    def echo(B, beats, fb, k=5):
        d = int(s.t(beats)*SR); o = B.copy(); w = B
        for i in range(k): w = np.vstack([np.zeros((d, 2)), w[:-d]])[:, ::-1] * fb; o += w
        return o
    N = {k: [] for k in ('sub','pad','ping','dat','bas','tick','arp','kick','brm','saw','ris','clap')}   # 合成声部的音符，供导出 MIDI
    # 展开：低频底噪、长铺底、声呐、远处的数据声
    sub, pad, ping, dat = buf(), buf(), buf(), buf(); nr = [[], [], []]
    for i in range(6):
        b = i*BL; d = s.t(BL); f = hz(RT[i]); n = int((d+.5)*SR); t = np.arange(n)/SR; e = np.minimum(1, t/.5)*np.clip((d+.5-t)/.5, 0, 1)
        x = (np.sin(2*np.pi*f*t)+.35*np.sin(2*np.pi*2*f*t)*(.6+.4*np.sin(2*np.pi*t/2.4))+.12*np.sin(2*np.pi*3*f*t))*e; put(sub, b, np.stack([x, x], 1)); nr[0].append((b, BL, RT[i], 70)); N['sub'].append(nr[0][-1])
        for p in PAD[i]: put(pad, b, synth(hz(p), d, lambda t: 420+520*(.5-.5*np.cos(2*np.pi*t/d)), a=1.6, rel=1.5, det=(-9,-4,3,8), seed=i)); nr[0].append((b, BL, p, 40)); N['pad'].append((b, BL, p, 70))
        for tt, p in zip((2, 3.5, 4.5), MOT[i]):
            n = int(2.4*SR); t = np.arange(n)/SR; f = hz(p); x = np.sin(2*np.pi*f*t+1.1*np.exp(-t/.12)*np.sin(2*np.pi*f*2.76*t))*ad(n, .004, .55); put(ping, b+tt, np.stack([x, x], 1)); nr[0].append((b+tt, 1.5, p, 90)); N['ping'].append(nr[0][-1])
        for k in range(64):
            if r.random() < .3:
                p = P(PAD[i][r.integers(1, 4)])+24+12*r.integers(0, 2); n = int(.09*SR); q = r.uniform(-1, 1); x = np.sin(2*np.pi*hz(p)*np.arange(n)/SR)*ad(n, .003, .02)*r.uniform(.3, 1); N['dat'].append((b+k*.25, .15, p, 40+60*np.abs(x).max())); put(dat, b+k*.25, np.stack([x*(1-q), x*(1+q)], 1))
    s.add(0, sub, midi=(39, N['sub']), lufs=-27, wet=.05, notes=None); s.add(0, pad, midi=(89, N['pad']), lufs=-26, wet=.4, swell=swell(32, .6)); s.add(0, echo(ping, .75, .5), midi=(98, N['ping']), lufs=-27, wet=.6); s.add(0, dat, midi=(80, N['dat']), lufs=-40, wet=.7)
    # 护卫：十六分脉冲，截止频率四小节扫一圈，像雷达；计时声
    bas, tick, arp = buf(), buf(), buf()
    for i in range(6):
        f = hz(RT[i]); f = f if f > 50 else f*2; ar = [P(x)+12 for x in PAD[i][1:]]
        for k in range(64):
            b = i*BL+k*.25; ph = 2*np.pi*(k/64); c = 260+900*(.5-.5*np.cos(ph))**1.5; acc = k % 16 in (0, 3, 6, 10, 13)
            put(bas, b, synth(f*(2 if k % 16 in (6, 13) else 1), .1, lambda t: c*(.35+np.exp(-t/.05)*(1.6 if acc else .8)), a=.004, rel=.05, det=(-5, 5), seed=k), 1 if acc else .62)
            nr[1].append((b, .2, RT[i] if f > 50 and hz(RT[i]) > 50 else P(RT[i])+12, 90 if acc else 55)); N['bas'].append((b, .2, P(nr[1][-1][2])+(12 if k % 16 in (6, 13) else 0), nr[1][-1][3]))
            if k % 3 == 0: p = ar[(k//3) % 3]; put(arp, b, synth(hz(p), .16, lambda t: 500+1500*np.exp(-t/.07), a=.004, rel=.12, odd=True, det=(-3, 3), seed=k), .5+.5*(.5-.5*np.cos(ph))); nr[1].append((b, .4, p, 60)); N['arp'].append(nr[1][-1])
            N['tick'].append((b, .1, 42, (100, 45, 70, 45)[k % 4])); n = int(.05*SR); x = r.normal(size=n)*ad(n, .001, .012 if k % 4 else .025); put(tick, b, np.stack([x*(.7+.3*(k % 2)), x*(1-.3*(k % 2))], 1), (1, .3, .55, .3)[k % 4])
    s.add(1, bas, midi=(38, N['bas']), lufs=-20, wet=.06); s.add(1, tick, midi=(-1, N['tick']), lufs=-35, wet=.15, hp=5000); s.add(1, echo(arp, .75, .4, 4), midi=(80, N['arp']), lufs=-28, wet=.35)
    # 突击：心跳式低鼓、太鼓、低音轰鸣、锯齿波快速音型
    kick, brm, saw, ris, clap = buf(), buf(), buf(), buf(), buf(); tk, tb, hn = [], [], []
    n = int(.45*SR); t = np.arange(n)/SR; K = np.sin(2*np.pi*(46*t+90*.035*(1-np.exp(-t/.035))))*np.exp(-t/.16)+.25*r.normal(size=n)*np.exp(-t/.004); K = np.tanh(K*1.8); K = np.stack([K, K], 1)
    for i in range(6):
        o = i*BL; f = hz(RT[i]); f = f if f > 50 else f*2; up = [P(x)+12 for x in PAD[i]]
        for bar in range(4):
            for q, g in ((0, 1), (.75, .6), (2, .95), (2.75, .55)): put(kick, o+bar*4+q, K, g); nr[2].append((o+bar*4+q, .3, -1, 100*g)); N['kick'].append((o+bar*4+q, .3, 36, 120*g**.5))
            for q, v in ((1, 80), (1.75, 70), (3, 104), (3.5, 76), (3.75, 88)): tk.append((o+bar*4+q, .4, 45 if q == 3 else 52, v))
            N['clap'].append((o+bar*4+3, .3, 39, 90)); m = int(1.*SR); x = r.normal(size=(m, 2))*ad(m, .002, .09)[:, None]; put(clap, o+bar*4+3, x)
        for h, g in ((0, 1), (8, .7)):
            x = sum(synth(f*q, s.t(5), lambda t: 180+1500*np.exp(-((t-.25)/.5)**2)+300*np.exp(-t/1.2), a=.03, rel=1.4, det=(-14,-5,6,13), seed=9) for q in (1, 1.4983, 2)); put(brm, o+h, np.tanh(x*.7), g); N['brm'] += [(o+h, 5, round(69+12*np.log2(f*q/440)), 115*g**.5) for q in (1, 1.4983, 2)]
            tb += [(o+h, 5, P(RT[i])+12, 112), (o+h, 5, P(RT[i])+19 if i < 5 else P(RT[i])+24, 104)]
        hn += [(o+8, 2, P(MOT[i][0])-12, 100), (o+10, 2, P(MOT[i][1])-12, 102), (o+12, 4, P(MOT[i][2])-12, 104)]
        for k in range(64): p = up[(0, 1, 2, 3, 2, 1, 3, 2)[k % 8]]; put(saw, o+k*.25, synth(hz(p), .1, lambda t: (900+1700*k/64)*(.4+np.exp(-t/.06)), a=.004, rel=.06, det=(-8, 0, 8), seed=k), 1 if k % 4 == 0 else .7); nr[2].append((o+k*.25, .2, p, 70)); N['saw'].append((o+k*.25, .2, p, 100 if k % 4 == 0 else 84))
        N['ris'].append((o+12, 4, 60, 100)); m = int(s.t(4)*SR); u = np.linspace(0, 1, m); x = r.normal(size=(m, 2)); lo = sosfilt(butter(2, (400, 1500), 'band', fs=SR, output='sos'), x, axis=0); hi = sosfilt(butter(2, (1800, 6000), 'band', fs=SR, output='sos'), x, axis=0); put(ris, o+12, (lo*(1-u)[:, None]+hi*u[:, None])*(u**2.5*np.clip((1-u)/.02, 0, 1))[:, None])
    s.add(2, kick, midi=(-1, N['kick']), lufs=-19, wet=.08); s.add(2, brm, midi=(62, N['brm']), lufs=-22, wet=.35); s.add(2, saw, midi=(81, N['saw']), lufs=-27, wet=.25, hp=250); s.add(2, ris, midi=(119, N['ris']), lufs=-33, wet=.3); s.add(2, clap, midi=(-1, N['clap']), lufs=-31, wet=.6, hp=300, lp=4500)
    s.play(2, 116, tk, -22, wet=.35, drum=True); s.play(2, 57, tb, -25, wet=.4, early=.04); s.play(2, 60, hn, -23, wet=.5, early=.05)
    for k in range(3): s.roll[k] += [[round(b % 96, 3), d, int(P(p)), round(min(1, v/110), 2)] for b, d, p, v in nr[k]]
    return s, 3.2

def wangshu():
    s = Song('wangshu', 72, 64, 4)
    PD = [('A2','E3','A3','E4'),('C3','G3','C4','E4'),('D3','A3','D4','G4'),('E3','B3','D4','G4')]
    MEL = [(2,3,'E5'),(5,1,'G5'),(6,1.5,'E5'),(7.5,.5,'D5'),(8,1,'C5'),(9,1,'D5'),(10,5,'A4'),(16,1.5,'C5'),(17.5,1,'G5'),(18.5,4.4,'E5'),(23,1,'D5'),(24,1,'E5'),(25,1,'G5'),(26,5.5,'A5'),
           (33,2,'A5'),(35,1,'G5'),(36,1,'E5'),(37,4,'D5'),(41,.5,'C5'),(41.5,.5,'D5'),(42,1,'E5'),(43,1,'G5'),(44,3.8,'D5'),(49,2,'E5'),(51,1,'D5'),(52,3,'B4'),(55,1,'A4'),(56,2,'G4'),(58,5,'A4')]
    slide = {2:-2, 10:-2, 18.5:-1, 26:-2, 37:1, 44:-2, 52:1, 58:-2}
    xiao = [(b, d*1.03, p, 70, slide[b]) if b in slide else (b, d*1.03, p, 64) for b, d, p in MEL]
    qin = []
    for i, ns in enumerate([[(0,'A2'),(1,'E3'),(1.5,'A3',-2),(7,'G3'),(8,'A2'),(12,'C4',-2),(13.5,'A3'),(14,'E3')],[(0,'C3'),(.75,'G3'),(6,'C4'),(7,'G4'),(7.5,'E4',-2),(12,'A2'),(13,'E3'),(14,'G3',2)],
                            [(0,'D3'),(.5,'A3'),(1,'D4',-2),(6,'A3'),(8,'D3'),(11,'G3'),(12.5,'A3',-2),(15,'D3')],[(0,'E3'),(.75,'B3'),(5,'D4',-2),(6,'B3'),(8,'E3'),(10,'A2'),(10.5,'E3'),(11,'A3',-2),(14,'D4'),(14.75,'G4'),(15.25,'E4')]]):
        qin += [(i*16+n[0], 3.5, n[1], 78, n[2] if len(n) > 2 else 0) for n in ns]
    pad = [(i*16, 16.3, p, 58) for i, c in enumerate(PD) for p in c]
    s.play(0, 77, xiao, -23, wet=.7, early=.05, pan=-.1, lp=6000); s.play(0, 107, qin, -25, wet=.5, pan=.3)
    s.play(0, 53, pad, -29, wet=.6, early=.1, swell=swell(16, .5)); s.play(0, 49, [(i*16, 16.3, p, 50) for i, c in enumerate(PD) for p in (P(c[0])-12, c[1])], -29, bank=40, wet=.4, early=.12)
    pp, yq, dr, cel, bn = [], [], [], [], []
    OS = [('A2','E3','G3','A3'),('C3','G3','A3','C4'),('D3','A3','C4','D4'),('E3','B3','D4','E4')]
    for i in range(4):
        a = [P(x) for x in OS[i]]
        for bar in range(4):
            b = i*16+bar*4
            for t, k in zip((0,.5,.75,1.5,2,2.5,3,3.25,3.5), (0,1,2,3,0,2,1,2,3)): pp.append((b+t, .5, a[k], 92 if t in (0, 1.5, 3) else 66))
            for k in range(16): yq.append((b+k*.25, .5, a[(0,2,1,3)[k % 4]]+12, 72 if k % 4 == 0 else 46))
            for t, v in ((0, 84), (1.5, 62), (3, 72), (3.5, 50)): dr.append((b+t, .4, 43 if t == 0 else 48, v))
            for t in (2, 2.75): bn.append((b+t, .2, 70, 60))
            cel += [(b, 1.4, a[0], 84), (b+1.5, 1.4, a[0], 74), (b+3, .9, a[1], 76)]
    s.play(1, 106, pp, -25, wet=.3, pan=-.3, lp=7000); s.play(1, 15, yq, -30, wet=.4, pan=.45, swell=swell(16, .45)); s.play(1, 116, dr, -25, wet=.4, drum=True); s.play(1, 115, bn, -36, wet=.5, pan=.4, drum=True); s.play(1, 48, cel, -23, bank=40, early=.04, wet=.3, pan=.15)
    tk, bd, vh, hn, ch, tb, cy, kt = [], [], [], [], [], [], [], []
    for i in range(4):
        r = P(PD[i][0]); a = [P(x) for x in OS[i]]
        for bar in range(4):
            b = i*16+bar*4
            if bar < 3:
                for k, v in ((0,120),(2,78),(3,92),(6,110),(8,80),(10,96),(11,70),(12,112),(14,90),(15,78)): tk.append((b+k*.25, .4, 41 if k in (0, 6, 12) else 48, v))
            else: tk += [(b, .5, 41, 120), (b+1, .5, 41, 112)] + [(b+2+k/6, .2, 46, 58+5*k) for k in range(12)]
            bd += [(b, 1, 36, 112), (b+1.5, 1, 36, 88), (b+3, 1, 36, 100)]
            for t in (0, 1.5, 3): kt += [(b+t+j*.022, .5, p, 96-6*j) for j, p in enumerate((a[0], a[1], a[3], a[1]+12))]
        ch += [(i*16, 8.2, p, 92) for p in PD[i]] + [(i*16+8, 8.2, P(p)+(12 if P(p) < 55 else 0), 98) for p in PD[i]]
        tb += [(i*16+t, 3.8, p, 96) for t in (0, 4, 8, 12) for p in (r-12, r-5 if i else r-5)]
        cy.append((i*16, 6, 57, 100 if i % 2 == 0 else 80))
    vh = [(b, d*1.02, p, 98) for b, d, p in MEL]; hn = [(b, d*1.02, P(p)-12, 98) for b, d, p in MEL]
    s.play(2, 116, tk, -19, wet=.4, drum=True); s.play(2, 48, bd, -23, bank=128, wet=.4, drum=True); s.play(2, 107, kt, -27, wet=.35, pan=.35); s.play(2, 48, vh, -24, bank=20, early=.06, wet=.4, pan=-.35)
    s.play(2, 60, hn, -22, early=.06, wet=.45, pan=-.1); s.play(2, 52, ch, -25, early=.08, wet=.5); s.play(2, 57, tb, -25, early=.04, wet=.35, pan=.25); s.play(2, 48, cy, -32, bank=128, wet=.5, drum=True)
    s.air = 4; return s, 3.0
ALL = dict(countersign=countersign, resonance=resonance, silent=silent, wangshu=wangshu)
