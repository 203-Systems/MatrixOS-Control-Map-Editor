import { actions } from "/src/components/actionbodies/ActionRegistry";
import { AnalogSource, MidiType, noteIsMpe } from "/src/components/actionbodies/Midi/MidiActionData";
import { LayerActionMode } from "/src/components/actionbodies/Layer/LayerActionData";
import type { ChipIcon, ModuleExportContext, ModuleImportContext } from "$lib/modules/Module";
import { hexToInt, intToHex } from "$lib/modules/Module";

// An action in a button or a 5D key, with its own light and timing. In the map:
//   [actionIndex, pressColor or -1, stateColor or -1, trigger, ...the action's data]
export type ActionEntry = {
    action: any,               // An action from actionbodies/ActionRegistry
    pressColor: string | null, // Shown while the key is held
    stateColor: string | null, // Shown while the action's state is on (toggles, layers)
    trigger: 0 | 1,            // One shot actions: fire on press (0) or on release (1)
    pressByForce: boolean,     // The press color follows the key's force (actions with the key force source)
};

// Bit 24 of the press color: its brightness follows the key's force.
const PRESS_BY_FORCE = 0x1000000;

// The action types a button can run, in menu order.
export const ACTION_TYPES = ["midi", "keyboard", "gamepad", "layer", "multi"];

const PRESS_WHITE = "#ffffff";

export function newEntry(identifier: string): ActionEntry | undefined {
    const ActionClass = actions[identifier] as any;
    if (ActionClass === undefined) return undefined;
    // A layer has its state color instead; a multi lets its options' press colors show.
    const unlit = identifier === "layer" || identifier === "multi";
    return {
        action: new ActionClass(),
        pressColor: unlit ? null : PRESS_WHITE,
        stateColor: PRESS_WHITE,
        trigger: 0,
        pressByForce: false,
    };
}

// A new action of another type that keeps the entry's light and timing.
export function changeEntryType(entry: ActionEntry, identifier: string): ActionEntry {
    const fresh = newEntry(identifier);
    if (fresh === undefined) return entry;
    // A multi starts unlit, so the press colors of its options show.
    const pressColor = identifier === "multi" ? fresh.pressColor : entry.pressColor;
    return { ...fresh, pressColor, stateColor: entry.stateColor, trigger: entry.trigger, pressByForce: entry.pressByForce };
}

export function identifierOf(action: any): string {
    return action?.constructor?.identifier ?? "";
}

function midiSource(action: any): AnalogSource | undefined {
    const type = action.data?.type;
    if (type === MidiType.Note || type === MidiType.ControlChange || type === MidiType.ChannelPressure ||
        type === MidiType.PitchBend || type === MidiType.RPN || type === MidiType.NRPN) {
        return Number(action.data?.data?.source) as AnalogSource;
    }
    return undefined;
}

// Whether the action has a state of its own the key can show: a latched MIDI value, a layer.
export function actionHasState(action: any): boolean {
    switch (identifierOf(action)) {
        case "midi":
            return midiSource(action) === AnalogSource.Toggle;
        case "layer":
            return true;
    }
    return false;
}

// Whether the action's press color can blend with the key's force, from the control's base color at
// a light touch to the press color at a full press. Every Mystrix key senses force, so this holds for
// any MIDI or gamepad action, whatever it sends and however it reads the key.
export function actionBlendsByForce(action: any): boolean {
    const identifier = identifierOf(action);
    return identifier === "midi" || identifier === "gamepad";
}

// Whether the action does its thing once, on press or on release, instead of having a press and a
// release part (a note on and off, a key down and up, a momentary layer).
export function actionIsOneShot(action: any): boolean {
    switch (identifierOf(action)) {
        case "midi": {
            const source = midiSource(action);
            if (source === undefined) return true; // Program change, SysEx, start, stop...
            return source === AnalogSource.Persistent || source === AnalogSource.Toggle;
        }
        case "layer":
            return LayerActionMode[action.data?.mode] === LayerActionMode['layer.mode.persistence'];
    }
    return false;
}

// The MPE zones the MPE notes of a list ask for (their channel: 16 upper, anything else lower), the
// options of its multi actions included.
export function listMpeZones(list: ActionEntry[] | undefined): number[] {
    const zones: number[] = [];
    for (const entry of list ?? []) {
        const action = entry.action;
        switch (identifierOf(action)) {
            case "midi":
                if (action.data?.type === MidiType.Note && noteIsMpe(action.data.data)) zones.push(Number(action.data.data.channel));
                break;
            case "multi":
                for (const option of action.data?.options ?? []) zones.push(...listMpeZones(option));
                break;
        }
    }
    return zones;
}

export function exportEntry(entry: ActionEntry, ctx: ModuleExportContext): any[] | undefined {
    const data = entry.action.export(ctx);
    if (data === undefined) return undefined;
    return [
        ctx.actionIndex(identifierOf(entry.action)),
        entry.pressColor !== null
            ? hexToInt(entry.pressColor) | (entry.pressByForce && actionBlendsByForce(entry.action) ? PRESS_BY_FORCE : 0)
            : -1,
        actionHasState(entry.action) && entry.stateColor !== null ? hexToInt(entry.stateColor) : -1,
        actionIsOneShot(entry.action) ? entry.trigger : 0,
        ...data,
    ];
}

export function importEntry(data: any, ctx: ModuleImportContext): ActionEntry | undefined {
    if (!Array.isArray(data) || data.length < 4) return undefined;
    const identifier = ctx.actionIdentifier(Number(data[0]));
    if (identifier === undefined || !ACTION_TYPES.includes(identifier)) return undefined;
    const entry = newEntry(identifier);
    if (entry === undefined) return undefined;
    try {
        if (entry.action.import(data.slice(4), ctx) === false) return undefined;
    } catch (error) {
        console.warn("Skipping an action that does not load", data, error);
        return undefined;
    }
    const color = (value: any) => Number(value) >= 0 ? intToHex(Number(value)) : null;
    entry.pressColor = color(data[1]); // intToHex keeps the color bits only
    entry.pressByForce = Number(data[1]) >= 0 && (Number(data[1]) & PRESS_BY_FORCE) !== 0;
    entry.stateColor = color(data[2]) ?? (actionHasState(entry.action) ? null : PRESS_WHITE);
    entry.trigger = Number(data[3]) === 1 ? 1 : 0;
    return entry;
}

export function exportList(list: ActionEntry[] | undefined, ctx: ModuleExportContext): any[] {
    const exported: any[] = [];
    for (const entry of list ?? []) {
        const data = exportEntry(entry, ctx);
        if (data !== undefined) exported.push(data);
    }
    return exported;
}

export function importList(data: any, ctx: ModuleImportContext): ActionEntry[] {
    if (!Array.isArray(data)) return [];
    return data.map((item) => importEntry(item, ctx)).filter((entry): entry is ActionEntry => entry !== undefined);
}

type ChipParts = { title: string, subtitle?: string, badges: string[], icon?: ChipIcon };

// The icon for a kind of action; none for the ones their name says best ("CC 20", "PC 5").
function chipIcon(action: any): ChipIcon | undefined {
    switch (identifierOf(action)) {
        case "midi": return Number(action.data?.type) === MidiType.Note ? "note" : undefined;
        case "keyboard": return "keyboard";
        case "gamepad": return "gamepad";
        case "layer": return "layer";
        default: return undefined;
    }
}

function chipOf(list: ActionEntry[]): ChipParts | undefined {
    const first = list[0];
    if (first === undefined) return undefined;
    const more = list.length > 1 ? [`+${list.length - 1}`] : [];
    if (identifierOf(first.action) === "multi") {
        // A multi shows ⟳ or ⤨ with its option count, and what its first option does.
        const own: string = first.action.badge();
        const inner = chipOf(first.action.data.options?.[0] ?? []);
        if (inner === undefined) return { title: "module.button.empty_chip", badges: [own, ...more], icon: "empty" };
        return { title: inner.title, subtitle: inner.subtitle, badges: [own, ...inner.badges, ...more], icon: inner.icon };
    }
    const subtitle = first.action.info("Subtitle");
    return {
        title: first.action.info("Title") ?? "???",
        subtitle: subtitle === null || subtitle === undefined ? undefined : String(subtitle),
        badges: more,
        icon: chipIcon(first.action),
    };
}

// What a key shows for a list: the first action's title and value, and how many more there are.
export function listChip(list: ActionEntry[], badge?: string): { title: string, subtitle?: string, badge?: string } | undefined {
    const parts = chipOf(list);
    const badges = [badge, ...(parts?.badges ?? [])].filter(Boolean);
    if (parts === undefined) return badges.length > 0 ? { title: "module.button.empty_chip", badge: badges.join(" "), icon: "empty" } : undefined;
    return { title: parts.title, subtitle: parts.subtitle, badge: badges.join(" ") || undefined, icon: parts.icon };
}

// Context key: a store with the color of the control whose actions are edited (null when it has none),
// for the press color's force blend to start from.
export const BASE_COLOR_CONTEXT = "controlBaseColor";
