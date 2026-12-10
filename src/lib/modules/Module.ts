import { hsvToHex } from "$lib/utils/colors";
import type { SvelteComponent } from "svelte";
import type { MpeZones } from "$lib/editor/MpeZones";

// A control owns a rectangle of keys on one layer and handles them as one: a button, a 5D key, a
// note layout, a fader, a knob, an XY pad. In the map each control is
//   [controlIndex, layer, x, y, width, height, ...config]
// and config is what export() returns.
export const MODULE_MAX_SIZE = 16;

export type Rect = { x: number, y: number, w: number, h: number };

// An area in key units, edges at whole numbers: x0 <= x < x1.

// The kind of action a button's chip shows as an icon.
export type ChipIcon = "note" | "keyboard" | "gamepad" | "layer" | "empty";

// A one key control's picture on its chip, at its defaults (0-1).
export type ModuleGlyph = (
    | { kind: "fader", value: number, bipolar: boolean, horizontal: boolean }
    | { kind: "knob", value: number, bipolar: boolean }
    | { kind: "xy", x: number, y: number } // y up
) & { label?: string }; // What it sends, under the picture

export type ModuleCell = {
    color: string,   // "#rrggbb" as the device would light it with the control's defaults
    label?: string,  // Short text drawn on the key, e.g. a note name
    // A frosted label naming what a button does: i18n keys or plain text. With an icon, the icon
    // names the kind of action and the subtitle its value.
    chip?: { title: string, subtitle?: string, badge?: string, icon?: ChipIcon },
    // A one key control's picture, on a chip like a 5D key's cross.
    glyph?: ModuleGlyph,
    // A 5D key's cross: which of tap, up, down, left, right have actions.
    cross?: boolean[],
    // Lit flat, the way the device lights the key, without the highlight a single LED gets: for
    // controls whose picture spans keys, like an XY pad's point or a fader's fill.
    flat?: boolean,
};

// What export() and import() need from the map around the control.
export type ModuleExportContext = {
    touch: boolean,                          // The device has a touch surface (Mystrix 2)
    actionIndex(identifier: string): number, // Index into the map's action_list
    // The map's MPE zones, when the whole map is written: an MPE note then names the zone it plays in.
    // Without them (a copied control, a remembered one) it keeps the zone it was set to.
    zones?: MpeZones,
};

export type ModuleImportContext = {
    actionIdentifier(index: number): string | undefined,
};

export interface ControlModule {
    rect: Rect;
    data: any;

    export(ctx: ModuleExportContext): any[];
    import(config: any[], ctx: ModuleImportContext): boolean;
    cell(localX: number, localY: number): ModuleCell;
    summary(touch?: boolean): string; // One line about the settings, e.g. "C minor · Octave"
    usesTouch(touch: boolean): boolean; // Follows finger positions on a touch surface (Mystrix 2)
    // The MPE zones its MPE notes ask for (1 lower, 16 upper), before the map's zones have their say.
    mpeZones?(): number[];
    resized(): void;                 // Called after rect changes
    // A new control with nothing to copy: its colors from this hue (degrees), vivid.
    vivid?(hue: number): void;
}

export interface ControlModuleClass {
    new(): ControlModule;
    readonly identifier: string;
    readonly title: string;        // i18n key
    readonly description: string;  // i18n key
    readonly icon: typeof SvelteComponent;
    readonly body: typeof SvelteComponent;
    readonly accent: string;       // Overlay color in the editor
    readonly fixedSize?: { w: number, h: number }; // Always this size, e.g. a knob is one key
    readonly onKey?: boolean;      // Offered on a single selected key
    readonly keyNeedsTouch?: boolean; // On a single key only useful with a touch surface
    readonly mergedTile?: boolean; // Over several keys, drawn as one pad (a big button)
    readonly singleKeyHint?: string; // i18n key: how it works on one key of a touch surface
    fits(w: number, h: number): boolean; // Whether it can take a region of that size
}

// Classes offered for one key, in this order, on a device with or without a touch surface.
export function keyControlClasses(classes: ControlModuleClass[], touch: boolean): ControlModuleClass[] {
    return classes.filter((ModuleClass) => ModuleClass.onKey && (touch || !ModuleClass.keyNeedsTouch));
}

// The rect a module of that class would take when placed on rect.
export function placedRect(ModuleClass: ControlModuleClass, rect: Rect): Rect {
    const size = ModuleClass.fixedSize;
    return size ? { x: rect.x, y: rect.y, w: size.w, h: size.h } : { ...rect };
}

// ---- Shared helpers ----

// A vivid LED color: full saturation and brightness unless asked otherwise.
export function vividColor(hue: number, saturation: number = 1, value: number = 1): string {
    return hsvToHex(hue, saturation, value);
}

export function hexToInt(hex: string): number {
    const value = parseInt((hex ?? "#000000").replace("#", ""), 16);
    return isNaN(value) ? 0 : value & 0xFFFFFF;
}

export function intToHex(value: number): string {
    return "#" + ((value ?? 0) & 0xFFFFFF).toString(16).padStart(6, "0");
}

// Scales a color like the firmware's ModuleUtil::Level.
export function levelColor(hex: string, level: number): string {
    const v = hexToInt(hex);
    const l = Math.max(0, Math.min(1, level));
    const r = Math.floor(((v >> 16) & 0xFF) * l + 0.5);
    const g = Math.floor(((v >> 8) & 0xFF) * l + 0.5);
    const b = Math.floor((v & 0xFF) * l + 0.5);
    return intToHex((r << 16) | (g << 8) | b);
}

// a moved toward b by t (0 to 1), like the firmware's ModuleUtil::Mix.
export function mixColor(a: string, b: string, t: number): string {
    const va = hexToInt(a), vb = hexToInt(b);
    const k = Math.max(0, Math.min(1, t));
    const channel = (shift: number) => {
        const ca = (va >> shift) & 0xFF, cb = (vb >> shift) & 0xFF;
        return Math.floor(ca + (cb - ca) * k + 0.5);
    };
    return intToHex((channel(16) << 16) | (channel(8) << 8) | channel(0));
}

// A continuous MIDI output shared by faders, knobs and XY pads: [type, channel, parameter, minimum, maximum]
export const OutputTypes: { [key: string]: number } = {
    "module.output.cc": 0xB0,
    "module.output.channel_pressure": 0xD0,
    "module.output.pitch_bend": 0xE0,
    "module.output.rpn": 0xF4,
    "module.output.nrpn": 0xF5,
};

export type ModuleOutputData = {
    type: string,      // key of OutputTypes
    channel: number,   // 1-16
    parameter: number, // CC number, or RPN/NRPN number
    minimum: number,
    maximum: number,
};

export function outputHasParameter(output: ModuleOutputData): boolean {
    const type = OutputTypes[output.type];
    return type === 0xB0 || type === 0xF4 || type === 0xF5;
}

export function outputLimit(output: ModuleOutputData): number {
    const type = OutputTypes[output.type];
    return type === 0xB0 || type === 0xD0 ? 127 : 16383;
}

export function outputParameterLimit(output: ModuleOutputData): number {
    return OutputTypes[output.type] === 0xB0 ? 127 : 16383;
}

export function defaultOutput(parameter: number = 1): ModuleOutputData {
    return { type: "module.output.cc", channel: 1, parameter, minimum: 0, maximum: 127 };
}

export function exportOutput(output: ModuleOutputData): any[] {
    const limit = outputLimit(output);
    const clamp = (v: number, max: number) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
    return [
        OutputTypes[output.type] ?? 0xB0,
        Math.max(1, Math.min(16, Math.round(Number(output.channel) || 1))),
        outputHasParameter(output) ? clamp(output.parameter, outputParameterLimit(output)) : 0,
        clamp(output.minimum, limit),
        clamp(output.maximum, limit),
    ];
}

export function importOutput(data: any[]): ModuleOutputData | undefined {
    if (!Array.isArray(data) || data.length < 5) return undefined;
    const type = Object.keys(OutputTypes).find((key) => OutputTypes[key] === Number(data[0]));
    if (type === undefined) return undefined;
    return { type, channel: Number(data[1]), parameter: Number(data[2]), minimum: Number(data[3]), maximum: Number(data[4]) };
}

// "CC 74", "Pitch Bend"... without the channel.
export function outputName(output: ModuleOutputData): string {
    switch (OutputTypes[output.type]) {
        case 0xB0: return `CC ${output.parameter}`;
        case 0xD0: return "Pressure";
        case 0xE0: return "Pitch Bend";
        case 0xF4: return `RPN ${output.parameter}`;
        case 0xF5: return `NRPN ${output.parameter}`;
    }
    return "";
}

// What an output sends, short enough for a key: "CC 1", "AT", "PB", "NRPN 5".
export function outputShort(output: ModuleOutputData): string {
    switch (OutputTypes[output.type]) {
        case 0xD0: return "AT";
        case 0xE0: return "PB";
    }
    return outputName(output);
}

// Two outputs on one key, X then Y: "CC 16/17", or "PB/CC 17" when they differ in kind.
export function outputPairShort(x: ModuleOutputData, y: ModuleOutputData): string {
    const cc = (o: ModuleOutputData) => OutputTypes[o.type] === 0xB0;
    if (cc(x) && cc(y)) return `CC ${x.parameter}/${y.parameter}`;
    return `${outputShort(x)}/${outputShort(y)}`;
}

export function outputSummary(output: ModuleOutputData): string {
    const name = outputName(output);
    return name ? `${name} · Ch ${output.channel}` : `Ch ${output.channel}`;
}

export const VIRTUAL_MAX = 16;
export const clampVirtual = (v: number) => Math.max(1, Math.min(VIRTUAL_MAX, Math.round(Number(v) || 1)));

// How fast a knob turns or a fader follows a sliding finger, in percent. 100 is the firmware's default.
export const SENSITIVITY_MIN = 25;
export const SENSITIVITY_MAX = 400;
export const SENSITIVITY_DEFAULT = 100;
export const clampSensitivity = (v: number) => Math.max(SENSITIVITY_MIN, Math.min(SENSITIVITY_MAX, Math.round(Number(v) || SENSITIVITY_DEFAULT)));
// A map without it, or with something else than an integer there, gets the default, as on the device.
export const importSensitivity = (v: any) => Number.isInteger(v) ? clampSensitivity(v) : SENSITIVITY_DEFAULT;

// Fill of segment `position` (0 at the start) of `length` segments for a value 0..1, as the firmware draws it.
export function segmentFill(value: number, position: number, length: number, bipolar: boolean): number {
    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
    if (bipolar) {
        const center = length * 0.5;
        const at = value * length;
        return clamp01(Math.min(Math.max(center, at), position + 1) - Math.max(Math.min(center, at), position));
    }
    return clamp01(value * length - position);
}
