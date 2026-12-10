import type { ControlModule, ModuleCell, ModuleExportContext, ModuleImportContext, Rect } from "./Module";
import { hexToInt, intToHex, vividColor } from "./Module";
import type { ActionEntry } from "$lib/controls/ActionEntry";
import { exportList, importList, listMpeZones } from "$lib/controls/ActionEntry";
import FiveDModuleBody from "/src/components/modules/FiveDModuleBody.svelte";
import { Move } from "carbon-icons-svelte";
import { get } from "svelte/store";
import { t } from "$lib/translations";

// Tap, then the four directions a finger can slide out of the key.
export const FIVE_D_SLOTS = ["tap", "up", "down", "left", "right"] as const;

export type FiveDModuleData = {
    tapOnPress: boolean,      // Run tap as soon as the key goes down
    baseColor: string | null, // null: off
    slots: ActionEntry[][],   // In FIVE_D_SLOTS order
};

const FLAG_TAP_ON_PRESS = 1 << 0;

// A key that does one thing when tapped and four others when the finger slides out of it onto a
// neighbor. Config: [flags, baseColor, tap, up, down, left, right]
export class FiveDModule implements ControlModule {
    static readonly identifier = "5d";
    static readonly title = "module.fived.title";
    static readonly description = "module.fived.description";
    static readonly icon = Move;
    static readonly body = FiveDModuleBody;
    static readonly accent = "#fafafa";
    static readonly fixedSize = { w: 1, h: 1 };
    static readonly onKey = true;
    static fits(w: number, h: number) { return w === 1 && h === 1; }

    rect: Rect = { x: 0, y: 0, w: 1, h: 1 };
    data: FiveDModuleData;

    constructor() {
        // A new 5D key does nothing until actions are added to it.
        this.data = {
            tapOnPress: false,
            baseColor: null,
            slots: [[], [], [], [], []],
        };
    }
    vivid(hue: number): void {
        this.data.baseColor = vividColor(hue);
    }


    export(ctx: ModuleExportContext): any[] {
        return [
            this.data.tapOnPress ? FLAG_TAP_ON_PRESS : 0,
            this.data.baseColor !== null ? hexToInt(this.data.baseColor) : 0,
            ...FIVE_D_SLOTS.map((_, slot) => exportList(this.data.slots[slot], ctx)),
        ];
    }

    import(config: any[], ctx: ModuleImportContext): boolean {
        if (!Array.isArray(config) || config.length < 2) return false;
        const base = Number(config[1]);
        this.data = {
            tapOnPress: (Number(config[0]) & FLAG_TAP_ON_PRESS) !== 0,
            baseColor: base > 0 ? intToHex(base) : null,
            slots: FIVE_D_SLOTS.map((_, slot) => importList(config[2 + slot], ctx)),
        };
        return true;
    }

    resized(): void {
        this.rect.w = 1;
        this.rect.h = 1;
    }

    cell(localX: number, localY: number): ModuleCell {
        return {
            color: this.data.baseColor ?? "#000000",
            cross: this.data.slots.map((slot) => slot.length > 0),
        };
    }

    summary(): string {
        const used = FIVE_D_SLOTS.filter((_, slot) => this.data.slots[slot].length > 0);
        const translate = get(t);
        return used.length > 0 ? used.map((name) => translate(`module.fived.slot.${name}`)).join(" · ") : translate("module.entry.none");
    }

    usesTouch(): boolean {
        return false;
    }

    mpeZones(): number[] {
        return this.data.slots.flatMap((slot: ActionEntry[]) => listMpeZones(slot));
    }
}
