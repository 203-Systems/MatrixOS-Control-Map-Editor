import { derived, writable } from "svelte/store";

// The device a map is made for. Only Mystrix 2 has a touch surface: MPE slides, knob gestures and
// "slide past the keys" travel need one, so the editor hides them for the other models.
export const DEVICE_MODELS = ["Mystrix", "Mystrix Pro", "Mystrix 2"] as const;
export type DeviceModel = typeof DEVICE_MODELS[number];
export const DEFAULT_MODEL: DeviceModel = "Mystrix 2";

export const deviceModel = writable<DeviceModel>(DEFAULT_MODEL);
// Set while a device is connected: the model is the device's own and cannot be picked.
export const deviceModelLocked = writable(false);

export function modelHasTouch(model: string): boolean {
    return model === "Mystrix 2";
}

export const hasTouch = derived(deviceModel, (model) => modelHasTouch(model));

export function isDeviceModel(name: unknown): name is DeviceModel {
    return typeof name === "string" && (DEVICE_MODELS as readonly string[]).includes(name);
}

// The model from a device's USB product name: "Mystrix", "Mystrix Pro" or "Mystrix 2".
export function modelFromProductName(productName: string | undefined): DeviceModel | undefined {
    const name = (productName ?? "").trim();
    if (isDeviceModel(name)) return name;
    if (!/mystrix/i.test(name)) return undefined;
    if (/\b2\b/.test(name)) return "Mystrix 2";
    if (/pro/i.test(name)) return "Mystrix Pro";
    return "Mystrix";
}
