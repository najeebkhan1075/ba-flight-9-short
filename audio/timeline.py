# British Airways Flight 9 picture/sound timeline. DUR is the measured voice.wav
# duration; every beat is anchored to words.json / sentences.json.
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 67.780 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 5.371, 2: 12.473, 3: 16.817, 4: 20.457, 5: 25.179, 6: 27.304, 7: 29.429, 8: 31.96, 9: 35.221, 10: 37.617, 11: 40.499, 12: 44.518, 13: 48.564, 14: 51.906, 15: 56.006, 16: 57.888, 17: 59.959, 18: 63.815}

# ---- anchors from the narration (words.json / sentences.json) ----
# Legacy names kept so music.py / sfx.py / mix.py need no structural changes.
HOOK_END = SENT[1]                       # setting: Kuala Lumpur airport
SETTING_END = SENT[2]                    # blue sparks sentence
HOOP = SENT[2]
SLIP = 15.028                            # blue sparks
BURST = 29.429                           # Luckily, glide
BURST_SENT = 31.96                       # Unluckily, mountains/sea
BLAST = SENT[11]                         # sixteen-minute descent
WALL = 56.224                            # landed Jakarta
GALLONS = 20.709                         # dust in cabin
WAVE = 52.483                            # sandblasted windscreen
TEA = 16.817                             # radar clear
WAKE = SENT[17]                          # track volcanoes
SNAP = 26.604                            # engine four flamed out
DIED2 = SENT[18]
LUCKILY = SENT[7]
UNLUCKY = SENT[8]
VAT = SENT[9]                            # ash glaze analogy
HOOPS = SENT[9]
STRAIN = 39.523                          # glaze in oven
BALLOON = 57.888                         # everyone survived swell
POP = 59.442                             # survived pop
AFTER = SENT[11]                         # sixteen minutes / consequence
CENTURY = SENT[18]
THEATRE = SENT[18]                       # small problem callback
STILL = SENT[18]
END = DUR

# music dropout: dead stop as engine four flames out, silent through
# the other three going quiet, returning on Luckily (the glide).
QUAKE = 26.604                           # engine four flamed out
DROPOUT_START = QUAKE
RETURN = SENT[7]                         # Luckily, glide
CRASH = SNAP
BOWL_ANALOGY = SENT[9]
LAKE = SENT[18]

SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, QUAKE),
    ("dropout", QUAKE, RETURN),
    ("return", RETURN, BOWL_ANALOGY),
    ("bowl", BOWL_ANALOGY, AFTER),
    ("consequence", AFTER, LAKE),
    ("callback", LAKE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
