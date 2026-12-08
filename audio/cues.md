# British Airways Flight 9 - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed by `mix.py`.
Voice = `voice/voice.wav`, gain only (no EQ, no compression, no pitch).

## Files
| file | content |
|---|---|
| `mix.wav` | final mix, 48 kHz, stereo, 24-bit, 3,253,428 samples = 67.780 s |
| `stem_voice.wav` / `stem_music.wav` / `stem_sfx.wav` | stems at mix gain (they sum to the mix before the master limiter) |

## Master loudness (own BS.1770-4 meter)
- Integrated **-14.0 LUFS**, true peak **-1.2 dBTP**, LRA 2.9 LU, max momentary -8.1 LUFS, max short-term -10.6 LUFS
- Stems: voice -13.7 LUFS, music -24.4 LUFS, sfx -33.7 LUFS (voice gain +6.16 dB, same gain on every stem)
- Master limiter (4x oversampled look-ahead, ceiling -1.2 dBTP): max gain reduction 5.66 dB, active (>0.1 dB) on 19.35 % of samples, >0.5 dB on 9.35 %

ffmpeg ebur128 cross-check:
```
Summary:
  Integrated loudness:
    I:         -14.0 LUFS
    Threshold: -24.1 LUFS
  Loudness range:
    LRA:         2.9 LU
    Threshold: -34.2 LUFS
    LRA low:   -15.5 LUFS
    LRA high:  -12.6 LUFS
  True peak:
    Peak:       -1.2 dBFS
```

## Voice on top: per-section loudness (LUFS, integrated per stem, at mix gain)
bed = music + sfx. margin = voice - bed (integrated over the section). speech median / p10 = median and 10th percentile of the 400 ms momentary margin (voice - bed) over windows centred on spoken words.

| section (shots) | time s | voice | music | sfx | bed | margin LU | speech median LU | speech p10 LU |
|---|---|---|---|---|---|---|---|---|
| hook | 0.00-5.37 | -10.5 | -20.0 | -37.2 | -20.1 | 9.6 | 9.2 | 5.2 |
| setting | 5.37-12.47 | -13.2 | -23.7 | -30.7 | -23.0 | 9.7 | 9.9 | 4.4 |
| action | 12.47-26.60 | -13.9 | -23.9 | -34.9 | -23.6 | 9.7 | 8.8 | 3.8 |
| engines-out (dropout) | 26.60-29.43 | -13.5 | -43.1 | -31.3 | -31.3 | 17.8 | 16.4 | 9.3 |
| return | 29.43-35.22 | -14.7 | -26.7 | -39.3 | -26.5 | 11.8 | 11.5 | 7.6 |
| bowl | 35.22-40.50 | -14.9 | -26.4 | -37.0 | -26.0 | 11.1 | 11.6 | 5.1 |
| consequence | 40.50-63.81 | -14.8 | -25.4 | -33.4 | -24.9 | 10.1 | 10.6 | 4.9 |
| callback | 63.81-67.78 | -14.7 | -26.2 | -37.2 | -25.9 | 11.2 | 10.7 | 6.7 |

## Music map (original march, Bb major, 120 bpm: quarter note = footfall)
Music target per section, LU under the voice (after a -3 dB speech duck keyed from words.json): hook -9.5, setting -10.5, action -10.0, return -12.0, bowl -11.5, consequence -10.5, callback -11.0. Applied section gains (dB): hook -8.9, setting -9.0, action -9.9, return -9.3, bowl -12.2, consequence -8.9, callback -12.0, dropout -9.9.

Rides (music only, dB): 4.70-5.20 s -3.0, 52.00-52.45 s -4.0, 66.90-67.40 s -3.0 - so quiet sentence-final words stay on top and the band blooms in the gaps after them.

| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; snare fill 3.0-3.95 under 'restarted them in midair.' |
| 4.75 | 142 | setting: theme A1-A2 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) |
| 8.70 | 261 | full band: theme A3-A4 (cymbal) under the Kuala Lumpur departure |
| 12.75 | 382 | action march: blue sparks, radar clear, dust in cabin, volcano below (theme repeats) |
| 25.70 | 771 | action: snare roll crescendo into the dead stop as engine four flames out |
| 26.60 | 798 | DEAD STOP on engine four flaming out - music silent through the other three going quiet |
| 29.60 | 888 | warm return: pad Bb - Eb/Bb - Bb - F7, soft low brass, vibes for the glide, glaze and restart attempts |
| 35.35 | 1060 | analogy: music-box theme A1 over the ash-glaze-in-oven analogy |
| 40.65 | 1220 | sixteen minutes: march returns, 6 whistlers, restart attempts |
| 52.48 | 1574 | DEAD STOP on the sandblasted windscreen - held breath on approach |
| 56.10 | 1683 | landed in Jakarta, everyone survived: warm pad returns, track volcanoes |
| 63.95 | 1918 | callback: golden takeoff, relaxed swung version, vibes, walking pizzicato bass, brushes |
| 67.15 | 2015 | final Bb chord on a small problem, rings out to the end |

## SFX events
Level convention: every EVENT has a naive level (LU vs the voice stem, as the event's max momentary loudness); applied = naive - 6 dB (standard mix rule) + distance/intensity offsets. BEDS are integrated loudness, not reduced. 'mix LUFS' = the event's max momentary loudness in the final mix (voice stem = -13.7 LUFS integrated).

| # | time s | frame | cue | what | naive LU | applied LU | mix LUFS | pan |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 0.0 | amb_farm (bed, integrated) | high air: breeze, distant birds (hook-setting-action) | -29 | -29.0 | -42.7 | +0.00 |
| 2 | 3.900 | 117.0 | bell_knock | ash grit clank on the silent jet (hook) | -8 | -14.0 | -27.7 | +0.00 |
| 3 | 5.371 | 161.1 | family_murmur | airport murmur, passengers boarding in Kuala Lumpur | -10 | -16.0 | -29.8 | +0.00 |
| 4 | 15.028 | 450.8 | warning_clank | blue sparks: St Elmo crackle clink + rattle | -7 | -13.0 | -26.7 | +0.00 |
| 5 | 16.817 | 504.5 | cat_bell | radar clear: soft sweep bell (gentle, far) | -16 | -22.0 | -35.7 | +0.20 |
| 6 | 20.709 | 621.3 | doors_smash | dust and sulphur smell creeping into the cabin | -5 | -11.0 | -24.7 | +0.00 |
| 7 | 26.604 | 798.1 | amb_blast (bed, integrated) | ash-cloud rumble bed (all four engines silent, gentle) | -18 | -18.0 | -31.7 | +0.00 |
| 8 | 26.604 | 798.1 | impact_boom | engine four flamed out: soft thud, then quiet | -12 | -18.0 | -31.7 | +0.00 |
| 9 | 29.429 | 882.9 | amb_farm2 (bed, integrated) | warm air returns (glide-glaze-restart-landing-callback) | -30 | -30.0 | -43.7 | +0.00 |
| 10 | 29.429 | 882.9 | release_clank | luckily: glide whoosh + brass clink | -10 | -16.0 | -29.7 | +0.00 |
| 11 | 35.221 | 1056.6 | squeeze_creak | ash rock-and-glass creak over the oven | -9 | -15.0 | -28.7 | +0.00 |
| 12 | 39.523 | 1185.7 | hands_strain | glaze melts in the oven: soft whoosh + creak | -10 | -16.0 | -29.7 | +0.00 |
| 13 | 40.499 | 1215.0 | exploded_hit | sixteen-minute descent: air whoosh + restart clink | -6 | -12.0 | -25.7 | +0.00 |
| 14 | 40.499 | 1215.0 | survived_clank | others followed: quiet brass clanks | -11 | -17.0 | -30.7 | +0.00 |
| 15 | 52.483 | 1574.5 | fall_whistle | sandblasted windscreen: grit whoosh | -6 | -12.0 | -25.7 | +0.00 |
| 16 | 56.224 | 1686.7 | house_wreck | landed in Jakarta: touchdown whoosh + soft thud | -5 | -11.0 | -24.7 | +0.00 |
| 17 | 57.888 | 1736.6 | empty_swell | relief swell as everyone survived | -10 | -16.0 | -29.7 | +0.00 |
| 18 | 59.442 | 1783.3 | empty_pop | survived: pop + relief | -5 | -11.0 | -24.7 | +0.00 |
| 19 | 59.959 | 1798.8 | chickens_gone | map-room murmur, tracking volcanoes | -13 | -19.0 | -33.0 | +0.00 |
| 20 | 63.815 | 1914.4 | crater_steps | golden steps as the jet takes off again | -16 | -22.0 | -35.7 | +0.00 |
| 21 | 64.615 | 1938.4 | theatre_step | quiet golden step 2/3, small problem | -16 | -22.0 | -35.7 | +0.20 |
| 22 | 65.415 | 1962.4 | theatre_step | quiet golden step 3/3, small problem | -16 | -22.0 | -35.7 | +0.00 |
| 23 | 66.880 | 2006.4 | final_chime | soft triangle chime on the final chord | -12 | -18.0 | -31.7 | +0.30 |
