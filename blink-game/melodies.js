// Procedural Public-Domain & Lo-Fi Melody Library + Anti-Repetition Engine
// Zero external MP3s, zero copyrighted tracks, infinite varied combinations.

export function createPRNG(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function midiToFreq(midi, centsOffset = 0) {
  return 440 * Math.pow(2, (midi + centsOffset / 100 - 69) / 12);
}

// Each song uses step sequences [midiOffsetOrAbsolute, beats, laneHint (-1=auto), ornamentChance]
// plus warm felt-piano chord voicings cycling cleanly underneath.
export const SONG_LIBRARY = [
  {
    id: 'calm-vibes',
    title: 'Calm Vibes',
    subtitle: 'Relax • Focus • Flow',
    bpm: 78,
    baseKey: 65, // F4
    chords: [
      [53, 57, 60, 64], // Fmaj7
      [50, 57, 60, 64], // Dm9
      [46, 53, 57, 62], // Bbmaj7
      [48, 55, 58, 62], // C9sus4
    ],
    // Intervals relative to F4/Pentatonic lyrical phrasing
    motifs: [
      [
        [4, 1.0], [7, 1.0], [9, 1.5], [7, 0.5],
        [4, 1.0], [2, 1.0], [0, 2.0],
        [2, 1.0], [4, 1.0], [7, 1.5], [4, 0.5],
        [2, 1.0], [0, 1.0], [-3, 2.0],
      ],
      [
        [9, 1.0], [12, 1.0], [9, 1.0], [7, 1.0],
        [4, 1.5], [2, 0.5], [4, 2.0],
        [7, 1.0], [9, 1.0], [7, 1.0], [4, 1.0],
        [2, 1.5], [0, 0.5], [0, 2.0],
      ],
    ],
  },
  {
    id: 'ode-to-joy',
    title: 'Ode to Joy',
    subtitle: 'Classic • Warm • Steady',
    bpm: 84,
    baseKey: 60, // C4
    chords: [
      [48, 55, 60], // C
      [43, 55, 59], // G
      [45, 52, 57], // Am
      [41, 53, 57], // F
    ],
    motifs: [
      [
        [4, 1.0], [4, 1.0], [5, 1.0], [7, 1.0],
        [7, 1.0], [5, 1.0], [4, 1.0], [2, 1.0],
        [0, 1.0], [0, 1.0], [2, 1.0], [4, 1.0],
        [4, 1.5], [2, 0.5], [2, 2.0],
      ],
      [
        [4, 1.0], [4, 1.0], [5, 1.0], [7, 1.0],
        [7, 1.0], [5, 1.0], [4, 1.0], [2, 1.0],
        [0, 1.0], [0, 1.0], [2, 1.0], [4, 1.0],
        [2, 1.5], [0, 0.5], [0, 2.0],
      ],
    ],
  },
  {
    id: 'fur-elise-soft',
    title: 'Für Elise',
    subtitle: 'Gentle • Flowing • Calm',
    bpm: 76,
    baseKey: 64, // E4
    chords: [
      [45, 52, 57], // Am
      [40, 47, 56], // E
      [45, 52, 60], // Am
      [48, 55, 60], // C
    ],
    motifs: [
      [
        [12, 0.75], [11, 0.75], [12, 0.75], [11, 0.75],
        [12, 0.75], [7, 0.75], [10, 0.75], [8, 0.75],
        [5, 1.5], [0, 0.75], [4, 0.75], [5, 0.75],
        [7, 1.5], [0, 0.75], [8, 0.75], [7, 1.25],
      ],
      [
        [5, 1.0], [7, 0.75], [8, 1.0], [12, 1.25],
        [7, 1.0], [10, 0.75], [8, 1.0], [7, 1.25],
        [5, 1.0], [8, 0.75], [7, 1.0], [5, 1.0],
        [4, 2.0],
      ],
    ],
  },
  {
    id: 'morning-star',
    title: 'Morning Star',
    subtitle: 'Pure • Simple • Light',
    bpm: 80,
    baseKey: 62, // D4
    chords: [
      [50, 57, 62], // D
      [43, 55, 59], // G
      [45, 57, 61], // A
      [50, 57, 62], // D
    ],
    motifs: [
      [
        [0, 1.0], [0, 1.0], [7, 1.0], [7, 1.0],
        [9, 1.0], [9, 1.0], [7, 2.0],
        [5, 1.0], [5, 1.0], [4, 1.0], [4, 1.0],
        [2, 1.0], [2, 1.0], [0, 2.0],
      ],
      [
        [7, 1.0], [7, 1.0], [5, 1.0], [5, 1.0],
        [4, 1.0], [4, 1.0], [2, 2.0],
        [7, 1.0], [7, 1.0], [5, 1.0], [5, 1.0],
        [4, 1.0], [4, 1.0], [2, 2.0],
      ],
    ],
  },
  {
    id: 'evening-lullaby',
    title: 'Evening Lullaby',
    subtitle: 'Soothing • Dreamy • Soft',
    bpm: 70,
    baseKey: 65, // F4
    chords: [
      [53, 57, 60], // F
      [48, 55, 60], // C7sus4
      [46, 53, 58], // Bb
      [53, 57, 60], // F
    ],
    motifs: [
      [
        [0, 0.75], [0, 0.75], [4, 1.5], [0, 0.75], [0, 0.75], [4, 1.5],
        [0, 0.75], [4, 0.75], [9, 1.5], [7, 1.0], [5, 1.0], [5, 1.0], [4, 1.5],
      ],
      [
        [-2, 0.75], [0, 0.75], [2, 1.5], [-2, 0.75], [-2, 0.75], [0, 1.5],
        [2, 1.0], [5, 1.0], [4, 1.0], [0, 2.0],
      ],
    ],
  },
  {
    id: 'canon-breeze',
    title: 'Canon Breeze',
    subtitle: 'Balanced • Timeless • Warm',
    bpm: 76,
    baseKey: 62, // D4
    chords: [
      [50, 57, 62], // D
      [45, 52, 57], // A
      [47, 54, 59], // Bm
      [42, 49, 54], // F#m
      [43, 50, 55], // G
      [50, 57, 62], // D
      [43, 50, 55], // G
      [45, 52, 57], // A
    ],
    motifs: [
      [
        [16, 1.5], [14, 1.5], [12, 1.5], [11, 1.5],
        [9, 1.5], [7, 1.5], [9, 1.5], [11, 1.5],
      ],
      [
        [12, 1.0], [9, 1.0], [11, 1.0], [12, 1.0],
        [14, 1.0], [11, 1.0], [12, 1.0], [14, 1.0],
        [16, 1.0], [14, 1.0], [12, 1.0], [9, 1.0],
        [7, 1.5], [9, 0.5], [11, 2.0],
      ],
    ],
  },
  {
    id: 'clair-de-reve',
    title: 'Clair de Rêve',
    subtitle: 'Floating • Serene • Dusk',
    bpm: 72,
    baseKey: 61, // Db4
    chords: [
      [49, 56, 61, 65], // Dbmaj7
      [46, 53, 60, 63], // Bbm9
      [42, 49, 56, 61], // Gbmaj9
      [44, 51, 56, 61], // Ab6
    ],
    motifs: [
      [
        [12, 1.5], [9, 1.0], [7, 1.5],
        [9, 1.0], [7, 1.0], [4, 2.0],
        [7, 1.0], [4, 1.0], [2, 1.5], [0, 1.5],
      ],
      [
        [4, 1.0], [7, 1.0], [12, 1.5], [9, 0.5],
        [7, 1.5], [4, 1.5], [2, 2.0],
      ],
    ],
  },
  {
    id: 'cedar-rain',
    title: 'Cedar Rain',
    subtitle: 'Mindful • Deep • Quiet',
    bpm: 82,
    baseKey: 67, // G4
    chords: [
      [43, 50, 55, 59], // Gmaj7
      [40, 47, 52, 57], // Em11
      [48, 55, 59, 62], // Cmaj9
      [50, 57, 62, 66], // D6
    ],
    motifs: [
      [
        [0, 1.0], [4, 1.0], [7, 1.0], [9, 1.0],
        [7, 1.5], [4, 0.5], [2, 2.0],
        [4, 1.0], [7, 1.0], [12, 1.5], [9, 0.5],
        [7, 1.5], [4, 1.5],
      ],
      [
        [12, 1.0], [9, 1.0], [7, 1.0], [4, 1.0],
        [7, 1.0], [9, 1.0], [4, 2.0],
        [2, 1.0], [4, 1.0], [7, 1.0], [4, 1.0],
        [0, 2.0],
      ],
    ],
  },
  {
    id: 'autumn-tea',
    title: 'Autumn Tea',
    subtitle: 'Cozy • Velvet • Smooth',
    bpm: 74,
    baseKey: 65, // F4
    chords: [
      [48, 55, 58, 63], // Cm9
      [41, 48, 53, 57], // F9
      [46, 53, 57, 62], // Bbmaj7
      [43, 50, 55, 58], // Gm7
    ],
    motifs: [
      [
        [7, 1.25], [5, 0.75], [3, 1.0], [2, 1.0],
        [5, 1.5], [3, 0.5], [0, 2.0],
        [-2, 1.0], [0, 1.0], [3, 1.5], [2, 0.5],
        [0, 2.0],
      ],
      [
        [10, 1.0], [7, 1.0], [5, 1.0], [3, 1.0],
        [2, 1.5], [3, 0.5], [5, 2.0],
        [3, 1.0], [2, 1.0], [0, 2.0],
      ],
    ],
  },
  {
    id: 'meadow-walk',
    title: 'Meadow Walk',
    subtitle: 'Fresh • Open • Clear',
    bpm: 84,
    baseKey: 60, // C4
    chords: [
      [48, 55, 60, 64], // Cmaj7
      [41, 48, 53, 57], // Fmaj7
      [45, 52, 57, 60], // Am7
      [43, 50, 55, 59], // G6
    ],
    motifs: [
      [
        [0, 1.0], [2, 1.0], [4, 1.0], [7, 1.0],
        [9, 1.5], [7, 0.5], [4, 2.0],
        [5, 1.0], [4, 1.0], [2, 1.0], [0, 1.0],
        [2, 2.0],
      ],
      [
        [7, 1.0], [9, 1.0], [12, 1.5], [9, 0.5],
        [7, 1.0], [4, 1.0], [5, 1.5], [4, 0.5],
        [2, 1.5], [0, 1.5],
      ],
    ],
  },
  {
    id: 'amber-dusk',
    title: 'Amber Dusk',
    subtitle: 'Warm • Still • Glow',
    bpm: 75,
    baseKey: 64, // E4
    chords: [
      [40, 47, 52, 55], // Em
      [48, 55, 60, 64], // Cmaj7
      [43, 50, 55, 59], // Gmaj7
      [42, 50, 54, 57], // D/F#
    ],
    motifs: [
      [
        [7, 1.0], [11, 1.0], [12, 1.5], [11, 0.5],
        [7, 1.5], [3, 0.5], [5, 2.0],
        [3, 1.0], [7, 1.0], [10, 1.5], [7, 0.5],
        [3, 1.5], [2, 1.5],
      ],
      [
        [0, 1.0], [3, 1.0], [7, 1.5], [5, 0.5],
        [3, 1.5], [0, 0.5], [-2, 2.0],
        [0, 1.0], [2, 1.0], [3, 2.0],
      ],
    ],
  },
  {
    id: 'sunday-porch',
    title: 'Sunday Porch',
    subtitle: 'Easy • Bright • Peaceful',
    bpm: 82,
    baseKey: 69, // A4
    chords: [
      [45, 52, 57, 61], // Amaj7
      [50, 57, 62, 66], // Dmaj7
      [42, 49, 54, 57], // F#m7
      [40, 47, 52, 56], // E6
    ],
    motifs: [
      [
        [0, 1.0], [2, 1.0], [4, 1.5], [2, 0.5],
        [0, 1.0], [-3, 1.0], [-5, 2.0],
        [-3, 1.0], [0, 1.0], [4, 1.5], [2, 0.5],
        [0, 2.0],
      ],
      [
        [4, 1.0], [7, 1.0], [9, 1.5], [7, 0.5],
        [4, 1.0], [2, 1.0], [4, 2.0],
        [2, 1.0], [0, 1.0], [-3, 2.0],
      ],
    ],
  },
];

export const ROUND_MODES = [
  {
    key: 'blink',
    labelTop: 'BLINK',
    labelBottom: 'MODE',
    durationMin: 46,
    durationMax: 56,
    bpmMultiplierMin: 0.93,
    bpmMultiplierMax: 1.04,
    travelSec: 2.75,
    hint: '',
  },
  {
    key: 'tap',
    labelTop: 'TAP',
    labelBottom: 'MODE',
    durationMin: 45,
    durationMax: 52,
    bpmMultiplierMin: 1.10,
    bpmMultiplierMax: 1.22,
    travelSec: 2.25,
    hint: 'Eyes tired? Tap Left / Right side!',
  },
  {
    key: 'rest',
    labelTop: 'REST &',
    labelBottom: 'LISTEN',
    durationMin: 22,
    durationMax: 28,
    bpmMultiplierMin: 0.78,
    bpmMultiplierMax: 0.88,
    travelSec: 3.0,
    hint: 'Rest your eyes',
  },
];

export class AntiRepetitionDirector {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.prng = createPRNG(this.seed);
    this.recentSongIds = [];
    this.rounds = [];
    this.scheduledUntilSec = 0;
    this.globalNoteId = 1;
    this.globalBlinkTotal = 18;
    this.currentCombo = 12;
  }

  pickNextSong(roundIndex) {
    // Start Round 0 with Calm Vibes (with unique transposition/phrasing variation)
    // so live/preview openings match the signature aesthetic immediately, then rotate uniquely.
    if (roundIndex === 0) {
      const song = SONG_LIBRARY[0];
      this.recentSongIds.push(song.id);
      return song;
    }
    const candidates = SONG_LIBRARY.filter(
      (s) => !this.recentSongIds.slice(-4).includes(s.id)
    );
    const pool = candidates.length > 0 ? candidates : SONG_LIBRARY;
    const chosen = pool[Math.floor(this.prng() * pool.length)];
    this.recentSongIds.push(chosen.id);
    if (this.recentSongIds.length > 8) this.recentSongIds.shift();
    return chosen;
  }

  ensureScheduledThrough(targetSec) {
    while (this.scheduledUntilSec < targetSec) {
      this.generateNextRound();
    }
  }

  generateNextRound() {
    const roundIndex = this.rounds.length;
    const modeDef = ROUND_MODES[roundIndex % ROUND_MODES.length];
    const song = this.pickNextSong(roundIndex);

    const startSec = this.scheduledUntilSec;
    const durationSec = Math.round(
      modeDef.durationMin +
        this.prng() * (modeDef.durationMax - modeDef.durationMin)
    );
    const endSec = startSec + durationSec;

    const bpmMult =
      modeDef.bpmMultiplierMin +
      this.prng() * (modeDef.bpmMultiplierMax - modeDef.bpmMultiplierMin);
    const effectiveBpm = Math.round(song.bpm * bpmMult);
    const beatSec = 60 / effectiveBpm;

    // Subtle key shift (-2 to +3 semitones) so every round sounds fresh & unique
    const transpose =
      roundIndex === 0
        ? Math.round((this.prng() - 0.5) * 2) // 0 or +-1 on opening round
        : Math.floor(this.prng() * 6) - 2;
    const detuneCents = (this.prng() - 0.5) * 3.5;

    // Swap tile visual accent scheme subtly per round while preserving matte charcoal & terracotta
    const colorPatternMode = Math.floor(this.prng() * 3); // 0: melodic alternating, 1: lane-biased mix, 2: inverted mix
    const swapSubCols = this.prng() > 0.5;

    const tiles = [];
    const audioEvents = [];

    // Soft opening warmth pad if very start of stream
    if (roundIndex === 0) {
      const openingChord = song.chords[0].map((m) =>
        midiToFreq(m + transpose, detuneCents)
      );
      audioEvents.push({
        type: 'chord',
        time: 0.12,
        freqs: openingChord,
        duration: 1.8,
        velocity: 0.28,
        pan: 0,
      });
    }

    if (modeDef.key === 'rest') {
      // Gentle resting chord progression — zero falling eye tiles, lush calming arpeggio
      let beatCursor = 0.6;
      let chordIdx = 0;
      while (true) {
        const hitTime = startSec + beatCursor * beatSec;
        if (hitTime > endSec - 1.2) break;
        const chord = song.chords[chordIdx % song.chords.length];
        chord.forEach((m, i) => {
          const t = hitTime + i * 0.22;
          if (t < endSec - 0.6) {
            audioEvents.push({
              type: 'note',
              time: t,
              freq: midiToFreq(m + transpose, detuneCents),
              duration: 1.9,
              velocity: 0.34 + this.prng() * 0.08,
              pan: (i % 2 === 0 ? -0.18 : 0.18),
            });
          }
        });
        beatCursor += 4.0;
        chordIdx++;
      }
    } else {
      // BLINK MODE or TAP MODE: Generate synchronized falling tiles & piano notes
      const prevWasRest =
        roundIndex > 0 && this.rounds[roundIndex - 1]?.mode === 'rest';
      let t = startSec + (roundIndex === 0 ? 0.85 : prevWasRest ? 2.1 : 1.05);
      let phraseIdx = Math.floor(this.prng() * song.motifs.length);
      let noteStep = 0;
      let chordIdx = 0;
      let beatsSinceChord = 0;

      let lastLane = this.prng() > 0.5 ? 0 : 1;
      const lastSubColByLane = [swapSubCols ? 1 : 0, swapSubCols ? 0 : 1];
      const lastHitTimeByLane = [-10, -10];

      while (t < endSec - 0.45) {
        const motif = song.motifs[phraseIdx % song.motifs.length];
        const [interval, rawBeats] = motif[noteStep % motif.length];
        const stepBeats = Math.max(0.5, rawBeats);
        const stepDurationSec = stepBeats * beatSec;

        // Subtle melodic ornamentation every ~6 notes after Round 0 so patterns stay unpredictable
        let chosenInterval = interval;
        if (roundIndex > 0 && noteStep % 7 === 3 && this.prng() < 0.35) {
          chosenInterval += this.prng() > 0.5 ? 2 : -2;
        }

        // Choose lane: natural alternation with occasional rhythmic double-step on same eye
        let lane = noteStep % 2 === 0 ? 0 : 1;
        if (this.prng() < 0.32 && t - lastHitTimeByLane[lastLane] > 0.65) {
          lane = lastLane;
        }
        if (t - lastHitTimeByLane[lane] < 0.62) {
          lane = 1 - lane;
        }

        // Choose sub-column (0 outer or 1 inner) — alternate within lane to keep generous breathing room
        const subCol = 1 - lastSubColByLane[lane];
        lastSubColByLane[lane] = subCol;
        lastLane = lane;
        lastHitTimeByLane[lane] = t;

        // Assign matte charcoal vs warm terracotta matching screenshot duality
        let colorVariant = 'charcoal';
        if (colorPatternMode === 0) {
          colorVariant =
            (lane === 1 && subCol === 1) || (lane === 0 && noteStep % 3 === 2)
              ? 'terracotta'
              : 'charcoal';
        } else if (colorPatternMode === 1) {
          colorVariant = subCol === 1 ? 'terracotta' : 'charcoal';
        } else {
          colorVariant = lane === 1 ? 'terracotta' : 'charcoal';
          if (noteStep % 4 === 1) {
            colorVariant = colorVariant === 'terracotta' ? 'charcoal' : 'terracotta';
          }
        }

        const melodyMidi = song.baseKey + chosenInterval + transpose;
        const melodyFreq = midiToFreq(melodyMidi, detuneCents);
        const noteDur = Math.max(0.65, stepDurationSec * 1.15);
        const velocity = 0.56 + (noteStep % 4 === 0 ? 0.14 : 0.0) + this.prng() * 0.08;

        // Add subtle octave warm top note or soft warm chord every 2–4 beats
        if (beatsSinceChord <= 0) {
          const chord = song.chords[chordIdx % song.chords.length];
          audioEvents.push({
            type: 'chord',
            time: t,
            freqs: chord.slice(0, 3).map((m) => midiToFreq(m + transpose, detuneCents)),
            duration: beatSec * 3.4,
            velocity: 0.25 + this.prng() * 0.05,
            pan: lane === 0 ? -0.14 : 0.14,
          });
          beatsSinceChord = 3.5;
          chordIdx++;
        }
        beatsSinceChord -= stepBeats;

        const tileHeight = Math.round(
          Math.max(242, Math.min(295, 250 + (stepBeats - 0.75) * 38))
        );

        const id = this.globalNoteId++;
        tiles.push({
          id,
          lane,
          subCol,
          colorVariant,
          hitTime: t,
          travelSec: modeDef.travelSec,
          height: tileHeight,
          freq: melodyFreq,
          duration: noteDur,
          velocity,
        });

        audioEvents.push({
          type: 'note',
          time: t,
          freq: melodyFreq,
          duration: noteDur,
          velocity,
          pan: lane === 0 ? -0.22 : 0.22,
        });

        this.globalBlinkTotal++;
        this.currentCombo = (this.currentCombo % 64) + 1;

        t += Math.max(0.46, stepDurationSec);
        noteStep++;
        if (noteStep % motif.length === 0) {
          phraseIdx = (phraseIdx + 1 + Math.floor(this.prng() * song.motifs.length)) % song.motifs.length;
        }
      }
    }

    const round = {
      index: roundIndex,
      themeIndex: roundIndex % 3,
      mode: modeDef.key,
      labelTop: modeDef.labelTop,
      labelBottom: modeDef.labelBottom,
      hint: modeDef.hint,
      title: song.title,
      subtitle: modeDef.key === 'rest' ? 'Deep Breath • Cozy Chords' : song.subtitle,
      startSec,
      endSec,
      durationSec,
      travelSec: modeDef.travelSec,
      effectiveBpm,
      tiles,
      audioEvents,
      statsSnapshot: {
        totalBlinks: this.globalBlinkTotal,
        combo: 14 + ((roundIndex * 7) % 28),
      },
    };

    this.rounds.push(round);
    this.scheduledUntilSec = endSec;
    return round;
  }

  getRoundAt(timeSec) {
    this.ensureScheduledThrough(timeSec + 45);
    for (const r of this.rounds) {
      if (timeSec >= r.startSec && timeSec < r.endSec) return r;
    }
    return this.rounds[this.rounds.length - 1];
  }
}
