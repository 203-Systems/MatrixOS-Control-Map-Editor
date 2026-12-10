import type { ControlModule, ModuleCell, ModuleExportContext, ModuleImportContext, Rect } from "./Module";
import { hexToInt, intToHex, vividColor } from "./Module";
import type { ActionEntry } from "$lib/controls/ActionEntry";
import { exportList, importList, listChip, listMpeZones } from "$lib/controls/ActionEntry";
import ButtonModuleBody from "/src/components/modules/ButtonModuleBody.svelte";
import { RadioButton } from "carbon-icons-svelte";
import { get } from "svelte/store";
import { t } from "$lib/translations";

export type ButtonModuleData = {
    baseColor: string | null, // null: off
    actions: ActionEntry[],   // Every press runs all of them; a multi action takes turns
};

// A button over one key or more: pressing any of them presses it, letting go of the last releases it,
// and all of them show its color. Config: [baseColor, actionList]
export class ButtonModule implements ControlModule {
    static readonly identifier = "button";
    static readonly title = "module.button.title";
    static readonly description = "module.button.description";
    static readonly icon = RadioButton;
    static readonly body = ButtonModuleBody;
    static readonly accent = "#fafafa";
    static readonly onKey = true;
    static readonly mergedTile = true; // Drawn as one pad over all its keys
    static fits(w: number, h: number) { return true; }

    rect: Rect = { x: 0, y: 0, w: 1, h: 1 };
    data: ButtonModuleData;

    constructor() {
        // A new button does nothing until actions are added to it.
        this.data = {
            baseColor: null,
            actions: [],
        };
    }
    vivid(hue: number): void {
        this.data.baseColor = vividColor(hue);
    }


    export(ctx: ModuleExportContext): any[] {
        return [
            this.data.baseColor !== null ? hexToInt(this.data.baseColor) : 0,
            exportList(this.data.actions, ctx),
        ];
    }

    import(config: any[], ctx: ModuleImportContext): boolean {
        if (!Array.isArray(config) || config.length < 2 || !Array.isArray(config[1])) return false;
        const base = Number(config[0]);
        this.data = {
            baseColor: base > 0 ? intToHex(base) : null,
            actions: importList(config[1], ctx),
        };
        return true;
    }

    resized(): void {
    }

    cell(localX: number, localY: number): ModuleCell {
        return {
            color: this.data.baseColor ?? "#000000",
            // An empty button still shows a chip, so it is not taken for an empty key.
            chip: listChip(this.data.actions) ?? { title: "module.button.empty_chip", icon: "empty" },
        };
    }

    summary(): string {
        const count = this.data.actions.length;
        if (count === 0) return get(t)("module.entry.none");
        return get(t)(count === 1 ? "module.button.summary_one" : "module.button.summary", { count });
    }

    usesTouch(): boolean {
        return false;
    }

    mpeZones(): number[] {
        return listMpeZones(this.data.actions);
    }
}
