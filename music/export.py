"""python3 export.py [曲名…]  → project/<曲名>/：分轨 MIDI、无损分轨 FLAC、REAPER 工程。
分轨与游戏里用的成品出自同一次计算：同层各轨加上该层的混响轨，等于该层成品。"""
import sys, os, json, subprocess, numpy as np, mido
from concurrent.futures import ProcessPoolExecutor
from engine import SR, P
from songs import ALL
from render import master, MIX
LAY = ('open', 'guard', 'strike')
NAMES = dict(
 countersign='piano_melody piano_lefthand strings_pad celesta_answer|celli_ostinato basses_pizz violas_line timpani|violins_fast horns_motif trombones_low taiko bass_drum cymbal reverse_cymbal piano_low',
 resonance='marimba_5 vibraphone_4 celesta_3 strings_pad|basses_pizz clarinet bassoon harp woodblock celli|trombones trumpets timpani snare bass_drum violins_fast cymbal horns_motif',
 silent='sub_drone pad sonar_ping data_blips|pulse_bass clock_tick pulse_arp|kick_heartbeat low_braam saw_arp noise_riser clap taiko trombones horns_motif',
 wangshu='xiao_melody zheng_low choir_ooh celli_drone|sanxian_ostinato yangqin small_drum clapper celli_pulse|taiko_ensemble bass_drum zheng_strum violins_melody horns_melody choir_aah trombones_low cymbal')
SECT = dict(countersign=[(i * 8, c) for i, c in enumerate(('Am7', 'Fmaj7', 'C/E', 'G', 'Dm9', 'F/A', 'Am/E', 'Esus4-E'))], resonance=[(0, 'C'), (30, 'Am7'), (60, 'Fmaj7'), (90, 'G6')],
 silent=[(i * 16, c) for i, c in enumerate(('Am7', 'Fmaj7', 'Dm7', 'Am', 'Bbmaj7', 'Esus4'))], wangshu=[(0, 'A'), (16, 'C'), (32, 'Dsus4'), (48, 'Em7')])
TS = dict(resonance=(15, 8)); TPB = 480
def flac(path, x): subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-sample_fmt', 's32', '-bits_per_raw_sample', '24', '-compression_level', '8', path], input=x.astype('<f4').tobytes(), check=True)
def midi(k, s, names, path):
    mf = mido.MidiFile(type=1, ticks_per_beat=TPB, charset='utf-8'); end = s.beats * TPB
    def put(name, ev):
        t = mido.MidiTrack(); mf.tracks.append(t); t.append(mido.MetaMessage('track_name', name=name)); now = 0
        for a, _, m in sorted(ev, key=lambda e: (e[0], e[1])): t.append(m.copy(time=a - now)); now = a
        t.append(mido.MetaMessage('end_of_track', time=end - now))
    n, d = TS.get(k, (4, 4)); M = mido.MetaMessage
    put(k, [(0, 0, M('set_tempo', tempo=round(60e6 / s.bpm))), (0, 0, M('time_signature', numerator=n, denominator=d)), (0, 1, M('marker', text='LOOP_START')), (end, 1, M('marker', text='LOOP_END'))] + [(b * TPB, 2, M('marker', text=c)) for b, c in SECT[k]])
    top = max(t['gain'] for t in s.tracks if 'prog' in t); ch = iter([c for c in range(16) if c != 9])
    for t, nm in zip(s.tracks, names):
        smp = 'prog' in t; prog, bank, notes = (t['prog'], t['bank'], t['notes_']) if smp else (t['midi'][0], 0, t['midi'][1]); drum = bank == 128 or prog < 0
        c = 9 if drum else next(ch); rel = (t['gain'] / top) ** .5 if smp else .7; C = lambda n, v: mido.Message('control_change', channel=c, control=n, value=int(np.clip(round(v), 0, 127)))
        ev = [(0, 0, C(0, 0 if drum else bank)), (0, 1, mido.Message('program_change', channel=c, program=max(prog, 48 if prog < 0 else 0)))]
        if not drum:
            ev += [(0, 2, C(7, 127 * rel)), (0, 2, C(10, 64 + 63 * t['pan'])), (0, 2, C(91, 100 * min(1, t['wet'])))]
            if t['swell'] is not None: ev += [(i * TPB // 2, 2, C(11, 127 * float(t['swell'](np.array([i / 2.]))[0]) ** .5)) for i in range(s.beats * 2)]
            else: ev.append((0, 2, C(11, 127)))
        # 同一音高先收后起，避免重叠音被提前掐断
        on = {}
        for q in sorted(notes, key=lambda q: q[0]):
            a = round(q[0] * TPB) % end; z = min(end, max(a + 10, round((q[0] + q[1]) * TPB))); p = int(P(q[2])); v = int(np.clip(q[3] * (rel if drum else 1), 1, 127)); w = on.get(p)
            if w and w[1] > a: w[1] = max(w[0] + 1, a)
            if w and w[0] == a: w[2] = max(w[2], v); continue
            on[p] = w = [a, z, v]; t.setdefault('mid', []).append((p, w))
            if len(q) > 4 and q[4]: ev += [(a + i * 8, 3, mido.Message('pitchwheel', channel=c, pitch=int(np.clip(q[4] * 4096 * (1 - i / 12) ** 1.5, -8192, 8191)))) for i in range(13)]
        for p, (a, z, v) in t['mid']: ev += [(a, 5, mido.Message('note_on', channel=c, note=p, velocity=v)), (z, 4, mido.Message('note_off', channel=c, note=p))]
        put(f"{LAY[t['stem']]}/{nm}" + ('' if smp else ' (synth)'), ev)
    mf.save(path)
def rpp(k, s, rows, path):
    sec = s.N / SR; n, d = TS.get(k, (4, 4)); o = ['<REAPER_PROJECT 0.1 "6.0" 0', f'  SAMPLERATE {SR} 1 0', f'  TEMPO {s.bpm} {n} {d}', '  LOOP 1', f'  SELECTION 0 {sec:.10f}', f'  SELECTION2 0 {sec:.10f}']
    o += [f'  MARKER {i + 1} {s.t(b):.10f} "{c}" 0' for i, (b, c) in enumerate(SECT[k])]
    for i, l in enumerate(LAY):
        o += ['  <TRACK', f'    NAME "{l.upper()}"', f'    VOLPAN {MIX[2][i]} 0 -1 -1 1', '    ISBUS 1 1', '    NCHAN 2', '  >']; R = [r for r in rows if r[0] == i]
        for r in R: o += ['  <TRACK', f'    NAME "{r[1]}"', '    VOLPAN 1 0 -1 -1 1', f'    ISBUS {"2 -1" if r is R[-1] else "0 0"}', '    NCHAN 2', '    <ITEM', '      POSITION 0', f'      LENGTH {sec:.10f}', '      LOOP 1', f'      NAME "{r[1]}"', '      <SOURCE FLAC', f'        FILE "{r[2]}"', '      >', '    >', '  >']
    open(path, 'w', newline='\r\n').write('\n'.join(o + ['>']) + '\n')
def one(k):
    s, rt = ALL[k](); out, g = master(s, rt); L = [x.split() for x in NAMES[k].split('|')]; names = sum(L, [])
    assert [len(x) for x in L] == [sum(t['stem'] == i for t in s.tracks) for i in range(3)], (k, [len(x) for x in L], len(s.tracks))
    D = f'project/{k}'; os.makedirs(D + '/stems', exist_ok=True); rows = []; acc = [0, 0, 0]; peak = 0; cnt = [0, 0, 0]
    todo = [(t['stem'], n, t['x']) for t, n in zip(s.tracks, names)] + [(i, 'reverb', r) for i, r in enumerate(s.returns)]
    for i, n, x in sorted(todo, key=lambda q: q[0]):
        y = s.finish(x) * g[i]; acc[i] = acc[i] + y; peak = max(peak, np.abs(y).max()); cnt[i] += 1; f = f'stems/{i + 1}_{LAY[i]}_{cnt[i]:02d}_{n}.flac'; flac(f'{D}/{f}', y); rows.append((i, n, f))
    err = max(20 * np.log10(np.abs(a - o).max() + 1e-12) for a, o in zip(acc, out)); midi(k, s, names, f'{D}/{k}.mid'); rpp(k, s, rows, f'{D}/{k}.rpp')
    return dict(key=k, tracks=len(rows), samples=s.N, stem_peak=round(float(peak), 2), sum_error_db=round(float(err)))
if __name__ == '__main__':
    with ProcessPoolExecutor(4) as p:
        for r in p.map(one, sys.argv[1:] or ALL): print(r)
