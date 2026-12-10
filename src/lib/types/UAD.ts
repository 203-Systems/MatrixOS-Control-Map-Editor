// Universal Action Descriptor, version 1: see Applications/CustomControlMap/UAD_FORMAT.md in Matrix OS.

export type UniversalActionDesciptor = {
    uad_version: number,
    action_list: string[], // Action types the map uses: midi, keyboard, gamepad, layer
    module_list: string[], // Control types the map uses: button, 5d, note, fader, knob, xypad
    mpe?: number[],        // MPE zones: [lower members, lower bend range, upper members, upper bend range, announce]
    devices: UniversalActionDesciptorDevice[]
}

export type UniversalActionDesciptorDevice = {
    name: string,          // Device model: "Mystrix", "Mystrix Pro" or "Mystrix 2"
    id: [number, number],  // [vendor, product]
    size: [number, number],
    layers: number,
    passthrough?: number,  // Bit n set: layer n passes a key it has nothing on down; all when missing
    modules: any[][],      // [controlIndex, layer, x, y, width, height, ...config]
}
