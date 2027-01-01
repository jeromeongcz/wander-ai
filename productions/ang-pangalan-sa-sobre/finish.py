from pathlib import Path
import subprocess
root = Path(__file__).resolve().parent
tmp = root / 'final-render.mp4'
style = 'subtitles=captions.srt:force_style=\'FontName=Arial,FontSize=18,PrimaryColour=&H00FFFFFF,OutlineColour=&H800F1826,BorderStyle=3,Outline=1,Shadow=0,MarginV=14\''
subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', 'picture.mp4',
    '-i', 'narration-preview.wav', '-vf', style, '-c:v', 'libx264', '-preset', 'fast',
    '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-t', '120',
    '-movflags', '+faststart', tmp.name], cwd=root, check=True)
tmp.replace(root / 'Ang-Pangalan-sa-Sobre.mp4')
