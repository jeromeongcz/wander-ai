from pathlib import Path
import json, subprocess, wave, re, textwrap
ROOT = Path(__file__).resolve().parent
WORK = ROOT / 'audio-local'
WORK.mkdir(exist_ok=True)
lines = json.loads((ROOT / 'narration.json').read_text(encoding='utf-8'))
def run(args):
    return subprocess.run(args, cwd=ROOT, check=True, capture_output=True, text=True)
def duration(p):
    return float(run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', str(p)]).stdout.strip())
for i, line in enumerate(lines):
    text = line.replace('‘', '"').replace('’', '"')
    name = f'line-{i:02d}'
    (WORK / (name + '.txt')).write_text(text, encoding='utf-8')
    raw = WORK / (name + '-raw.wav')
    run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'lavfi', '-i', f'flite=textfile=audio-local/{name}.txt:voice=slt', '-ar', '48000', '-ac', '1', str(raw)])
    length = duration(raw)
    tempo = max(1.0, length / 9.55)
    filters = f'atempo={tempo:.5f},apad,atrim=duration=9.6,adelay=200:all=1,apad,atrim=duration=10'
    run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(raw), '-af', filters, '-ar', '48000', '-ac', '1', str(WORK / (name + '.wav'))])
    print(f'{name}: {length:.2f}s, tempo {tempo:.2f}', flush=True)
with wave.open(str(ROOT / 'narration-preview.wav'), 'wb') as out:
    out.setnchannels(1); out.setsampwidth(2); out.setframerate(48000)
    for i in range(len(lines)):
        with wave.open(str(WORK / f'line-{i:02d}.wav'), 'rb') as src:
            data = src.readframes(min(src.getnframes(), 480000))
            out.writeframes(data + bytes(max(0, 960000 - len(data))))
project = json.loads((ROOT / 'project.json').read_text(encoding='utf-8'))
def stamp(seconds):
    return f'{seconds // 3600:02d}:{seconds // 60 % 60:02d}:{seconds % 60:02d},000'
subs = []
for i, scene in enumerate(project['scenes']):
    caption = '\n'.join(textwrap.wrap(scene['caption'], width=43, break_long_words=False))
    subs.append(f'{i+1}\n{stamp(i*5)} --> {stamp((i+1)*5)}\n{caption}\n')
(ROOT / 'captions.srt').write_text('\n'.join(subs), encoding='utf-8')
print('Narration preview and captions ready.')
