import type { SvelteComponent } from 'svelte';

import { MidiAction } from "./Midi/MidiAction";
import { KeyboardAction } from "./Keyboard/KeyboardAction";
import { LayerAction } from "./Layer/LayerAction";
import { GamepadAction } from "./Gamepad/GamepadAction";
import { MultiAction } from "./Multi/MultiAction";

export type ActionInfoType = "Title" | "Subtitle"

// What a button or a 5D key can run. The light and timing around an action live in its
// ActionEntry ($lib/controls/ActionEntry), not in the action.
export interface Action {
    static readonly identifier: string;
    static readonly description: string;
    static readonly hint?: string;       // One line under the name in the action menu
    static readonly icon: SvelteComponent;
    static readonly body: SvelteComponent;

    constructor(): void;
    import(data: any[], ctx?: any): boolean;
    export(ctx?: any): any[] | undefined; //If undefined, then the action is not valid and should not be exported
    info(type: ActionInfoType): string | null;
}

export const actions : {[actionIdentifier:string]: Action} = {
    [MidiAction.identifier]: MidiAction,
    [KeyboardAction.identifier]:  KeyboardAction,
    [GamepadAction.identifier]:  GamepadAction,
    [LayerAction.identifier]:  LayerAction,
    [MultiAction.identifier]:  MultiAction,
};
