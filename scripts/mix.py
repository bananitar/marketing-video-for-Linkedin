# Build the 40s soundtrack: voiceover (placed on the on-screen text), the line 1
# impacts, and sound effects. Writes audio/soundtrack.wav.
import json, subprocess

def words(key):
    a = json.load(open(f'assets/vo/{key}.json'))
    out, cur, s0, pe = [], '', None, 0
    for c, s, e in zip(a['characters'], a['character_start_times_seconds'], a['character_end_times_seconds']):
        if c == ' ':
            if cur: out.append((cur, s0, pe)); cur = ''
            continue
        if not cur: s0 = s
        cur += c; pe = e
    if cur: out.append((cur, s0, pe))
    return out

clips = []  # (file, from, to, at, gain_db, tempo)
def vo(key, anchors, gain=0, tempo=None):
    """anchors: list of (word index, time). Each segment runs from its anchor word
    to just before the next anchor word and is placed so the word starts at time."""
    w = words(key)
    for n, (wi, at) in enumerate(anchors):
        start = max(0, w[wi][1] - 0.03)
        end = (w[anchors[n + 1][0]][1] - 0.02) if n + 1 < len(anchors) else w[-1][2] + 0.25
        tp = tempo[n] if isinstance(tempo, list) else tempo
        clips.append((f'assets/vo/{key}.mp3', start, end, at - 0.03, gain, tp))

def sfx(name, at, gain, dur=None):
    clips.append((f'assets/sfx/{name}.mp3', 0, dur, at, gain, None))

# ---- voiceover (off for now: pass --vo to include it)
import sys
WITH_VO = '--vo' in sys.argv
_n0 = len(clips)
vo('l01', [(0, 0.9), (1, 1.25), (3, 1.95)], gain=2, tempo=[None, 1.12, None])
vo('l02', [(0, 3.12), (4, 4.45)])
vo('l03', [(0, 6.05), (2, 7.65), (4, 9.25)])
vo('l04', [(3, 12.75)])  # placeholder, replaced below so "approved" lands on the stamp
clips.pop()
w4 = words('l04'); clips.append(('assets/vo/l04.mp3', 0, w4[-1][2] + 0.25, 12.75 - w4[3][1], 0, None))
vo('l05', [(0, 15.1), (4, 17.3)])
vo('l06', [(0, 20.1), (4, 21.2)])
vo('l07', [(0, 24.1), (5, 26.6)])
vo('l08', [(0, 29.2), (2, 30.5), (5, 31.7)])
vo('l09', [(0, 34.25)])
vo('l10', [(0, 37.2)])
if not WITH_VO: del clips[_n0:]

# ---- line 1: riser into the three impacts, click on the full stop
sfx('riser', 0.4, -10, dur=0.5)
sfx('impact-1', 0.9, -8); sfx('impact-2', 1.25, -5); sfx('impact-3', 1.95, -2); sfx('click', 2.15, 3)
# ---- cuts get a subtle whoosh
for t in [3.0, 4.4, 6.0, 7.6, 9.2, 11.0, 12.2, 13.6, 15.0, 16.6, 18.3, 20.0, 21.5, 22.8, 24.0, 25.6, 27.4, 29.0, 34.0, 35.6]:
    sfx('whoosh', t - 0.12, -17)
# ---- scenes
sfx('cctv', 3.0, -22, dur=3.0); sfx('ball_drop', 3.35, -13); sfx('ball_drop', 4.6, -15)
for t in [6.05, 7.65, 9.25]: sfx('jelly', t, -15)
sfx('printer', 11.1, -13); sfx('stamp', 12.75, -1)
sfx('machine', 15.0, -18)
sfx('door', 20.35, -3); sfx('avalanche', 20.45, -8, dur=3.5); sfx('cctv', 21.5, -22, dur=1.3)
sfx('sputter', 24.0, -11); sfx('bag', 25.2, -13); sfx('jelly', 27.6, -11)
sfx('pops', 29.1, -15); sfx('pullback', 29.6, -13)
sfx('cctv', 34.0, -22, dur=3.0)
sfx('tone', 37.2, -12)

inputs, chains = ['-f', 'lavfi', '-t', '40', '-i', 'anullsrc=r=48000:cl=stereo'], []
for i, (f, a, b, at, g, tp) in enumerate(clips, 1):
    inputs += ['-i', f]
    trim = f'atrim={a}:{b},' if b else f'atrim=start={a},'
    tempo = f'atempo={tp},' if tp else ''
    ms = max(0, int(at * 1000))
    chains.append(f'[{i}]aformat=sample_rates=48000:channel_layouts=stereo,{trim}asetpts=PTS-STARTPTS,{tempo}volume={g}dB,adelay={ms}|{ms}[c{i}]')
mixin = '[0]' + ''.join(f'[c{i}]' for i in range(1, len(clips) + 1))
# Silence for the hold after line 1 (2.6–3.0s) and hard cut at 39.4s with the picture.
graph = ';'.join(chains) + f';{mixin}amix=inputs={len(clips) + 1}:normalize=0:duration=first,' \
    "volume='if(between(t,2.62,2.98),0,1)':eval=frame,alimiter=limit=0.95,atrim=0:39.4,apad=whole_dur=40[out]"
subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *inputs, '-filter_complex', graph, '-map', '[out]', '-ar', '48000', 'audio/soundtrack.wav'], check=True)
print('clips', len(clips))
