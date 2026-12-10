import type { ControlModule, ModuleCell, ModuleExportContext, Rect } from "./Module";
import { hexToInt, intToHex } from "./Module";
import { generateNoteLayout, noteName, NOTE_NAMES, NO_NOTE, NOTE_ROOT, NOTE_SCALE } from "./NoteLayout";
import type { NoteLayoutMode } from "./NoteLayout";
import NoteModuleBody from "/src/components/modules/NoteModuleBody.svelte";
import { Music } from "carbon-icons-svelte";
import { MPE_DEFAULT_Y_CC, MPE_X_BEND, mpeX, mpeY } from "../../components/actionbodies/Midi/MidiActionData";
import { MPE_LOWER_ZONE, asZone, exportedZone } from "$lib/editor/MpeZones";
import type { MpeZone } from "$lib/editor/MpeZones";

export type NoteModuleData = {
    layout: NoteLayoutMode | "custom",
    root: number,
    scale: string,
    octave: number,
    enforceScale: boolean,
    xOffset: number,
    yOffset: number,

    channel: number,
    velocitySensitive: boolean,
    fixedVelocity: number,
    polyAftertouch: boolean,

    mpe: boolean,
    mpeZone: MpeZone,      // The map's MPE zone the pad plays in (lib/editor/MpeZones): 1 lower, 16 upper
    inTuneWidth: number,   // 0 narrow, 1 normal, 2 wide: the dead zone around a key for X
    mpeX: number,          // Sliding across: 128 bends to the notes slid onto, 0–127 that CC, -1 off
    mpeY: number,          // The finger's height in the key: 0–127 that CC, -1 off

    rootColor: string,
    scaleColor: string,
    offScaleColor: string,
    pressedColor: string,
    pressureColor: boolean, // The pressed color follows the pressure, from the key's own color

    customNotes: number[], // Only for "custom": notes kept from an imported map
    customTypes: number[],
};

const FLAG_VELOCITY = 1 << 0;
const FLAG_POLY_AFTERTOUCH = 1 << 1;
const FLAG_MPE = 1 << 2;
const FLAG_PRESSURE_COLOR = 1 << 3;

// Root and scale colors a new pad picks from, as the Note app's blue and cyan go together: the root
// a deep color, the scale a brighter neighbour. Notes outside the scale are dark, pressed ones white.
const NOTE_PALETTES: [string, string][] = [
    ["#0040ff", "#00ffff"], // Blue, cyan (the Note app's)
    ["#7000ff", "#ff40ff"], // Violet, orchid
    ["#ff0030", "#ff8000"], // Red, orange
    ["#00ff30", "#a0ff00"], // Green, lime
    ["#ff0090", "#ff90c0"], // Magenta, pink
];

// 0 narrow, 1 normal (also when missing), 2 wide.
function inTuneWidth(value: any): number {
    const n = Math.round(Number(value ?? 1));
    return n >= 0 && n <= 2 ? n : 1;
}

export class NoteModule implements ControlModule {
    static readonly identifier = "note";
    static readonly title = "module.note.title";
    static readonly description = "module.note.description";
    static readonly icon = Music;
    static readonly body = NoteModuleBody;
    static readonly accent = "#9c6bff";
    static fits(w: number, h: number) { return true; }

    rect: Rect = { x: 0, y: 0, w: 8, h: 4 };
    data: NoteModuleData;

    constructor() {
        this.data = {
            layout: "octave",
            root: 0,
            scale: "minor",
            octave: 4,
            enforceScale: true,
            xOffset: 1,
            yOffset: 3,

            channel: 1,
            velocitySensitive: true,
            fixedVelocity: 127,
            polyAftertouch: true,

            mpe: false,
            mpeZone: MPE_LOWER_ZONE,
            inTuneWidth: 1,
            mpeX: MPE_X_BEND,
            mpeY: MPE_DEFAULT_Y_CC,

            rootColor: "#0040ff",
            scaleColor: "#00ffff",
            offScaleColor: "#000000",
            pressedColor: "#ffffff",
            pressureColor: false,

            customNotes: [],
            customTypes: [],
        };
    }

    // A new pad: one of the palettes, picked by the hue the editor turns round for new controls.
    vivid(hue: number): void {
        const turn = (((hue % 360) + 360) % 360) / 360;
        const [root, scale] = NOTE_PALETTES[Math.floor(turn * NOTE_PALETTES.length) % NOTE_PALETTES.length];
        this.data.rootColor = root;
        this.data.scaleColor = scale;
        this.data.offScaleColor = "#000000";
        this.data.pressedColor = "#ffffff";
    }

    layout(): { notes: number[], types: number[] } {
        const area = this.rect.w * this.rect.h;
        if (this.data.layout === "custom") {
            const notes = this.data.customNotes.slice(0, area);
            const types = this.data.customTypes.slice(0, area);
            while (notes.length < area) notes.push(NO_NOTE);
            while (types.length < area) types.push(2);
            return { notes, types };
        }
        return generateNoteLayout({
            mode: this.data.layout,
            root: this.data.root,
            scale: this.data.scale,
            octave: this.data.octave,
            enforceScale: this.data.enforceScale,
            xOffset: this.data.xOffset,
            yOffset: this.data.yOffset,
        }, this.rect.w, this.rect.h);
    }


    export(ctx: ModuleExportContext): any[] {
        const { notes, types } = this.layout();
        let flags = 0;
        if (this.data.velocitySensitive) flags |= FLAG_VELOCITY;
        if (this.data.polyAftertouch) flags |= FLAG_POLY_AFTERTOUCH;
        if (this.data.mpe && ctx.touch) flags |= FLAG_MPE; // MPE slides need a touch surface
        if (this.data.pressureColor) flags |= FLAG_PRESSURE_COLOR;
        return [
            flags,
            Math.max(1, Math.min(16, Math.round(this.data.channel))),
            Math.max(1, Math.min(127, Math.round(this.data.fixedVelocity))),
            [hexToInt(this.data.rootColor), hexToInt(this.data.scaleColor), hexToInt(this.data.offScaleColor), hexToInt(this.data.pressedColor)],
            notes,
            types,
            [exportedZone(ctx.zones, this.data.mpeZone), inTuneWidth(this.data.inTuneWidth), mpeX(this.data), mpeY(this.data)],
            {
                layout: this.data.layout,
                root: this.data.root,
                scale: this.data.scale,
                octave: this.data.octave,
                enforceScale: this.data.enforceScale,
                xOffset: this.data.xOffset,
                yOffset: this.data.yOffset,
            },
        ];
    }

    import(config: any[]): boolean {
        if (!Array.isArray(config) || config.length < 6) return false;
        this.size = `${this.rect.w}x${this.rect.h}`;
        const flags = Number(config[0]);
        this.data.velocitySensitive = (flags & FLAG_VELOCITY) !== 0;
        this.data.polyAftertouch = (flags & FLAG_POLY_AFTERTOUCH) !== 0;
        this.data.mpe = (flags & FLAG_MPE) !== 0;
        this.data.pressureColor = (flags & FLAG_PRESSURE_COLOR) !== 0;
        this.data.channel = Number(config[1]);
        this.data.fixedVelocity = Number(config[2]);
        const colors = config[3];
        if (Array.isArray(colors) && colors.length >= 4) {
            this.data.rootColor = intToHex(colors[0]);
            this.data.scaleColor = intToHex(colors[1]);
            this.data.offScaleColor = intToHex(colors[2]);
            this.data.pressedColor = intToHex(colors[3]);
        }
        // [zone, in tune width, x, y], each optional. A control remembered before the zones moved to the
        // map has [master, member mask, bend range, in tune width, x, y]: its master names the zone.
        let mpe = config[6];
        if (Array.isArray(mpe) && (mpe.length > 4 || Number(mpe[1]) > 2)) mpe = [mpe[0], mpe[3], mpe[4], mpe[5]];
        if (Array.isArray(mpe)) {
            this.data.mpeZone = asZone(mpe[0] ?? MPE_LOWER_ZONE);
            this.data.inTuneWidth = inTuneWidth(mpe[1]);
            this.data.mpeX = mpeX({ mpeX: mpe[2] });
            this.data.mpeY = mpeY({ mpeY: mpe[3] });
        }
        const settings = config[7];
        if (settings && typeof settings === "object" && !Array.isArray(settings) && settings.layout) {
            Object.assign(this.data, {
                layout: settings.layout,
                root: Number(settings.root ?? 0),
                scale: settings.scale ?? "minor",
                octave: Number(settings.octave ?? 4),
                enforceScale: Boolean(settings.enforceScale),
                xOffset: Number(settings.xOffset ?? 1),
                yOffset: Number(settings.yOffset ?? 3),
            });
        }
        // Whatever the settings say, keep the exact notes the map had if it was made by hand.
        this.data.customNotes = Array.isArray(config[4]) ? config[4].map(Number) : [];
        this.data.customTypes = Array.isArray(config[5]) ? config[5].map(Number) : [];
        if (this.data.layout !== "custom") {
            this.baseLayout = this.data.layout;
            const generated = this.layout().notes;
            const same = generated.length === this.data.customNotes.length && generated.every((n, i) => n === this.data.customNotes[i]);
            if (!same) this.data.layout = "custom";
        }
        return true;
    }

    private size = "";
    private baseLayout: NoteModuleData["layout"] = "octave"; // The generated layout a custom one came from

    resized(): void {
        // The generated layouts follow the new size by themselves. Notes kept from a map made by hand
        // do not stretch: a resized pad starts over from its settings, as a new one does.
        const size = `${this.rect.w}x${this.rect.h}`;
        if (this.size !== "" && size !== this.size && this.data.layout === "custom") {
            this.data.layout = this.baseLayout;
            this.data.customNotes = [];
            this.data.customTypes = [];
        }
        this.size = size;
    }

    cell(localX: number, localY: number): ModuleCell {
        const { notes, types } = this.layout();
        const index = localY * this.rect.w + localX;
        const note = notes[index];
        if (note === undefined || note === NO_NOTE) return { color: "#000000" };
        const type = types[index];
        const color = type === NOTE_ROOT ? this.data.rootColor : type === NOTE_SCALE ? this.data.scaleColor : this.data.offScaleColor;
        return { color, label: noteName(note) };
    }

    summary(touch: boolean = true): string {
        if (this.data.layout === "custom") return `Custom · Ch ${this.data.channel}`;
        const scale = this.data.scale.replace(/_/g, " ");
        const layouts: { [key: string]: string } = { octave: "Octave", offset: "Offset", chromatic: "Chromatic", piano: "Piano" };
        const mpe = this.data.mpe && touch ? " · MPE" : ` · Ch ${this.data.channel}`;
        if (this.data.layout === "piano") return `Piano${mpe}`;
        return `${NOTE_NAMES[this.data.root]} ${scale} · ${layouts[this.data.layout]}${mpe}`;
    }

    usesTouch(touch: boolean): boolean {
        return touch && this.data.mpe;
    }

    mpeZones(): number[] {
        return this.data.mpe ? [this.data.mpeZone] : [];
    }
}
