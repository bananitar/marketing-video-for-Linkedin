# Generate the voiceover, one clip per script line, with character timestamps.
import json, base64, sys, urllib.request
VOICE = 'r1KmysJdVYZjJCm4mL3b'
LINES = [
  ('l01', 'Your. AI ads. Suck.', dict(stability=0.25, similarity_boost=0.85, style=0.75)),
  ('l02', "Everyone's saying it. And they're right.", None),
  ('l03', 'Six fingers. Dead eyes. A voice that has never met a human.', None),
  ('l04', 'And somehow, someone approved it.', None),
  ('l05', "That's not artificial intelligence. That's a shortage of the regular kind.", None),
  ('l06', 'AI made it fast. Nobody made it good.', None),
  ('l07', "The machine has no taste. It was hoping you'd bring some.", None),
  ('l08', 'This video? Made with AI. Every frame.', None),
  ('l09', 'It just had supervision.', None),
  ('l10', 'Respectfully.', dict(stability=0.6, similarity_boost=0.85, style=0.2)),
]
DEFAULT = dict(stability=0.5, similarity_boost=0.85, style=0.3, use_speaker_boost=True)
only = sys.argv[1:]
for key, text, vs in LINES:
    if only and key not in only: continue
    body = json.dumps({'text': text, 'model_id': 'eleven_multilingual_v2', 'voice_settings': {**DEFAULT, **(vs or {})}}).encode()
    req = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{VOICE}/with-timestamps?output_format=mp3_44100_128',
                                 data=body, headers={'Content-Type': 'application/json'})
    d = json.load(urllib.request.urlopen(req))
    open(f'assets/vo/{key}.mp3', 'wb').write(base64.b64decode(d['audio_base64']))
    json.dump(d['alignment'], open(f'assets/vo/{key}.json', 'w'))
    a = d['alignment']
    print(key, f"{a['character_end_times_seconds'][-1]:.2f}s", text)
