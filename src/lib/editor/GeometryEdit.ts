import { get, writable } from "svelte/store";
import type { ControlModule, Rect } from "$lib/modules/Module";
import type { Editor } from "./Editor";

// Moving and resizing the selected control on the device: the rect it would take, and whether it may.
export type GeometryEdit = {
    module: ControlModule,
    rect: Rect,
    valid: boolean,
};

export const geometryEdit = writable<GeometryEdit | undefined>(undefined);

export function startGeometryEdit(module: ControlModule): void {
    geometryEdit.set({ module, rect: { ...module.rect }, valid: true });
}

export function setGeometryDraft(editor: Editor, rect: Rect): void {
    const edit = get(geometryEdit);
    if (!edit) return;
    geometryEdit.set({ ...edit, rect, valid: editor.placementAllowed(edit.module, rect) });
}

// Moves the draft by whole keys, e.g. from the arrow keys.
export function nudgeGeometryDraft(editor: Editor, dx: number, dy: number): void {
    const edit = get(geometryEdit);
    if (!edit) return;
    setGeometryDraft(editor, { ...edit.rect, x: edit.rect.x + dx, y: edit.rect.y + dy });
}

export function cancelGeometryEdit(): void {
    if (get(geometryEdit)) geometryEdit.set(undefined);
}

// Puts the control on the draft rect. False, and still editing, if it does not fit there.
export function commitGeometryEdit(editor: Editor): boolean {
    const edit = get(geometryEdit);
    if (!edit || !edit.valid) return false;
    const { x, y, w, h } = edit.module.rect;
    const changed = x !== edit.rect.x || y !== edit.rect.y || w !== edit.rect.w || h !== edit.rect.h;
    if (changed && !editor.moveModule(edit.module, edit.rect)) return false;
    geometryEdit.set(undefined);
    return true;
}
