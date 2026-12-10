export enum MidiType {
    Note = 0x90,
    ControlChange = 0xB0,
    ProgramChange = 0xC0,
    ChannelPressure = 0xD0,
    PitchBend = 0xE0,
    Sysex = 0xF0,
    // Out of MIDI Spec, but I think for our case it's fine
    RPN = 0xF4,
    NRPN = 0xF5,
    Start = 0xFA,
    Continue = 0xFB,
    Stop = 0xFC,
    Reset = 0xFF,
}

export const MidiTypeMap = new Map([
    [MidiType.Note,'midi.type.note'],
    [MidiType.ControlChange,'midi.type.control_change'],
    [MidiType.ProgramChange,'midi.type.program_change'],
    [MidiType.ChannelPressure,'midi.type.channel_pressure'],
    [MidiType.PitchBend,'midi.type.pitch_bend'],
    [MidiType.Sysex,'midi.type.sysex'],
    [MidiType.RPN,'midi.type.rpn'],
    [MidiType.NRPN,'midi.type.nrpn'],
    [MidiType.Start,'midi.type.start'],
    [MidiType.Continue,'midi.type.continue'],
    [MidiType.Stop,'midi.type.stop'],
    [MidiType.Reset,'midi.type.reset'],
]);

export const MidiTypeMapShort = new Map([
    [MidiType.Note,'midi.short.note'],
    [MidiType.ControlChange,'midi.short.cc'],
    [MidiType.ProgramChange,'midi.short.pc'],
    [MidiType.ChannelPressure,'midi.short.cp'],
    [MidiType.PitchBend,'midi.short.pitch'],
    [MidiType.Sysex,'midi.short.sysex'],
    [MidiType.RPN,'midi.short.rpn'],
    [MidiType.NRPN,'midi.short.nrpn'],
    [MidiType.Start,'midi.short.start'],
    [MidiType.Continue,'midi.short.cont'],
    [MidiType.Stop,'midi.short.stop'],
    [MidiType.Reset,'midi.short.reset'],
]);

export enum AnalogSource {
    Momentary = 0,
    Persistent = 1,
    Toggle = 2,
    KeyForce = 3,
}

// A note can go out MPE-style (each press on a member channel of its own, its pressure as that
// channel's pressure) when it is played by the key: momentary or by its force. Its channel then names
// one of the map's MPE zones (lib/editor/MpeZones): 16 the upper zone, anything else the lower one.
export const MPE_SOURCES = [AnalogSource.Momentary, AnalogSource.KeyForce];
// The flags field after a note (bit 0: MPE); left out when no flag is set.
export const NOTE_FLAG_MPE = 1;

// Whether a note's data goes out MPE-style: MPE is set and its source can carry it.
export const noteIsMpe = (note: any) => !!note?.mpe && MPE_SOURCES.includes(Number(note?.source));

// What an MPE note does with the finger on a touch surface, written after its flags: the slide range in
// semitones (sliding one key bends this much, out of the zone's bend range), then across (X) and
// up/down (Y). X is pitch bend, a CC
// (0–127, sliding one key sweeps it around 64) or off; Y a CC (the finger's height on the button, 127 at
// the top) or off. On a keypad X and Y stay in the middle.
export const MPE_X_BEND = 128;
export const MPE_OFF = -1;
export const MPE_DEFAULT_SLIDE_RANGE = 2;
export const MPE_DEFAULT_X_CC = 1;
export const MPE_DEFAULT_Y_CC = 74;

const whole = (value: any, fallback: number) => {
    const n = Math.round(Number(value ?? fallback));
    return Number.isFinite(n) ? n : fallback;
};
export const mpeSlideRange = (note: any) => Math.max(1, Math.min(96, whole(note?.slideRange, MPE_DEFAULT_SLIDE_RANGE)));
export const mpeX = (note: any) => {
    const x = whole(note?.mpeX, MPE_X_BEND);
    return x === MPE_X_BEND || x === MPE_OFF || (x >= 0 && x <= 127) ? x : MPE_X_BEND;
};
export const mpeY = (note: any) => {
    const y = whole(note?.mpeY, MPE_DEFAULT_Y_CC);
    return y === MPE_OFF || (y >= 0 && y <= 127) ? y : MPE_DEFAULT_Y_CC;
};

export const AnalogSourceMap = new Map([
    [AnalogSource.Momentary,'midi.analog.momentary'],
    [AnalogSource.Persistent,'midi.analog.persistent'],
    [AnalogSource.Toggle,'midi.analog.toggle'],
    [AnalogSource.KeyForce,'midi.analog.key_force'],
]);

export type MidiActionData = {
    actionIdentifier: string,
    type: MidiType,
    data: {} | null,
}