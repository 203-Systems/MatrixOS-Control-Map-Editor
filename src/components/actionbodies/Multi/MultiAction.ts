import type { Action, ActionInfoType } from "../ActionRegistry";
import type { SvelteComponent } from 'svelte';

import MultiActionBody from "./MultiActionBody.svelte";
import { WatsonHealthStackedScrolling_1 } from "carbon-icons-svelte";
import type { ActionEntry } from "$lib/controls/ActionEntry";
import { exportList, importList } from "$lib/controls/ActionEntry";

export const MultiModes = ["cycle", "random"] as const;
export type MultiMode = typeof MultiModes[number];
export const MAX_OPTIONS = 16;

const FLAG_RESET_ON_LAYER_CHANGE = 1 << 0;
const FLAG_NO_REPEAT = 1 << 1;

export type MultiActionData = {
    actionIdentifier: string,
    mode: MultiMode,
    resetOnLayerChange: boolean, // Cycle: start over at option 1 when the top layer changes
    noRepeat: boolean,           // Random: never the same option twice in a row
    options: ActionEntry[][],    // 1 to 16; each press runs one of them
};

// Runs one of its options on each press, in turn or at random. Data after the four entry fields:
//   [mode (0 cycle, 1 random), flags, option, option, ...]
export class MultiAction implements Action {
    static readonly identifier: string = "multi";
    static readonly description: string = "multi.title";
    static readonly hint: string = "multi.description";
    static readonly icon: SvelteComponent = WatsonHealthStackedScrolling_1;
    // Read when drawn, not when this module loads: the body shows action lists, which lead back here.
    static get body(): SvelteComponent { return MultiActionBody; }

    data: MultiActionData;

    constructor() {
        // A new multi starts with two empty options to fill.
        this.data = {
            actionIdentifier: MultiAction.identifier,
            mode: "cycle",
            resetOnLayerChange: false,
            noRepeat: false,
            options: [[], []],
        };
    }

    import(data: any[], ctx?: any): boolean {
        if (!Array.isArray(data) || data.length < 3) return false;
        const mode = MultiModes[Number(data[0])];
        if (mode === undefined) return false;
        const flags = Number(data[1]);
        this.data = {
            actionIdentifier: MultiAction.identifier,
            mode,
            resetOnLayerChange: (flags & FLAG_RESET_ON_LAYER_CHANGE) !== 0,
            noRepeat: (flags & FLAG_NO_REPEAT) !== 0,
            options: data.slice(2, 2 + MAX_OPTIONS).map((option) => importList(option, ctx)),
        };
        return true;
    }

    export(ctx?: any): any[] | undefined {
        let flags = 0;
        if (this.data.mode === "cycle" && this.data.resetOnLayerChange) flags |= FLAG_RESET_ON_LAYER_CHANGE;
        if (this.data.mode === "random" && this.data.noRepeat) flags |= FLAG_NO_REPEAT;
        const options = this.data.options.slice(0, MAX_OPTIONS);
        return [
            MultiModes.indexOf(this.data.mode),
            flags,
            ...(options.length > 0 ? options : [[]]).map((option) => exportList(option, ctx)),
        ];
    }

    // What a key shows for it: ⟳ or ⤨ and the number of options.
    badge(): string {
        return `${this.data.mode === "cycle" ? "⟳" : "⤨"}${this.data.options.length}`;
    }

    info(type: ActionInfoType): string | null {
        switch (type) {
            case "Title":
                return "multi.title";
            case "Subtitle":
                return this.badge();
        }
        return null;
    }
}
