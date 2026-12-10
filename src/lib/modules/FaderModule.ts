import type { ControlModule, ModuleCell, ModuleExportContext, ModuleOutputData, Rect } from "./Module";
import type { KeyArea } from "./Module";
import { SENSITIVITY_DEFAULT, clampSensitivity, importSensitivity, clampVirtual, defaultOutput, exportOutput, hexToInt, importOutput, intToHex, levelColor, outputSummary, segmentFill, travelSpan, vividColor } from "./Module";
import FaderModuleBody from "/src/components/modules/FaderModuleBody.svelte";
import { SettingsAdjust } from "carbon-icons-svelte";

export type FaderModuleData = {
    horizontal: boolean,
    bipolar: boolean,
    springBack: boolean,
    output: ModuleOutputData,
    color: string,
    defaultValue: number, // 0-100 %
    virtual: boolean,     // Relative touch instead of absolute on its own keys
    virtualLength: number, // Travel of a one key fader; over more keys the travel is the fader's own length
    oneKey: boolean,      // Editor only: on one key it is always relative and slides past it
    size: { w: number, h: number }, // Editor only: its keys, for the inspector
    sensitivity: number,  // 25-400 %: how a sliding finger moves the value, 100 follows it exactly
};

const FLAG_HORIZONTAL = 1 << 0;
const FLAG_BIPOLAR = 1 << 1;
const FLAG_SPRING_BACK = 1 << 2;

export class FaderModule implements ControlModule {
    static readonly identifier = "fader";
    static readonly title = "module.fader.title";
    static readonly description = "module.fader.description";
    static readonly icon = SettingsAdjust;
    static readonly body = FaderModuleBody;
    static readonly accent = "#4cc9f0";
    static readonly onKey = true;
    static readonly keyNeedsTouch = true; // A one key fader slides past its key
    static readonly singleKeyHint = "module.fader.single_meter_hint";
    static fits(w: number, h: number) { return true; }

    rect: Rect = { x: 0, y: 0, w: 1, h: 8 };
    data: FaderModuleData;

    constructor() {
        this.data = {
            horizontal: false,
            bipolar: false,
            springBack: false,
            output: defaultOutput(),
            color: "#00d4ff",
            defaultValue: 0,
            virtual: false,
            virtualLength: 3, // The firmware's default too: the key and one on each side
            oneKey: false,
            size: { w: 1, h: 8 },
            sensitivity: SENSITIVITY_DEFAULT,
        };
    }

    private single = false; // Last known to be a single key

    vivid(hue: number): void {
        this.data.color = vividColor(hue);
    }

    // Config: [flags, output, color, default, virtualLength, sensitivity]
    export(ctx: ModuleExportContext): any[] {
        let flags = 0;
        if (this.data.horizontal) flags |= FLAG_HORIZONTAL;
        if (this.data.bipolar) flags |= FLAG_BIPOLAR;
        if (this.data.springBack) flags |= FLAG_SPRING_BACK;
        return [
            flags,
            exportOutput(this.data.output),
            hexToInt(this.data.color),
            Math.round(Math.max(0, Math.min(100, Number(this.data.defaultValue) || 0)) / 100 * 16383),
            ctx.touch && this.data.virtual ? clampVirtual(this.travelLength()) : 0,
            clampSensitivity(this.data.sensitivity),
        ];
    }

    import(config: any[]): boolean {
        if (!Array.isArray(config) || config.length < 4) return false;
        const flags = Number(config[0]);
        const output = importOutput(config[1]);
        if (output === undefined) return false;
        this.data.horizontal = (flags & FLAG_HORIZONTAL) !== 0;
        this.data.bipolar = (flags & FLAG_BIPOLAR) !== 0;
        this.data.springBack = (flags & FLAG_SPRING_BACK) !== 0;
        this.data.output = output;
        this.data.color = intToHex(Number(config[2]));
        this.data.defaultValue = Math.round(Number(config[3]) / 16383 * 100);
        const virtualLength = Number(config[4]);
        this.data.virtual = virtualLength > 0;
        if (this.data.virtual) this.data.virtualLength = clampVirtual(virtualLength);
        this.single = this.rect.w === 1 && this.rect.h === 1;
        // On one key it is relative whatever the map says; its length stays as saved, or the default.
        this.data.oneKey = this.single;
        this.data.size = { w: this.rect.w, h: this.rect.h };
        if (this.single) this.data.virtual = true;
        this.data.sensitivity = importSensitivity(config[5]);
        return true;
    }

    resized(): void {
        // A single row reads best as a horizontal fader.
        if (this.rect.h === 1 && this.rect.w > 1) this.data.horizontal = true;
        if (this.rect.w === 1 && this.rect.h > 1) this.data.horizontal = false;
        // Two presets, by size: on one key it is relative and slides past the key, 3 keys for the whole
        // range; over more keys it is absolute on its own keys. Only crossing between them resets the
        // mode, so a choice made on a big fader stays when it just grows or shrinks.
        const single = this.rect.w === 1 && this.rect.h === 1;
        if (single && !this.single) {
            this.data.virtual = true;
            this.data.virtualLength = 3;
        } else if (!single && this.single) {
            this.data.virtual = false;
        }
        this.single = single;
        this.data.oneKey = single;
        this.data.size = { w: this.rect.w, h: this.rect.h };
    }

    // Keys of sliding for the whole range when relative: its own length, or the set travel on one key.
    travelLength(): number {
        const single = this.rect.w === 1 && this.rect.h === 1;
        if (single) return this.data.virtualLength;
        return this.data.horizontal ? this.rect.w : this.rect.h;
    }

    // Only a one key fader slides past its keys; a bigger one stays on its own.
    travelArea(): KeyArea | undefined {
        const { x, y, w, h } = this.rect;
        if (!this.data.virtual || w !== 1 || h !== 1) return undefined;
        const value = this.data.defaultValue / 100;
        const length = clampVirtual(this.data.virtualLength);
        if (this.data.horizontal) {
            const [x0, x1] = travelSpan(x, w, length, value, 1);
            return { x0, x1, y0: y, y1: y + h };
        }
        const [y0, y1] = travelSpan(y, h, length, value, -1);
        return { x0: x, x1: x + w, y0, y1 };
    }

    cell(localX: number, localY: number): ModuleCell {
        const length = this.data.horizontal ? this.rect.w : this.rect.h;
        const segment = this.data.horizontal ? localX : this.rect.h - 1 - localY;
        const fill = segmentFill(this.data.defaultValue / 100, segment, length, this.data.bipolar);
        const label = this.rect.w === 1 && this.rect.h === 1 ? (this.data.horizontal ? "↔" : "↕") : undefined;
        return { color: levelColor(this.data.color, 0.04 + 0.96 * fill * fill), label, flat: true };
    }

    summary(): string {
        return outputSummary(this.data.output);
    }

    usesTouch(touch: boolean): boolean {
        return touch;
    }
}
