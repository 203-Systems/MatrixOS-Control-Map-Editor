import type { ControlModule, KeyArea, ModuleCell, ModuleExportContext, ModuleOutputData, Rect } from "./Module";
import { SENSITIVITY_DEFAULT, clampSensitivity, importSensitivity, clampVirtual, defaultOutput, exportOutput, hexToInt, importOutput, intToHex, levelColor, mixColor, outputName, travelSpan, vividColor } from "./Module";
import XYPadModuleBody from "/src/components/modules/XYPadModuleBody.svelte";
import { CenterSquare } from "carbon-icons-svelte";

export type XYPadModuleData = {
    springBack: boolean,
    outputX: ModuleOutputData,
    outputY: ModuleOutputData,
    pressure: boolean,           // Send the pressure on outputPressure too
    outputPressure: ModuleOutputData,
    color: string,
    defaultX: number,            // 0-100 %
    defaultY: number,            // 0-100 %, up is more
    virtual: boolean,            // Relative touch instead of absolute on its own keys
    virtualWidth: number,        // Travel of a one key pad; over more keys the travel is the pad itself
    virtualHeight: number,
    sensitivity: number,         // 25-400 %, relative only: a full sweep takes the travel / sensitivity in keys
    oneKey: boolean,             // Editor only: on one key it is always relative and slides past it
    size: { w: number, h: number }, // Editor only: the pad's keys, for the inspector
};

const FLAG_SPRING_BACK = 1 << 0;

const percentTo14 = (v: number) => Math.round(Math.max(0, Math.min(100, Number(v) || 0)) / 100 * 16383);
const percentFrom14 = (v: any) => Math.round(Number(v) / 16383 * 100);

// One point over a rectangle of keys: X across, Y upwards, and the pressure if wanted.
// Config: [flags, outputX, outputY, color, defaultX, defaultY, outputPressure or [], virtualWidth, virtualHeight,
//          sensitivity]
export class XYPadModule implements ControlModule {
    static readonly identifier = "xypad";
    static readonly title = "module.xypad.title";
    static readonly description = "module.xypad.description";
    static readonly icon = CenterSquare;
    static readonly body = XYPadModuleBody;
    static readonly accent = "#ff8000";
    static readonly onKey = true;
    static readonly keyNeedsTouch = true; // A one key pad slides past its key
    static readonly singleKeyHint = "module.xypad.single_view_hint";
    static fits(w: number, h: number) { return true; }

    rect: Rect = { x: 0, y: 0, w: 4, h: 4 };
    data: XYPadModuleData;

    constructor() {
        this.data = {
            springBack: false,
            outputX: defaultOutput(16),
            outputY: defaultOutput(17),
            pressure: false,
            outputPressure: defaultOutput(18),
            color: "#ff8000",
            defaultX: 50,
            defaultY: 50,
            virtual: false,
            virtualWidth: 3,
            virtualHeight: 3,
            sensitivity: SENSITIVITY_DEFAULT,
            oneKey: false,
            size: { w: 4, h: 4 },
        };
    }

    private single = false; // Last known to be a single key

    vivid(hue: number): void {
        this.data.color = vividColor(hue);
    }

    export(ctx: ModuleExportContext): any[] {
        // Relative over more keys moves within the pad itself; on one key over the set area.
        const single = this.rect.w === 1 && this.rect.h === 1;
        return [
            this.data.springBack ? FLAG_SPRING_BACK : 0,
            exportOutput(this.data.outputX),
            exportOutput(this.data.outputY),
            hexToInt(this.data.color),
            percentTo14(this.data.defaultX),
            percentTo14(this.data.defaultY),
            this.data.pressure ? exportOutput(this.data.outputPressure) : [],
            ctx.touch && this.data.virtual ? clampVirtual(single ? this.data.virtualWidth : this.rect.w) : 0,
            ctx.touch && this.data.virtual ? clampVirtual(single ? this.data.virtualHeight : this.rect.h) : 0,
            clampSensitivity(this.data.sensitivity), // Written always; the firmware uses it on relative axes
        ];
    }

    import(config: any[]): boolean {
        if (!Array.isArray(config) || config.length < 6) return false;
        const outputX = importOutput(config[1]);
        const outputY = importOutput(config[2]);
        if (outputX === undefined || outputY === undefined) return false;
        this.data.springBack = (Number(config[0]) & FLAG_SPRING_BACK) !== 0;
        this.data.outputX = outputX;
        this.data.outputY = outputY;
        this.data.color = intToHex(Number(config[3]));
        this.data.defaultX = percentFrom14(config[4]);
        this.data.defaultY = percentFrom14(config[5]);
        const outputPressure = Array.isArray(config[6]) && config[6].length > 0 ? importOutput(config[6]) : undefined;
        this.data.pressure = outputPressure !== undefined;
        if (outputPressure) this.data.outputPressure = outputPressure;
        const virtualWidth = Number(config[7]);
        const virtualHeight = Number(config[8]);
        this.data.virtual = virtualWidth > 0 || virtualHeight > 0;
        if (this.data.virtual) {
            this.data.virtualWidth = clampVirtual(virtualWidth || this.rect.w);
            this.data.virtualHeight = clampVirtual(virtualHeight || this.rect.h);
        }
        // A map from before the sensitivity had the editor's settings here, if anything.
        this.data.sensitivity = importSensitivity(config[9]);
        this.single = this.rect.w === 1 && this.rect.h === 1;
        // On one key it is relative whatever the map says; its area stays as saved, or the default.
        this.data.oneKey = this.single;
        this.data.size = { w: this.rect.w, h: this.rect.h };
        if (this.single) this.data.virtual = true;
        return true;
    }

    resized(): void {
        // Two presets, by size: on one key it is relative and slides past the key, 3 keys each way for
        // the whole range; over more keys it is absolute on its own keys. Only crossing between them
        // resets the mode, so a choice made on a big pad stays when it just grows or shrinks.
        const single = this.rect.w === 1 && this.rect.h === 1;
        if (single && !this.single) {
            this.data.virtual = true;
            this.data.virtualWidth = 3;
            this.data.virtualHeight = 3;
        } else if (!single && this.single) {
            this.data.virtual = false;
        }
        this.single = single;
        this.data.oneKey = single;
        this.data.size = { w: this.rect.w, h: this.rect.h };
    }

    // Only a one key pad slides past its keys; a bigger one stays on its own.
    travelArea(): KeyArea | undefined {
        const { x, y, w, h } = this.rect;
        if (!this.data.virtual || w !== 1 || h !== 1) return undefined;
        const [x0, x1] = travelSpan(x, w, clampVirtual(this.data.virtualWidth), this.data.defaultX / 100, 1);
        const [y0, y1] = travelSpan(y, h, clampVirtual(this.data.virtualHeight), this.data.defaultY / 100, -1);
        return { x0, y0, x1, y1 };
    }

    // The pad at rest, as the firmware draws it: lit in its color, the crosshair through the default
    // point brighter, the point white hot. A one key pad at rest is just its color.
    cell(localX: number, localY: number): ModuleCell {
        const { w, h } = this.rect;
        if (w === 1 && h === 1) return { color: this.data.color, label: "XY", flat: true };
        const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
        const dx = localX - this.data.defaultX / 100 * (w - 1);
        const dy = localY - (1 - this.data.defaultY / 100) * (h - 1);
        const column = clamp01(1 - Math.abs(dx));
        const row = clamp01(1 - Math.abs(dy));
        const glow = clamp01(1 - Math.sqrt(dx * dx + dy * dy));
        const core = glow * glow * (3 - 2 * glow);
        const level = Math.min(1, 0.22 + 0.18 * Math.max(column, row) + 0.6 * core);
        return { color: mixColor(levelColor(this.data.color, level), "#ffffff", core * 0.55), flat: true };
    }

    summary(): string {
        const parts = [`X ${outputName(this.data.outputX)}`, `Y ${outputName(this.data.outputY)}`];
        if (this.data.pressure) parts.push(`Z ${outputName(this.data.outputPressure)}`);
        return parts.join(" · ");
    }

    usesTouch(touch: boolean): boolean {
        return touch;
    }
}
