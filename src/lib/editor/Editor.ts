import * as cbor from 'cbor-web';
import { HIDCommand, HIDWrite, HIDResponse} from "$lib/types/HIDProtocol";
import type { DeviceDescriptor, UADStatus } from "$lib/types/HIDProtocol";
import type { UniversalActionDesciptor, UniversalActionDesciptorDevice } from '$lib/types/UAD';
import type { ControlModule, ControlModuleClass, ModuleExportContext, ModuleImportContext, Rect } from "$lib/modules/Module";
import { MODULE_MAX_SIZE, placedRect } from "$lib/modules/Module";
import { modules as moduleRegistry } from "$lib/modules/ModuleRegistry";
import { deviceModel, deviceModelLocked, isDeviceModel, modelFromProductName, modelHasTouch } from "./DeviceModel";
import { mpeZones, playingZone, zonesFromArray, zonesToArray } from "./MpeZones";
import type { MpeZone, MpeZones } from "./MpeZones";
import { get } from "svelte/store";
import { t } from "$lib/translations";

const GRID_SIZE = 8;
// The map format this editor writes, and the Custom Control Map major version that reads it.
export const UAD_VERSION = 1;

const DEVICE_TIMEOUT_DURATION = 1000;

export enum EditorState {
    DISCONNECTED,
    CONNECTED,

    USER_SELECTING_DEVICE,

    CHECKING_IN_APP,
    FETCHING_DEVICE_DESCRIPTOR,
    FETCHING_UAD_STATUS,
    SENDING_NEW_UAD_META,
    IMPORTING_FROM_DEVICE,
    UPLOADING_TO_DEVICE,
    DEVICE_SAVING_UAD,
    DEVICE_LOADING_UAD,

    UADA_EXPORT_COMPLETED,
    UPLOAD_TO_DEVICE_COMPLETED,
    IMPORT_FROM_UADA_COMPLETED,
    IMPORT_FROM_DEVICE_COMPLETED,

    // USER_SELECTING_FILE,
    GENERATING_UAD,
    PARSING_UAD,

    BROWSER_NOT_SUPPORTED,  
    NO_DEVICE_SELECTED,
    DEVICE_NOT_IN_APP,
    FETCHING_DEVICE_DESCRIPTOR_ERROR,
    FETCHING_UAD_STATUS_ERROR,
    DEVICE_UAD_NOT_LOADED,
    SENDING_NEW_UAD_META_ERROR,
    IMPORT_ERROR,
    UPLOAD_ERROR,
    DEVICE_SAVING_UAD_ERROR,
    DEVICE_LOADING_UAD_ERROR,

    // INVALID_FILE_SELECTED,
    GENERATING_UAD_ERROR,
    PARSING_UAD_ERROR,
}

// The devices the connect dialog offers, and the ones connected without asking.
const MYSTRIX_FILTERS: HIDDeviceFilter[] = [{ vendorId: 0x0203 }];
// Report IDs the editor talks on (system and data).
const EDITOR_REPORT_IDS = [0xCB, 0xFF];

function matchesMystrix(device: HIDDevice): boolean {
    return MYSTRIX_FILTERS.some((filter) =>
        (filter.vendorId === undefined || filter.vendorId === device.vendorId) &&
        (filter.productId === undefined || filter.productId === device.productId));
}

// A Mystrix can show up once for each of its HID interfaces: the first one with the editor's reports,
// or else the first one.
function pickMystrix(devices: HIDDevice[]): HIDDevice | undefined {
    const mystrix = devices.filter(matchesMystrix);
    return mystrix.find((device) => device.collections?.some((collection) =>
        collection.outputReports?.some((report) => EDITOR_REPORT_IDS.includes(report.reportId ?? -1)))) ?? mystrix[0];
}

// New controls: a copy of the last one of the same type the user changed, kept across reloads; with
// none yet, the defaults in a vivid color. The hues step round by the golden ratio from a random
// start, so one new control after another never looks alike.
const TEMPLATE_STORAGE = "controlTemplates";
const GOLDEN_RATIO = 0.6180339887498949;
let vividTurn = Math.random();

function nextVividHue(): number {
    vividTurn = (vividTurn + GOLDEN_RATIO) % 1;
    return vividTurn * 360;
}

type ControlTemplate = { size: [number, number], actionList: string[], config: any[] };

function loadTemplates(): { [identifier: string]: ControlTemplate } {
    try {
        if (typeof localStorage === "undefined") return {};
        const saved = JSON.parse(localStorage.getItem(TEMPLATE_STORAGE) ?? "{}");
        return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
    } catch {
        return {};
    }
}

export class Editor {
    private modules: ControlModule[][] = []; // Layer, then the controls on it
    private passthrough: boolean[] = [];     // Per layer: a key it has nothing on goes to the layer below
    private templates = loadTemplates();     // Per control type: the last one changed, as copied
    private selectedLayer: number = 0;
    private updateCallback: () => void;
    private device: HIDDevice | undefined;
    private deviceDesc: DeviceDescriptor | undefined;

    public editorState:EditorState = EditorState.DISCONNECTED;
    public editorStateViewer:boolean = false;
    public editorStateViewerCloseable:boolean = true;
    public editorStateViewerShowError:boolean = false;
    public deviceTransferProgress:number = 0;

    public errorMessage: string = "Unknown Error";

    constructor(updateCallbackFunc: () => void) {
        this.updateCallback = updateCallbackFunc;

        this.clear()
    }

    clear() {
        this.modules = [[]];
        this.passthrough = [true];
        this.selectedLayer = 0;
    }

    getLayerCount(): number {
        return this.modules.length;
    }

    getSelectedLayer(): number {
        return this.selectedLayer;
    }

    selectLayer(layer: number): void {
        this.selectedLayer = layer;
        this.updateCallback()
    }

    createLayer(switchToNewLayer: boolean = true): void {
        this.modules.push([])
        this.passthrough.push(true)

        if (switchToNewLayer) {
            this.selectedLayer = this.modules.length - 1;
        }
        this.updateCallback()
    }

    deleteLayer(layer: number): void {
        this.modules.splice(layer, 1);
        this.passthrough.splice(layer, 1); // The layers above keep their own setting as they move down
        if (this.getLayerCount() === 0) {
            this.createLayer();
        }
        if (this.selectedLayer >= this.getLayerCount()) {
            this.selectedLayer = this.getLayerCount() - 1;
        }
        this.updateCallback();
    }

    // Whether a layer passes a key it has nothing on to the layer below, when the map loads.
    getPassthrough(layer: number): boolean {
        return this.passthrough[layer] ?? true;
    }

    setPassthrough(layer: number, on: boolean): void {
        this.passthrough[layer] = on;
        this.updateCallback();
    }

    // Bit n set: layer n passes keys down. Layers past the last one stay set, so all on is 0xFFFF.
    passthroughMask(): number {
        let mask = 0xFFFF;
        this.passthrough.forEach((on, layer) => { if (!on) mask &= ~(1 << layer); });
        return mask;
    }

    // Something outside changed what the editor shows, e.g. a setting in the inspector.
    notify(): void {
        this.updateCallback();
    }

    isConnected(): boolean {
        return this.device !== undefined && this.device.opened;
    }

    // ---- Controls ----

    getModules(layer: number = this.selectedLayer): ControlModule[] {
        return this.modules[layer] ?? [];
    }

    moduleAt(x: number, y: number, layer: number = this.selectedLayer): ControlModule | undefined {
        return this.getModules(layer).find((module) =>
            x >= module.rect.x && x < module.rect.x + module.rect.w && y >= module.rect.y && y < module.rect.y + module.rect.h);
    }

    // Whether a control could sit on rect: on the grid and over no other control (but `ignore`).
    regionFree(rect: Rect, layer: number = this.selectedLayer, ignore?: ControlModule): boolean {
        if (rect.w < 1 || rect.h < 1 || rect.w > MODULE_MAX_SIZE || rect.h > MODULE_MAX_SIZE) return false;
        if (rect.x < 0 || rect.y < 0 || rect.x + rect.w > GRID_SIZE || rect.y + rect.h > GRID_SIZE) return false;
        return !this.getModules(layer).some((module) => module !== ignore &&
            rect.x < module.rect.x + module.rect.w && module.rect.x < rect.x + rect.w &&
            rect.y < module.rect.y + module.rect.h && module.rect.y < rect.y + rect.h);
    }

    addModule(identifier: string, rect: Rect): ControlModule | undefined {
        const ModuleClass = moduleRegistry[identifier];
        if (ModuleClass === undefined) return undefined;
        rect = placedRect(ModuleClass, rect);
        if (!ModuleClass.fits(rect.w, rect.h) || !this.regionFree(rect)) return undefined;
        const module = this.freshModule(ModuleClass, rect);
        module.resized();
        this.modules[this.selectedLayer].push(module);
        this.updateCallback();
        return module;
    }

    // Puts a control that is ready (e.g. pasted) on the selected layer, in place of `replace` if given.
    placeModule(module: ControlModule, replace?: ControlModule): boolean {
        const ModuleClass = module.constructor as unknown as ControlModuleClass;
        if (!ModuleClass.fits(module.rect.w, module.rect.h) || !this.regionFree(module.rect, this.selectedLayer, replace)) return false;
        const layerModules = this.modules[this.selectedLayer];
        const index = replace ? layerModules.indexOf(replace) : -1;
        if (index >= 0) layerModules.splice(index, 1, module);
        else layerModules.push(module);
        module.resized();
        this.updateCallback();
        return true;
    }

    // A control of another type on the same keys; its settings start over, as a new one's do.
    replaceModule(module: ControlModule, identifier: string): ControlModule | undefined {
        const ModuleClass = moduleRegistry[identifier];
        if (ModuleClass === undefined) return undefined;
        const replacement = this.freshModule(ModuleClass, placedRect(ModuleClass, module.rect));
        return this.placeModule(replacement, module) ? replacement : undefined;
    }

    // A new control on rect, not placed yet; the caller calls resized() once it is. A copy of the last
    // control of its type that was changed is made at that control's size, so resizing it applies the
    // size presets: on one key relative over 3 (3x3), over more keys absolute unless the copy was a
    // relative one over more keys. Without one: the defaults in a vivid color.
    private freshModule(ModuleClass: ControlModuleClass, rect: Rect): ControlModule {
        const template = this.templates[ModuleClass.identifier];
        if (template && Array.isArray(template.config)) {
            const module = new ModuleClass();
            module.rect = { x: rect.x, y: rect.y, w: Number(template.size?.[0]) || rect.w, h: Number(template.size?.[1]) || rect.h };
            try {
                const config = JSON.parse(JSON.stringify(template.config));
                if (module.import(config, { actionIdentifier: (index: number) => template.actionList?.[index] })) {
                    module.rect = { ...rect };
                    return module;
                }
            } catch (error) {
                console.warn("The saved control does not load, starting from the defaults", error);
            }
        }
        const module = new ModuleClass();
        module.vivid?.(nextVividHue());
        module.rect = { ...rect };
        return module;
    }

    // The user changed this control: new ones of its type start as a copy of it. Deleting it later
    // keeps the copy.
    rememberTemplate(module: ControlModule): void {
        const identifier = (module.constructor as any).identifier;
        const actionList: string[] = [];
        const config = module.export(this.exportContext(actionList, true));
        this.templates[identifier] = { size: [module.rect.w, module.rect.h], actionList, config: JSON.parse(JSON.stringify(config)) };
        try {
            localStorage.setItem(TEMPLATE_STORAGE, JSON.stringify(this.templates));
        } catch {
            // Private mode or full: it still lasts until the page reloads.
        }
    }

    // A control's settings as plain data, the same whatever the model, to tell whether they changed.
    configOf(module: ControlModule): string {
        return JSON.stringify(module.export(this.exportContext([], true)));
    }

    removeModule(module: ControlModule): void {
        for (const layerModules of this.modules) {
            const index = layerModules.indexOf(module);
            if (index >= 0) layerModules.splice(index, 1);
        }
        this.updateCallback();
    }

    // Whether `module` may take `rect` on the selected layer: its size rules, on the grid, over no
    // other control. A one key fader or XY pad needs a touch surface, unless it is one key already.
    placementAllowed(module: ControlModule, rect: Rect): boolean {
        const ModuleClass = module.constructor as unknown as ControlModuleClass;
        const size = ModuleClass.fixedSize;
        if (size && (rect.w !== size.w || rect.h !== size.h)) return false;
        if (!ModuleClass.fits(rect.w, rect.h)) return false;
        const single = rect.w === 1 && rect.h === 1;
        const wasSingle = module.rect.w === 1 && module.rect.h === 1;
        if (ModuleClass.keyNeedsTouch && single && !wasSingle && !modelHasTouch(get(deviceModel))) return false;
        return this.regionFree(rect, this.selectedLayer, module);
    }

    moveModule(module: ControlModule, rect: Rect): boolean {
        const ModuleClass = module.constructor as unknown as ControlModuleClass;
        rect = placedRect(ModuleClass, rect);
        if (!ModuleClass.fits(rect.w, rect.h) || !this.regionFree(rect, this.selectedLayer, module)) return false;
        module.rect = rect;
        module.resized();
        this.updateCallback();
        return true;
    }

    // One control as plain data, to copy and paste: [identifier, action list, config].
    copyModule(module: ControlModule): any {
        const actionList: string[] = [];
        const config = module.export(this.exportContext(actionList));
        return { identifier: (module.constructor as any).identifier, size: [module.rect.w, module.rect.h], actionList, config };
    }

    pasteModule(copied: any, at: [number, number], replace?: ControlModule): ControlModule | undefined {
        const ModuleClass = moduleRegistry[copied?.identifier];
        if (ModuleClass === undefined || !Array.isArray(copied.config) || !Array.isArray(copied.actionList)) return undefined;
        const module = new ModuleClass();
        module.rect = placedRect(ModuleClass, { x: at[0], y: at[1], w: Number(copied.size?.[0]) || 1, h: Number(copied.size?.[1]) || 1 });
        if (!module.import(copied.config, { actionIdentifier: (index: number) => copied.actionList[index] })) return undefined;
        return this.placeModule(module, replace) ? module : undefined;
    }

    // The zones the map's MPE notes play in, on every layer, with these zones on.
    mpeZonesInUse(zones: MpeZones): MpeZone[] {
        const used = new Set<MpeZone>();
        for (const module of this.modules.flat()) {
            for (const zone of module.mpeZones?.() ?? []) {
                const playing = playingZone(zones, zone);
                if (playing !== 0) used.add(playing);
            }
        }
        return [...used];
    }

    private exportContext(actionList: string[], touch: boolean = modelHasTouch(get(deviceModel)), zones?: MpeZones): ModuleExportContext {
        return {
            touch,
            zones,
            actionIndex: (identifier: string): number => {
                let index = actionList.indexOf(identifier);
                if (index === -1) {
                    actionList.push(identifier);
                    index = actionList.length - 1;
                }
                return index;
            },
        };
    }

    updateEditorState(state: EditorState) {
        this.editorState = state;
        
        if (state == EditorState.IMPORT_FROM_DEVICE_COMPLETED || state == EditorState.IMPORT_FROM_UADA_COMPLETED)
        {
            this.editorStateViewer = false;
        }
        else if(state >= EditorState.USER_SELECTING_DEVICE)
        {
            this.editorStateViewer = true;
        } 

        if(state >= EditorState.BROWSER_NOT_SUPPORTED && state <= EditorState.PARSING_UAD_ERROR) 
        {
            this.editorStateViewerCloseable = true;
        }
        else if (state >= EditorState.UADA_EXPORT_COMPLETED && state <= EditorState.DEVICE_LOADING_UAD_ERROR)
        {
            this.editorStateViewerCloseable = true;
        }
        else
        {
            this.editorStateViewerCloseable = false;
        }

        if(
            state == EditorState.PARSING_UAD_ERROR ||
            state == EditorState.GENERATING_UAD_ERROR ||
            state == EditorState.SENDING_NEW_UAD_META_ERROR ||
            state == EditorState.UPLOAD_ERROR ||
            state == EditorState.DEVICE_SAVING_UAD_ERROR ||
            state == EditorState.DEVICE_LOADING_UAD_ERROR
        )
        {
            this.editorStateViewerShowError = true;
        }
        else
        {
            this.editorStateViewerShowError = false;
        }

        this.updateCallback();
    }

    // UAD 1: every control is [controlIndex, layer, x, y, width, height, ...config]; actions only live
    // in buttons and 5D keys. See Applications/CustomControlMap/UAD_FORMAT.md in Matrix OS.
    generateUAD(): UniversalActionDesciptor {
        const touch = modelHasTouch(get(deviceModel));
        const zones = get(mpeZones);
        const uad: UniversalActionDesciptor = {
            uad_version: UAD_VERSION,
            action_list: [],
            module_list: [],
            // The MPE zones only mean something with a touch surface's MPE notes.
            ...(touch ? { mpe: zonesToArray(zones) } : {}),
            devices: []
        }

        const deviceData: UniversalActionDesciptorDevice = {
            name: get(deviceModel),
            id: [0x0203, this.device?.productId ?? 0x1040],
            size: [GRID_SIZE, GRID_SIZE],
            layers: this.getLayerCount(),
            passthrough: this.passthroughMask(),
            modules: []
        }

        const ctx = this.exportContext(uad.action_list, touch, zones);
        for (let layer = 0; layer < this.getLayerCount(); layer++) {
            for (const module of this.getModules(layer)) {
                const config = module.export(ctx);
                if (config === undefined) continue;
                const identifier = (module.constructor as any).identifier;
                let moduleIndex = uad.module_list.indexOf(identifier);
                if (moduleIndex === -1) {
                    uad.module_list.push(identifier);
                    moduleIndex = uad.module_list.length - 1;
                }
                deviceData.modules.push([moduleIndex, layer, module.rect.x, module.rect.y, module.rect.w, module.rect.h, ...config]);
            }
        }

        uad.devices.push(deviceData);

        return uad;
    }

    loadUAD(uad: UniversalActionDesciptor) {
        if (uad === undefined || uad === null || typeof uad !== "object") {
            throw new Error(get(t)('editor.map_invalid'));
        }
        if (uad.uad_version !== UAD_VERSION) {
            const newer = typeof uad.uad_version === "number" && uad.uad_version > UAD_VERSION;
            throw new Error(get(t)(newer ? 'editor.map_new_version' : 'editor.map_old_version', { version: String(uad.uad_version) }));
        }
        const device = uad.devices?.[0];
        if (device === undefined || !Array.isArray(device.modules ?? [])) {
            throw new Error(get(t)('editor.map_invalid'));
        }

        this.clear();
        while (this.getLayerCount() < Math.max(1, Math.min(16, Number(device.layers) || 1))) {
            this.modules.push([]);
        }
        // A map without a passthrough mask passes keys down on every layer.
        const passthrough = device.passthrough === undefined ? 0xFFFF : Number(device.passthrough);
        this.passthrough = this.modules.map((_, layer) => ((passthrough >> layer) & 1) === 1);

        // A connected device keeps its own model; otherwise the map's comes back.
        if (!get(deviceModelLocked) && isDeviceModel(device.name)) {
            deviceModel.set(device.name);
        }

        // A map without zones has the default ones: a lower zone of 15.
        mpeZones.set(zonesFromArray(uad.mpe));

        const module_list: string[] = uad.module_list ?? [];
        const action_list: string[] = uad.action_list ?? [];
        const ctx: ModuleImportContext = { actionIdentifier: (index: number) => action_list[index] };
        for (const entry of device.modules ?? []) {
            if (!Array.isArray(entry) || entry.length < 6) continue;
            const ModuleClass = moduleRegistry[module_list[Number(entry[0])]];
            const layer = Number(entry[1]);
            let rect: Rect = { x: Number(entry[2]), y: Number(entry[3]), w: Number(entry[4]), h: Number(entry[5]) };
            if (ModuleClass !== undefined) rect = placedRect(ModuleClass, rect);
            if (ModuleClass === undefined || layer < 0 || layer >= this.getLayerCount() || !this.regionFree(rect, layer)) {
                console.warn("Skipping a control that does not fit or is unknown", entry);
                continue;
            }
            const module = new ModuleClass();
            module.rect = rect;
            if (!module.import(entry.slice(6), ctx)) {
                console.warn("Skipping a control with a bad config", entry);
                continue;
            }
            this.modules[layer].push(module);
        }

        this.updateCallback();
    }


    importUADA() {
        console.log("Import UADA")
        // Open File Dialog
        var input = document.createElement('input');

        input.type = 'file';
        input.onchange = (e) => {
            var file = (e.target as HTMLInputElement).files[0];
            var reader = new FileReader();
            reader.readAsText(file, 'UTF-8');
            reader.onload = readerEvent => {
                var content = (readerEvent.target as any).result; // this is the content!
                var uad: UniversalActionDesciptor = JSON.parse(content);
                this.updateEditorState(EditorState.PARSING_UAD);
                try {
                    this.loadUAD(uad);
                    this.updateEditorState(EditorState.IMPORT_FROM_UADA_COMPLETED);
                } catch (error) {
                    this.errorMessage = "Failed to parse map: " + error.message;
                    this.updateEditorState(EditorState.PARSING_UAD_ERROR);
                    console.error(this.errorMessage);
                    return;
                }
            }
        }
        input.click();
    }

    exportUADA() {
        console.log("Export UADA")

        this.updateEditorState(EditorState.GENERATING_UAD);
        let uad = undefined
        try {
            uad = this.generateUAD();
        } catch (error) {
            this.errorMessage = "Failed to generate map: " + error.message;
            this.updateEditorState(EditorState.GENERATING_UAD_ERROR);
            console.error(this.errorMessage);
            return;
        }

        this.updateEditorState(EditorState.UADA_EXPORT_COMPLETED);

        // Download JSON
        var dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(uad));
        var downloadAnchorNode = document.createElement('a');
        downloadAnchorNode.setAttribute("href", dataStr);
        var time = new Date();
        downloadAnchorNode.setAttribute("download", `control-map-${time.getFullYear()}-${time.getMonth() + 1}-${time.getDate()}-${time.getHours()}-${time.getMinutes()}.uada`);
        document.body.appendChild(downloadAnchorNode); // required for firefox
        downloadAnchorNode.click();
        downloadAnchorNode.remove();
    }

    async checkDeviceInAPP(device: HIDDevice): Promise<boolean> {
        if (!device || !device.opened) {
            console.log("Device is not connected or opened");
            return false; // Indicate failure
        }
        
        console.log("Checking if device is in Custom Control Map APP");

        var data  = await this.requestReportToDevice(device, new Uint8Array([0x10]), true);

        if(data === undefined) {return false;}

        console.log(data);
        if(data[0] === 0x90 && data[1] === 0x47 && data[2] === 0x31 && data[3] === 0xAD && data[4] === 0x43) { return true; }

        return false;  
    }

    async sendReportToDevice(device: HIDDevice, payload: Uint8Array, system: boolean  = false, retry: number = 3): Promise<boolean> {
        if (!device || !device.opened) {
            console.log("Device is not connected or opened");
            return false; // Indicate failure
        }
    
        console.log("Sending Report to Device - Size: " + payload.length);

        var report_id = system ? 0xCB : 0xFF;
    
        while (retry > 0) {
            try {
                await device.sendReport(report_id, payload);
                console.log("Report sent successfully");
                return true; // Indicate success
            } catch (error) {
                console.error(`Failed to send report, attempts left: ${retry - 1}`, error);
                retry--;
            }
        }
    
        console.log("Failed to send report after retries");
        return false; // Indicate failure after all retries
    }

    async requestReportToDevice(device: HIDDevice, payload: Uint8Array, system: boolean  = false, retry: number = 3): Promise<Uint8Array | undefined> {
        const TIMEOUT_DURATION = 1000;
        // The reply comes back under the report ID the request went out on. The device sends its other
        // reports through the same HID device: loading a map that uses the gamepad sends the gamepad's
        // rest position, and so does a touch on a gamepad key. Those are not the reply.
        const replyReportId = system ? 0xCB : 0xFF;

        let onInputReport: (event: HIDInputReportEvent) => void = () => {};
        let timeout: ReturnType<typeof setTimeout> | undefined;
        // Listening starts before the request is sent, so that a quick reply is not missed.
        const reply = new Promise<Uint8Array>((resolve) => {
            onInputReport = (event: HIDInputReportEvent) => {
                if (event.reportId !== replyReportId) {
                    return;
                }
                console.log("Received Input Report");
                resolve(new Uint8Array(event.data.buffer, event.data.byteOffset, event.data.byteLength));
            };
            device.addEventListener('inputreport', onInputReport);
        });

        try {
            const sendSuccess = await this.sendReportToDevice(device, payload, system, retry);
            if (!sendSuccess) {
                throw new Error('Failed to send report to device');
            }
            // The time allowed is for the device to answer, so it starts once the request is out.
            const timedOut = new Promise<never>((_, reject) => {
                timeout = setTimeout(() => reject(new Error('Timeout waiting for device report')), TIMEOUT_DURATION);
            });
            return await Promise.race([reply, timedOut]);
        } finally {
            clearTimeout(timeout);
            device.removeEventListener('inputreport', onInputReport);
        }
    }
    

    

    // ---- Device ----

    private watchingDevices = false;
    private autoConnecting = false;

    // Called once by the page. Connects a Mystrix the browser already allowed, without asking, now
    // and whenever one is plugged in (also when it comes back after a firmware update), and shows it
    // as gone when it is unplugged. The device picker only opens from connect(), on a click.
    watchDevices(): void {
        if (this.watchingDevices || typeof navigator === "undefined" || !("hid" in navigator)) return;
        this.watchingDevices = true;

        navigator.hid.addEventListener("connect", (event: HIDConnectionEvent) => {
            if (this.device !== undefined || !matchesMystrix(event.device)) return;
            // A Mystrix shows up once for each of its HID interfaces: let them all arrive, then pick.
            setTimeout(() => {
                navigator.hid.getDevices()
                    .then((devices) => this.autoConnect(devices))
                    .catch((error) => console.error("HID: could not list the allowed devices", error));
            }, 500);
        });

        navigator.hid.addEventListener("disconnect", (event: HIDConnectionEvent) => {
            if (event.device === this.device) {
                console.log("Device disconnected");
                this.dropDevice();
            }
        });

        navigator.hid.getDevices()
            .then((devices) => this.autoConnect(devices))
            .catch((error) => console.error("HID: could not list the allowed devices", error));
    }

    // One try, quietly: no popup, errors go to the console.
    private async autoConnect(devices: HIDDevice[]): Promise<void> {
        if (this.device !== undefined || this.autoConnecting) return;
        const device = pickMystrix(devices);
        if (device === undefined) return;
        this.autoConnecting = true;
        try {
            await this.attach(device);
            if (await this.handshake(device, false)) {
                console.log(`HID: connected to ${device.productName}`);
            } else {
                console.log(`HID: ${device.productName} is connected, Custom Control Map is not running on it`);
            }
        } catch (error) {
            console.error(`HID: could not connect to ${device.productName}`, error);
        } finally {
            this.autoConnecting = false;
            this.updateCallback();
        }
    }

    // Opens the device and takes its model from it, as a connect from the device picker does.
    private async attach(device: HIDDevice): Promise<void> {
        if (!device.opened) await device.open();
        this.device = device;
        this.deviceDesc = undefined;
        // The map is for the device that is connected: its model decides what is offered.
        const model = modelFromProductName(device.productName);
        if (model !== undefined) {
            deviceModel.set(model);
            deviceModelLocked.set(true);
        }
    }

    private dropDevice(): void {
        this.device = undefined;
        this.deviceDesc = undefined;
        deviceModelLocked.set(false);
        // A popup that is up keeps its message (and stays closable); the status dot goes offline.
        if (this.editorStateViewer) this.updateCallback();
        else this.updateEditorState(EditorState.DISCONNECTED);
    }

    // Checks that Custom Control Map runs on the device and reads its descriptor. `show` walks the
    // status popup through it, as an import or upload does; without it only the status dot changes.
    private async handshake(device: HIDDevice, show: boolean): Promise<boolean> {
        if (show) this.updateEditorState(EditorState.CHECKING_IN_APP);
        let inApp = false;
        try {
            inApp = await this.checkDeviceInAPP(device);
        } catch (error) {
            console.error("HID: no answer from the device", error);
        }
        if (!inApp) {
            if (show) this.updateEditorState(EditorState.DEVICE_NOT_IN_APP);
            console.log("Device is not in Custom Control Map APP");
            return false;
        }

        // TODO Check if version is supported
        if (show) this.updateEditorState(EditorState.FETCHING_DEVICE_DESCRIPTOR);
        try {
            this.deviceDesc = await this.getDeviceDescriptor(device);
        } catch (error) {
            this.deviceDesc = undefined;
            console.error("HID: could not read the device descriptor", error);
        }
        if (this.deviceDesc === undefined) {
            if (show) this.updateEditorState(EditorState.FETCHING_DEVICE_DESCRIPTOR_ERROR);
            console.log("Failed to get device descriptor");
            return false;
        }
        console.log("Device Descriptor fetched");
        console.log(this.deviceDesc);

        // Without the popup, say it is connected unless the popup is up with something else.
        if (!show && !this.editorStateViewer) {
            this.editorState = EditorState.CONNECTED;
            this.updateCallback();
        }
        return true;
    }

    // Before an import or upload: the device connected already, by hand or by itself, or one the
    // browser allowed before, or else the one picked in the browser's device picker.
    async connect() : Promise<boolean> {
        // Check if HID is supported
        if (!("hid" in navigator)) {
            this.updateEditorState(EditorState.BROWSER_NOT_SUPPORTED);
            console.log("HID is not supported");
            return false;
        }
        this.watchDevices();

        if (this.device !== undefined && this.device.opened) {
            return this.handshake(this.device, true);
        }
        if (this.device !== undefined) {
            this.dropDevice();
        }

        let device: HIDDevice | undefined = undefined;
        try {
            device = pickMystrix(await navigator.hid.getDevices());
        } catch (error) {
            console.error("HID: could not list the allowed devices", error);
        }

        if (device === undefined) {
            try {
                this.updateEditorState(EditorState.USER_SELECTING_DEVICE);
                device = pickMystrix(await navigator.hid.requestDevice({ filters: MYSTRIX_FILTERS }));
            } catch (error) {
                console.log("No device was selected.");
            }
        }

        if (device === undefined) {
            this.updateEditorState(EditorState.NO_DEVICE_SELECTED);
            console.log("No device was selected.");
            return false;
        }

        console.log(`HID: ${device.productName}`);
        await this.attach(device);
        return this.handshake(device, true);
    }

    getDevice(): Promise<HIDDevice | undefined> {
        return new Promise(async (resolve, reject) => {
            try {
                const [device] = await navigator.hid.requestDevice({ filters: MYSTRIX_FILTERS });
                resolve(device);
            } catch (error) {
                reject(error);
            }
        });
    }
    
    async getDeviceDescriptor(device: HIDDevice)
    {   
        console.log("Fetching Device Descriptor");

        var command = new Uint8Array([HIDCommand.DEVICE_DESCRIPTOR]);

        var data = await this.requestReportToDevice(device, command);

        console.log(data);
        
        if(data === undefined) {  return undefined; }
        if(data[0] !== HIDCommand.DEVICE_DESCRIPTOR + HIDResponse) { return undefined; }

        var deviceDesc: DeviceDescriptor = {
            uadVersion: [data[1], data[2]],
            vendorId: (data[3] << 16) | (data[4] << 8) | data[5],
            deviceId: (data[6] << 16) | (data[7] << 8) | data[8],
            xSize: data[9],
            ySize: data[10],
            maxLayers: data[11],
            maxUADSize: (data[12] << 24) | (data[13] << 16) | (data[14] << 8) | data[15],
            maxHIDPayloadSize: data[16],
        }

        return deviceDesc;
    }

    async getDeviceUADStatus(device: HIDDevice)
    {   
        console.log("Fetching Device Descriptor");

        var command = new Uint8Array([HIDCommand.UAD_STATUS]);

        var data = await this.requestReportToDevice(device, command);

        console.log(data);
        
        if(data === undefined) { return undefined; }
        if(data[0] !== HIDCommand.UAD_STATUS +  HIDResponse) { return undefined; }

        var deviceUADStatus : UADStatus = {
            loaded: data[1] === 1,
            uadSize: (data[2] << 24) | (data[3] << 16) | (data[4] << 8) | data[5],
            layerCount: data[6],
            layerEnabled: data[7] << 8 | data[8],
            layerPassthrough: data[9] << 8 | data[10]
        }

        return deviceUADStatus;
    }

    async getDeviceUADData(device: HIDDevice, section: number)
    {   
        console.log("Fetching Device Descriptor");

        var command = new Uint8Array([HIDCommand.UAD_DATA, (section >> 8) & 0xFF, section & 0xFF]);

        var data = await this.requestReportToDevice(device, command);

        console.log(data);
        
        if(data === undefined) {return undefined;}
        if(data[0] !== HIDCommand.UAD_DATA + HIDResponse) {return undefined;}

        var deviceUADData = {
            section: data[1] << 8 | data[2],
            size: data[3],
            data: data.slice(4, 4 + data[3])
        }

        if(deviceUADData.section !== section) {return undefined;}

        return deviceUADData;
    }

    async uploadToDevice() {
        try
        {
            console.log("Upload to Device")

            if (await this.connect() === false) {
                console.log("Device is not connected");
                return;
            }

            // Generate UAD
            this.updateEditorState(EditorState.GENERATING_UAD);
            let uad = undefined
            try {
                uad = this.generateUAD();
            } catch (error) {
                this.errorMessage = "Failed to generate map: " + error.message;
                this.updateEditorState(EditorState.GENERATING_UAD_ERROR);
                console.error(this.errorMessage);
                return;
            }

            // Firmware reads one major version of the map format only.
            const version = this.deviceDesc?.uadVersion;
            if (version !== undefined && version[0] !== UAD_VERSION) {
                this.errorMessage = get(t)('editor.firmware_mismatch', { version: `${version[0]}.${version[1]}` });
                this.updateEditorState(EditorState.UPLOAD_ERROR);
                return;
            }

            let uad_encoded = cbor.encode(uad);

            if (this.deviceDesc !== undefined && uad_encoded.length > this.deviceDesc.maxUADSize) {
                this.errorMessage = `Generated map is too large for the device (${uad_encoded.length} > ${this.deviceDesc.maxUADSize} bytes)`;
                this.updateEditorState(EditorState.SENDING_NEW_UAD_META_ERROR);
                throw new Error(this.errorMessage);
            }
            

            // Tell device to expect new UAD
            this.updateEditorState(EditorState.SENDING_NEW_UAD_META);
            var command = new Uint8Array([
                HIDCommand.UAD_STATUS | HIDWrite, 
                0, 
                (uad_encoded.length >> 24) & 0xFF, 
                (uad_encoded.length >> 16) & 0xFF, 
                (uad_encoded.length >> 8) & 0xFF,  
                uad_encoded.length & 0xFF
            ]);

            console.log("Command");
            console.log(command);

            var reponse = await this.requestReportToDevice(this.device, command);

            if(reponse[0] !== HIDCommand.ACK || reponse[1] !== HIDCommand.UAD_STATUS + HIDResponse) {
                if (reponse[0] === HIDCommand.ERR && reponse[1] === (HIDCommand.UAD_STATUS | HIDWrite) && reponse[2] === 3 && this.deviceDesc !== undefined) {
                    this.errorMessage = `Generated map is too large for the device (${uad_encoded.length} > ${this.deviceDesc.maxUADSize} bytes)`;
                } else {
                    this.errorMessage = "Failed to send map metadata to device";
                }
                this.updateEditorState(EditorState.SENDING_NEW_UAD_META_ERROR);
                throw new Error(this.errorMessage);
                return;
            }

            // Send UAD Data
            this.deviceTransferProgress = 0;
            this.updateEditorState(EditorState.UPLOADING_TO_DEVICE);
            const totalSections = Math.ceil(uad_encoded.length / this.deviceDesc.maxHIDPayloadSize);
            for (let section = 0; section < totalSections; section++) {
                const start = section * this.deviceDesc.maxHIDPayloadSize;
                const end = Math.min(uad_encoded.length, (section + 1) * this.deviceDesc.maxHIDPayloadSize);
                const data = uad_encoded.slice(start, end);
                var command = new Uint8Array([HIDCommand.UAD_DATA | HIDWrite, (section >> 8) & 0xFF, section & 0xFF, data.length].concat(Array.from(data)));

                var reponse = await this.requestReportToDevice(this.device, command);

                if(reponse[0] === HIDCommand.ACK && reponse[1] === HIDCommand.UAD_DATA + HIDResponse && reponse[2] === (section & 0xFF)) {
                    this.deviceTransferProgress = (section + 1) / totalSections;
                    this.updateCallback();
                    console.log(`Sent map data section ${section + 1} / ${totalSections}`);
                    continue;
                } else {
                    this.errorMessage = `Failed to send map payload section ${section + 1} / ${totalSections}`;
                    this.updateEditorState(EditorState.UPLOAD_ERROR);
                    console.log(`Failed to send map data section ${section + 1} / ${totalSections}`);
                    throw new Error(this.errorMessage);
                }
            }

            // Tell device to save UAD
            this.updateEditorState(EditorState.DEVICE_SAVING_UAD);
            var command = new Uint8Array([HIDCommand.UAD_SAVE | HIDWrite]);

            var reponse = await this.requestReportToDevice(this.device, command);

            if(reponse[0] !== HIDCommand.ACK || reponse[1] !== HIDCommand.UAD_SAVE + HIDWrite) {
                if (reponse[0] === HIDCommand.ERR && reponse[1] === (HIDCommand.UAD_SAVE | HIDWrite)) {
                    this.errorMessage = `Device failed to save map (error code ${reponse[2]})`;
                } else {
                    this.errorMessage = "Device failed to save map";
                }
                this.updateEditorState(EditorState.DEVICE_SAVING_UAD_ERROR);
                throw new Error(this.errorMessage);
                return;
            }

            console.log("Map saved successfully");

            // Tell device to load UAD
            this.updateEditorState(EditorState.DEVICE_LOADING_UAD);
            var command = new Uint8Array([HIDCommand.UAD_LOAD | HIDWrite]);

            var reponse = await this.requestReportToDevice(this.device, command);

            if(reponse[0] !== HIDCommand.ACK || reponse[1] !== HIDCommand.UAD_LOAD + HIDWrite) {
                if (reponse[0] === HIDCommand.ERR && reponse[1] === (HIDCommand.UAD_LOAD | HIDWrite)) {
                    this.errorMessage = `Device failed to load map (error code ${reponse[2]})`;
                } else {
                    this.errorMessage = "Device failed to load map";
                }
                this.updateEditorState(EditorState.DEVICE_LOADING_UAD_ERROR);
                throw new Error(this.errorMessage);
                return;
            }

            this.updateEditorState(EditorState.UPLOAD_TO_DEVICE_COMPLETED);
            console.log("Device map loaded successfully");
        } catch (error) {
            if (error instanceof Error && (!this.errorMessage || this.errorMessage === "Unknown Error")) {
                this.errorMessage = error.message;
            }
            this.updateEditorState(EditorState.UPLOAD_ERROR);
            console.error(error);
        }
    }

    async importFromDevice() {
        try {
            console.log("Import From Device")
            
            if (await this.connect() === false) {
                console.log("Device is not connected");
                return;
            }

            this.updateEditorState(EditorState.IMPORTING_FROM_DEVICE);
            let deviceUADStatus = await this.getDeviceUADStatus(this.device);
            
            if (deviceUADStatus === undefined) {
                this.updateEditorState(EditorState.FETCHING_UAD_STATUS_ERROR);
                console.log("Failed to get device map status");
                // alert("Failed to get device UAD Status");
                return;
            } else {
                console.log("Device map status fetched");
                console.log(deviceUADStatus);
            }

            if(!deviceUADStatus.loaded) {
                // alert("Device does not have a control map loaded");
                this.updateEditorState(EditorState.DEVICE_UAD_NOT_LOADED);
                console.log("Device map is not loaded");
                return;
            }

            const uad_encoded = new Uint8Array(deviceUADStatus?.uadSize);

            const totalSections = Math.ceil(deviceUADStatus?.uadSize / this.deviceDesc.maxHIDPayloadSize);
            
            this.deviceTransferProgress = 0;
            this.updateEditorState(EditorState.IMPORTING_FROM_DEVICE);
            for (let section = 0; section < totalSections; section++) {
                const deviceUADData = await this.getDeviceUADData(this.device, section);

                if (deviceUADData === undefined) {
                    this.updateEditorState(EditorState.IMPORT_ERROR);
                    console.log(`Failed to get device map data section ${section + 1} / ${totalSections}`);
                    return;
                } else {
                    this.deviceTransferProgress = (section + 1) / totalSections;
                    this.updateCallback();
                    console.log(`Device map data fetched for section ${section + 1} / ${totalSections}`);
                }

                if (deviceUADData.section === section) {
                    // Ensure data is a Uint8Array and add it to the correct position in uad_encoded
                    const data = new Uint8Array(deviceUADData.data); // Convert to Uint8Array if needed
                    const start = section * this.deviceDesc.maxHIDPayloadSize;
                    uad_encoded.set(data, start);
                }
                else
                {
                    this.updateEditorState(EditorState.IMPORT_ERROR);
                    console.log(`Failed to get device map data section ${section + 1} / ${totalSections}`);
                    return;
                }

            }
            var uad = cbor.decode(uad_encoded);
            
            this.updateEditorState(EditorState.PARSING_UAD);
            try {
                this.loadUAD(uad);
            } catch (error) {
                this.errorMessage = "Failed to parse map: " + error.message;
                this.updateEditorState(EditorState.PARSING_UAD_ERROR);
                console.error(this.errorMessage);
                return;
            }

            function getLeftMostBitPosition(value) {
                let position = -1;
                while (value > 0) {
                    position++;
                    value >>= 1; // Right shift the value
                }
                return position;
            }

            var layer = getLeftMostBitPosition(deviceUADStatus.layerEnabled);
            this.selectLayer(layer);

            this.updateEditorState(EditorState.IMPORT_FROM_DEVICE_COMPLETED);
            console.log("Import Completed");
        } catch (error) {
            this.updateEditorState(EditorState.IMPORT_ERROR);
            console.error(error);
        }
    }
}
