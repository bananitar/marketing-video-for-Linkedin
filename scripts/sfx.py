# Generate sound effects with ElevenLabs.
import json, sys, urllib.request
SFX = {
  'riser':      ('Dark tense airy whoosh riser building up, short, cinematic', 0.8),
  'whoosh':     ('Fast short clean swish whoosh transition, subtle', 0.5),
  'cctv':       ('Quiet electrical hum of a security camera room, fluorescent light buzz, steady', 4.0),
  'ball_drop':  ('Hollow plastic ball dropping and bouncing a few times on a hard glossy floor', 1.5),
  'balls_few':  ('Several hollow plastic balls bouncing and rolling on a hard floor', 3.0),
  'printer':    ('Thermal receipt printer printing a short receipt, mechanical whir', 2.0),
  'stamp':      ('Heavy rubber stamp slammed hard onto paper on a desk, loud thud with a little rattle', 0.8),
  'machine':    ('Retro machine humming with soft electronic beeps and blinking relays', 5.0),
  'door':       ('Door violently bursting open and banging against the wall', 1.0),
  'avalanche':  ('Huge avalanche of hundreds of hollow plastic balls pouring out and rolling across a hard floor', 4.0),
  'sputter':    ('Machine sputtering and powering down with a sad descending whine, then a clunk', 2.0),
  'bag':        ('Crinkly clear plastic bag rustling and swinging, close up', 2.0),
  'jelly':      ('Soft squishy rubbery jelly wobble boing', 0.8),
  'pops':       ('Playful glossy toy shapes popping out of a machine one after another, plastic plinks', 3.0),
  'pullback':   ('Slow airy electronic whoosh pulling back to reveal a room of monitors, soft electrical hum', 5.0),
  'tone':       ('Single soft deep low piano note, warm, fading', 2.5),
}
only = sys.argv[1:]
for k, (text, dur) in SFX.items():
    if only and k not in only: continue
    body = json.dumps({'text': text, 'duration_seconds': dur, 'prompt_influence': 0.55}).encode()
    req = urllib.request.Request('https://api.elevenlabs.io/v1/sound-generation', data=body, headers={'Content-Type': 'application/json'})
    open(f'assets/sfx/{k}.mp3', 'wb').write(urllib.request.urlopen(req).read())
    print('ok', k)
