// Note layouts, the same as the Note app's (Applications/Note/NotePad.cpp), so a note module
// plays exactly like the Note app with the same settings. Notes come out row by row from the
// top left; 255 is a key with no note.

export const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

// Bit 0 is the root, bit 11 the major seventh above it.
export const SCALES: { [key: string]: number } = {
    "minor": 0b010110101101,
    "major": 0b101010110101,
    "dorian": 0b011010101101,
    "phrygian": 0b010110101011,
    "lydian": 0b101011010101,
    "mixolydian": 0b011010110101,
    "locrian": 0b010101101011,
    "harmonic_minor": 0b100110101101,
    "melodic_minor": 0b101010101101,
    "minor_pentatonic": 0b010010101001,
    "major_pentatonic": 0b001010010101,
    "blues": 0b010011101001,
    "major_blues": 0b001010011101,
    "whole_tone": 0b010101010101,
    "phrygian_dominant": 0b010110110011,
    "hungarian_minor": 0b100111001101,
    "ukrainian_dorian": 0b011011001101,
    "half_whole_diminished": 0b011011011011,
    "whole_half": 0b101101101101,
    "bebop_dorian": 0b011010111101,
    "bebop_major": 0b101110110101,
    "bebop_minor": 0b110110111101,
    "mixolydian_bebop": 0b111110110101,
    "super_locrian": 0b010101011011,
    "hirajoshi": 0b000110001101,
    "in_sen": 0b010010100011,
    "yo": 0b001010100101,
    "iwato": 0b010001100011,
    "kumoi": 0b001010001101,
    "marva": 0b101011010011,
    "todi": 0b100011101011,
    "chromatic": 0b111111111111,
};

export type NoteLayoutMode = "octave" | "offset" | "chromatic" | "piano";

export type NoteLayoutConfig = {
    mode: NoteLayoutMode,
    root: number,          // 0 (C) to 11 (B)
    scale: string,         // key of SCALES
    octave: number,        // the layout starts at note 12 * octave + root
    enforceScale: boolean, // only notes in the scale
    xOffset: number,       // offset layout: steps to the right
    yOffset: number,       // offset layout: steps up
};

export const NOTE_ROOT = 0;
export const NOTE_SCALE = 1;
export const NOTE_OFF_SCALE = 2;
export const NO_NOTE = 255;

export function noteName(note: number): string {
    if (note < 0 || note > 127) return "";
    return `${NOTE_NAMES[note % 12]}${Math.floor(note / 12) - 1}`;
}

export function generateNoteLayout(config: NoteLayoutConfig, width: number, height: number): { notes: number[], types: number[] } {
    const root = ((config.root % 12) + 12) % 12;
    const scale = SCALES[config.scale] ?? SCALES["minor"];
    const aligned = ((scale << root) + ((scale & 0xFFF) >> (12 - root))) & 0xFFF;

    const inScale = (note: number): number => {
        const pitch = (note + 120) % 12;
        if (pitch === root) return NOTE_ROOT;
        return (aligned >> pitch) & 1 ? NOTE_SCALE : NOTE_OFF_SCALE;
    };

    const nextInScale = (note: number): number => {
        for (let i = 0; i < 12; i++) {
            note++;
            if (inScale(note) !== NOTE_OFF_SCALE) return note;
        }
        return NO_NOTE;
    };

    const notes: number[] = new Array(width * height).fill(NO_NOTE);
    const valid = (note: number) => note >= 0 && note <= 127;
    // Rows count from the bottom, like the Note app.
    const set = (x: number, rowFromBottom: number, note: number) => {
        const y = height - rowFromBottom - 1;
        notes[y * width + x] = valid(note) ? note : NO_NOTE;
    };

    const base = 12 * config.octave + root;

    switch (config.mode) {
        case "octave": {
            let rowRoot = base;
            let next = rowRoot;
            let rootCount = 0;
            for (let y = 0; y < height; y++) {
                if (rootCount >= 2) {
                    rowRoot += 12;
                    rootCount = 0;
                    next = rowRoot;
                }
                for (let x = 0; x < width; x++) {
                    if (next > 127) {
                        set(x, y, NO_NOTE);
                    } else if (!config.enforceScale) {
                        set(x, y, next);
                        if (inScale(next) === NOTE_ROOT) rootCount++;
                        next++;
                    } else {
                        for (let guard = 0; guard < 24; guard++) {
                            const type = inScale(next);
                            if (type === NOTE_ROOT) rootCount++;
                            if (type !== NOTE_OFF_SCALE) {
                                set(x, y, next);
                                next++;
                                break;
                            }
                            next++;
                        }
                    }
                }
            }
            break;
        }
        case "offset": {
            if (!config.enforceScale) {
                for (let y = 0; y < height; y++) {
                    for (let x = 0; x < width; x++) {
                        set(x, y, base + config.xOffset * x + config.yOffset * y);
                    }
                }
            } else {
                let rowRoot = base;
                for (let y = 0; y < height; y++) {
                    let note = rowRoot;
                    for (let x = 0; x < width; x++) {
                        set(x, y, note);
                        for (let i = 0; i < config.xOffset && note !== NO_NOTE; i++) note = nextInScale(note);
                    }
                    for (let i = 0; i < config.yOffset && rowRoot !== NO_NOTE; i++) rowRoot = nextInScale(rowRoot);
                }
            }
            break;
        }
        case "chromatic": {
            let note = base;
            for (let i = 0; i < width * height; i++) {
                set(i % width, Math.floor(i / width), note);
                if (note === NO_NOTE) continue;
                note = config.enforceScale ? nextInScale(note) : note + 1;
            }
            break;
        }
        case "piano": {
            const blackKeys = [-1, 1, 3, -1, 6, 8, 10];
            const whiteKeys = [0, 2, 4, 5, 7, 9, 11];
            for (let y = 0; y < height; y++) {
                const octave = config.octave + Math.floor(y / 2);
                for (let x = 0; x < width; x++) {
                    const octaveOfKey = octave + Math.floor(x / 7);
                    if (y % 2 === 0) {
                        set(x, y, octaveOfKey * 12 + whiteKeys[x % 7]);
                    } else {
                        const offset = blackKeys[x % 7];
                        set(x, y, offset < 0 ? NO_NOTE : octaveOfKey * 12 + offset);
                    }
                }
            }
            break;
        }
    }

    const types = notes.map((note) => (note === NO_NOTE ? NOTE_OFF_SCALE : inScale(note)));
    return { notes, types };
}
