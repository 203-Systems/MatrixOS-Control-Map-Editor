import type { ControlModule, ModuleCell, ModuleExportContext, ModuleOutputData, Rect } from "./Module";
import { SENSITIVITY_DEFAULT, clampSensitivity, defaultOutput, exportOutput, hexToInt, importOutput, importSensitivity, intToHex, levelColor, outputSummary, vividColor } from "./Module";
import KnobModuleBody from "/src/components/modules/KnobModuleBody.svelte";
import { Meter } from "carbon-icons-svelte";

export const KnobGestures: { [key: string]: number } = {
    "module.knob.gesture.circle": 0,
    "module.knob.gesture.drag": 1,
    "module.knob.gesture.pressure": 2,
};

export type KnobModuleData = {
    gesture: string, // key of KnobGestures
    springBack: boolean,
    bipolar: boolean,
    output: ModuleOutputData,
    color: string,
    defaultValue: number, // 0-100 %
    sensitivity: number,  // 25-400 %: how fast circling or dragging turns it
};

const FLAG_SPRING_BACK = 1 << 2;
const FLAG_BIPOLAR = 1 << 3;

export class KnobModule implements ControlModule {
    static readonly identifier = "knob";
    static readonly title = "module.knob.title";
    static readonly description = "module.knob.description";
    static readonly icon = Meter;
    static readonly body = KnobModuleBody;
    static readonly accent = "#3dd68c";
    static readonly fixedSize = { w: 1, h: 1 };
    static readonly onKey = true;
    static fits(w: number, h: number) { return w === 1 && h === 1; }

    rect: Rect = { x: 0, y: 0, w: 1, h: 1 };
    data: KnobModuleData;

    constructor() {
        const output = defaultOutput(74);
        this.data = {
            gesture: "module.knob.gesture.circle",
            springBack: false,
            bipolar: false,
            output,
            color: "#3dd68c",
            defaultValue: 50,
            sensitivity: SENSITIVITY_DEFAULT,
        };
    }

    vivid(hue: number): void {
        this.data.color = vividColor(hue);
    }

    // Config: [flags, output, color, default, sensitivity]
    export(ctx: ModuleExportContext): any[] {
        // Without a touch surface a knob follows the pressure.
        let flags = ctx.touch ? KnobGestures[this.data.gesture] ?? 0 : KnobGestures["module.knob.gesture.pressure"];
        if (this.data.springBack) flags |= FLAG_SPRING_BACK;
        if (this.data.bipolar) flags |= FLAG_BIPOLAR;
        return [
            flags,
            exportOutput(this.data.output),
            hexToInt(this.data.color),
            Math.round(Math.max(0, Math.min(100, Number(this.data.defaultValue) || 0)) / 100 * 16383),
            clampSensitivity(this.data.sensitivity),
        ];
    }

    import(config: any[]): boolean {
        if (!Array.isArray(config) || config.length < 4) return false;
        const flags = Number(config[0]);
        const output = importOutput(config[1]);
        const gesture = Object.keys(KnobGestures).find((key) => KnobGestures[key] === (flags & 0b11));
        if (output === undefined || gesture === undefined) return false;
        this.data.gesture = gesture;
        this.data.springBack = (flags & FLAG_SPRING_BACK) !== 0;
        this.data.bipolar = (flags & FLAG_BIPOLAR) !== 0;
        this.data.output = output;
        this.data.color = intToHex(Number(config[2]));
        this.data.defaultValue = Math.round(Number(config[3]) / 16383 * 100);
        this.data.sensitivity = importSensitivity(config[4]);
        return true;
    }

    resized(): void {
        this.rect.w = 1;
        this.rect.h = 1;
    }

    // Brighter as it turns up, like the firmware; a bipolar knob is darkest in the middle.
    cell(localX: number, localY: number): ModuleCell {
        const value = this.data.defaultValue / 100;
        const level = this.data.bipolar ? Math.abs(value - 0.5) * 2 : value;
        return { color: levelColor(this.data.color, 0.06 + 0.94 * level * level), label: "◎" };
    }

    summary(): string {
        return outputSummary(this.data.output);
    }

    usesTouch(touch: boolean): boolean {
        return touch && KnobGestures[this.data.gesture] !== 2;
    }
}
