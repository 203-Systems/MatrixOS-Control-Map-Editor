<script lang="ts">
    import Mystrix from "../components/Devices/Mystrix.svelte";
    import Sidebar from "../components/Sidebar.svelte";
    import Popup from "../components/common/Popup.svelte";
    import MpeZonesPopup from "../components/MpeZonesPopup.svelte";
    import DropDown from "../components/common/DropDown.svelte";

    import LayerSelector from "../components/LayerSelector.svelte";
    import { Editor, EditorState} from "$lib/editor/Editor";
    import type { KeyID } from "$lib/types/KeyID";
    import type { ControlModule, Rect } from "$lib/modules/Module";

    import { DocumentImport, DocumentExport, Upload, Download, Settings, Locked, SplitScreen } from "carbon-icons-svelte";
    import { onDestroy, onMount } from "svelte";

    import {t, locale, locales} from "$lib/translations";

    import {browser} from "$app/environment";
    import {copyControlToClipboard, pasteControlFromClipboard} from "$lib/utils/clipboard";
    import { DEVICE_MODELS, deviceModel, deviceModelLocked, hasTouch } from "$lib/editor/DeviceModel";
    import { mpeZones, mpeZonesInUse } from "$lib/editor/MpeZones";
    import { geometryEdit, cancelGeometryEdit, commitGeometryEdit, nudgeGeometryDraft } from "$lib/editor/GeometryEdit";

    let updateCount: number = 0; //Cause all components to update
    let renderTick: number = 0;  // Redraws the keys after an edit in the inspector
    let selectedKey: KeyID = undefined;
    let selectedRegion: Rect | undefined = undefined;
    let selectedModule: ControlModule | undefined = undefined;
    let editorBackend = new Editor(update)

    let editorState:EditorState = EditorState.DISCONNECTED;
    let editorStateViewer:boolean = false;
    let editorStateViewerCloseable:boolean = true;
    let editorStateViewerShowError:boolean = false;
    let deviceTransferProgress:number = 0;
    let errorMessage:string = "Unknown Error";
    let connected = false;
    let layer = 0;
    let layerCount = 1;

    let showSetting:boolean = false;
    let showMpeZones = false;

    let settings = {
        language: "en"
    };

    let settings_loaded = false;

    $: if (browser && settings_loaded) {
        localStorage.setItem("settings", JSON.stringify(settings));
    }

    function update(): void {
        updateCount += 1;
        editorState = editorBackend.editorState;
        editorStateViewer = editorBackend.editorStateViewer;
        editorStateViewerCloseable = editorBackend.editorStateViewerCloseable;
        editorStateViewerShowError = editorBackend.editorStateViewerShowError;
        deviceTransferProgress = editorBackend.deviceTransferProgress;
        errorMessage = editorBackend.errorMessage;
        connected = editorBackend.isConnected();
        layer = editorBackend.getSelectedLayer();
        layerCount = editorBackend.getLayerCount();
    }

    $: editorBackend.editorStateViewer = editorStateViewer;

    $: {
        selectedKey; // Mentioning selectedKey in here makes this reactive function run on every change of it

        update();
    }

    // A module selected on another layer, or deleted, is no longer selected.
    $: if (selectedModule && (updateCount, !editorBackend.getModules().includes(selectedModule))) {
        selectedModule = undefined;
    }

    // The MPE zones the map plays in, after any change to the map, the inspector or the zones.
    $: {
        updateCount;
        renderTick;
        mpeZonesInUse.set(editorBackend.mpeZonesInUse($mpeZones));
    }

    // Moving or resizing ends when the control is no longer the selected one (another selection, another layer).
    $: if ($geometryEdit && $geometryEdit.module !== selectedModule) cancelGeometryEdit();

    function clearSelection() {
        selectedKey = undefined;
        selectedRegion = undefined;
        selectedModule = undefined;
    }

    function typingInField(event: KeyboardEvent): boolean {
        const target = event.target as HTMLElement | null;
        return !!target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
    }

    function handleKeyDown(event: KeyboardEvent) {
        if (typingInField(event)) return;

        // While a control is moved or resized: Enter keeps it, Esc puts it back, arrows move it.
        if ($geometryEdit) {
            const arrows: { [key: string]: [number, number] } = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
            if (event.key === "Enter") commitGeometryEdit(editorBackend);
            else if (event.key === "Escape") cancelGeometryEdit();
            else if (arrows[event.key]) nudgeGeometryDraft(editorBackend, ...arrows[event.key]);
            else return;
            event.preventDefault();
            return;
        }

        if (event.key === "Escape") {
            clearSelection();
            return;
        }

        const isMacOS = navigator.platform.toUpperCase().includes('MAC');
        const modifier = isMacOS ? event.metaKey : event.ctrlKey;
        if (!modifier) return;

        // Copy the selected control; paste it onto an empty key, or over the selected control.
        if (event.key === 'c' && selectedModule) {
            copyControlToClipboard(editorBackend.copyModule(selectedModule));
            event.preventDefault();
        } else if (event.key === 'v' && (selectedModule || Array.isArray(selectedKey))) {
            const copied = pasteControlFromClipboard();
            if (copied) {
                const key = selectedKey as [number, number];
                const at: [number, number] = selectedModule ? [selectedModule.rect.x, selectedModule.rect.y] : [key[0], key[1]];
                const pasted = editorBackend.pasteModule(copied, at, selectedModule);
                if (pasted) {
                    selectedKey = undefined;
                    selectedRegion = undefined;
                    selectedModule = pasted;
                }
            }
            event.preventDefault();
        }
    }

    let editorStatePopupTitle: string | undefined = undefined;

    function run(title: string, task: () => void) {
        editorStatePopupTitle = title;
        task();
    }

    $: editorStatePopupDesc = {
        [EditorState.DISCONNECTED]: $t('editor_state.disconnected'),
        [EditorState.CONNECTED]: $t('editor_state.connected'),

        [EditorState.USER_SELECTING_DEVICE]: $t('editor_state.user_selecting_device'),
        [EditorState.CHECKING_IN_APP]: $t('editor_state.checking_in_app'),
        [EditorState.FETCHING_DEVICE_DESCRIPTOR]: $t('editor_state.fetching_device_descriptor'),
        [EditorState.FETCHING_UAD_STATUS]: $t('editor_state.fetching_uad_status'),
        [EditorState.SENDING_NEW_UAD_META]: $t('editor_state.sending_new_uad_meta'),
        [EditorState.IMPORTING_FROM_DEVICE]: $t('editor_state.importing_from_device'),
        [EditorState.UPLOADING_TO_DEVICE]: $t('editor_state.uploading_to_device'),
        [EditorState.DEVICE_SAVING_UAD]: $t('editor_state.device_saving_uad'),
        [EditorState.DEVICE_LOADING_UAD]: $t('editor_state.device_loading_uad'),

        [EditorState.UADA_EXPORT_COMPLETED]: $t('editor_state.uada_exported_completed'),
        [EditorState.UPLOAD_TO_DEVICE_COMPLETED]: $t('editor_state.upload_to_device_completed'),
        [EditorState.IMPORT_FROM_DEVICE_COMPLETED]: $t('editor_state.import_from_device_completed'),

        [EditorState.GENERATING_UAD]: $t('editor_state.generating_uad'),
        [EditorState.PARSING_UAD]: $t('editor_state.parsing_uad'),

        [EditorState.BROWSER_NOT_SUPPORTED]: $t('editor_state.browser_not_supported'),
        [EditorState.NO_DEVICE_SELECTED]: $t('editor_state.no_device_selected'),
        [EditorState.DEVICE_NOT_IN_APP]: $t('editor_state.device_not_in_app'),
        [EditorState.FETCHING_DEVICE_DESCRIPTOR_ERROR]: $t('editor_state.fetching_device_descriptor_error'),
        [EditorState.FETCHING_UAD_STATUS_ERROR]: $t('editor_state.fetching_uad_status_error'),
        [EditorState.DEVICE_UAD_NOT_LOADED]: $t('editor_state.device_uad_not_loaded'),
        [EditorState.SENDING_NEW_UAD_META_ERROR]: $t('editor_state.sending_new_uad_meta_error'),
        [EditorState.IMPORT_ERROR]: $t('editor_state.import_error'),
        [EditorState.UPLOAD_ERROR]: $t('editor_state.upload_error'),
        [EditorState.DEVICE_SAVING_UAD_ERROR]: $t('editor_state.device_saving_uad_error'),
        [EditorState.DEVICE_LOADING_UAD_ERROR]: $t('editor_state.device_loading_uad_error'),

        [EditorState.GENERATING_UAD_ERROR]: $t('editor_state.generating_uad_error'),
        [EditorState.PARSING_UAD_ERROR]: $t('editor_state.parsing_uad_error'),
    };

    // Status dot in the top bar, like the toolkit's.
    function statusOf(state: EditorState, isConnected: boolean): "live" | "loading" | "error" | "offline" {
        if (state >= EditorState.BROWSER_NOT_SUPPORTED) return "error";
        if ((state >= EditorState.USER_SELECTING_DEVICE && state <= EditorState.DEVICE_LOADING_UAD) ||
            state === EditorState.GENERATING_UAD || state === EditorState.PARSING_UAD) return "loading";
        return isConnected ? "live" : "offline";
    }

    $: status = statusOf(editorState, connected);
    $: statusText = {
        live: $t('editor.status_connected'),
        loading: $t('editor.status_busy'),
        error: $t('editor.status_error'),
        offline: $t('editor.status_offline'),
    }[status];

    $: showProgress = editorState == EditorState.UPLOADING_TO_DEVICE || editorState == EditorState.IMPORTING_FROM_DEVICE;

    // A finished upload closes itself after a few seconds: next to the close button a ring runs down,
    // the seconds left in it.
    const AUTO_CLOSE_MS = 3000;
    let autoCloseTimer: ReturnType<typeof setTimeout> | undefined;
    let autoCloseTick: ReturnType<typeof setInterval> | undefined;
    let secondsLeft = 0;
    $: autoClosing = editorStateViewer && editorState == EditorState.UPLOAD_TO_DEVICE_COMPLETED;
    $: armAutoClose(autoClosing);
    function stopAutoClose() {
        clearTimeout(autoCloseTimer);
        clearInterval(autoCloseTick);
        autoCloseTimer = autoCloseTick = undefined;
    }
    function armAutoClose(on: boolean) {
        stopAutoClose();
        if (!on) return;
        const deadline = Date.now() + AUTO_CLOSE_MS;
        secondsLeft = Math.ceil(AUTO_CLOSE_MS / 1000);
        autoCloseTick = setInterval(() => (secondsLeft = Math.max(1, Math.ceil((deadline - Date.now()) / 1000))), 100);
        autoCloseTimer = setTimeout(() => (editorStateViewer = false), AUTO_CLOSE_MS);
    }
    onDestroy(stopAutoClose);

    onMount(async () => {
        if (browser && localStorage.getItem("settings") != null) {
            settings = JSON.parse(localStorage.getItem("settings"));
        }

        document.addEventListener('contextmenu', function(e) {
            e.preventDefault();
        }, false);

        settings_loaded = true;
        update();

        // Connect a Mystrix this browser already allowed, now and whenever it is plugged in.
        editorBackend.watchDevices();
    })
</script>

<svelte:head>
    <title>Matrix OS Control Map Editor</title>
</svelte:head>

<svelte:window on:keydown={handleKeyDown}></svelte:window>

<main>
    <header class="top-bar">
        <div class="brand" title={__BUILD_STRING__}>
            <img src="203dark.svg" alt="203 Systems" class="brand-logo" />
            <span class="brand-title">Matrix OS <span class="brand-subtitle">{$t('editor.subtitle')}</span></span>
            <span class="divider"></span>
            <span class="status status-{status}">
                <span class="status-dot"></span>
                {statusText}
            </span>
        </div>

        <nav class="actions">
            {#if $hasTouch}
                <!-- The map's MPE zones: only a touch surface plays MPE -->
                <button class="btn" title={$t('editor.mpe_zones')} on:click={() => showMpeZones = true}>
                    <SplitScreen size={16} />
                    <span class="label">{$t('editor.mpe_zones')}</span>
                </button>
                <span class="divider"></span>
            {/if}
            <button class="btn" title={$t('editor.import_from_file')} on:click={() => run($t('editor.import_from_file'), () => editorBackend.importUADA())}>
                <DocumentImport size={16} />
                <span class="label">{$t('editor.import_from_file')}</span>
            </button>
            <button class="btn" title={$t('editor.export_to_file')} on:click={() => run($t('editor.export_to_file'), () => editorBackend.exportUADA())}>
                <DocumentExport size={16} />
                <span class="label">{$t('editor.export_to_file')}</span>
            </button>
            <span class="divider"></span>
            <button class="btn" title={$t('editor.import_from_device')} on:click={() => run($t('editor.import_from_device'), () => editorBackend.importFromDevice())}>
                <Download size={16} />
                <span class="label">{$t('editor.import_from_device')}</span>
            </button>
            <button class="btn btn-primary" title={$t('editor.upload_to_device')} on:click={() => run($t('editor.upload_to_device'), () => editorBackend.uploadToDevice())}>
                <Upload size={16} />
                <span class="label">{$t('editor.upload_to_device')}</span>
            </button>
            <button class="btn btn-icon btn-ghost" title={$t('editor.settings')} on:click={() => showSetting = true}>
                <Settings size={16} />
            </button>
        </nav>
    </header>

    <div class="body">
        <section class="workspace" on:pointerdown|self={clearSelection}>
            <div class="canvas-area" on:pointerdown|self={() => $geometryEdit ? cancelGeometryEdit() : clearSelection()}>
                <div class="stage">
                    <Mystrix
                        bind:updateCount
                        bind:renderTick
                        bind:selectedKey
                        bind:selectedRegion
                        bind:selectedModule
                        bind:editorBackend
                    />
                </div>
            </div>

            <div class="layer-bar">
                <div class="layer-bar-inner">
                    <LayerSelector
                        bind:updateCount
                        bind:editorBackend
                    />
                </div>
            </div>
        </section>

        <aside class="inspector-panel">
            <Sidebar
                bind:updateCount
                bind:selectedKey
                bind:selectedRegion
                bind:selectedModule
                bind:editorBackend
                on:edited={() => renderTick++}
            />
        </aside>
    </div>

    <Popup title={editorStatePopupTitle} bind:show={editorStateViewer} bind:closeable={editorStateViewerCloseable}>
        <div class="editor-state-popup">
            <div class="popup-status-row">
                <span class="status-dot status-{status}"></span>
                <span class="popup-status">{editorStatePopupDesc[editorState] ?? ""}</span>
            </div>
            {#if showProgress}
                <div class="progress-wrap">
                    <div class="progress-track">
                        <div class="progress-fill" style="width: {Math.round(deviceTransferProgress * 100)}%"></div>
                    </div>
                    <span class="progress-label">{Math.round(deviceTransferProgress * 100)}%</span>
                </div>
            {/if}
            {#if editorStateViewerShowError}
                <div class="popup-error">
                    <span class="popup-error-message">{errorMessage}</span>
                </div>
            {/if}
            <div class="popup-buttons">
                {#if autoClosing}
                    <span class="auto-close" aria-hidden="true">
                        <svg viewBox="0 0 28 28">
                            <circle class="auto-close-track" cx="14" cy="14" r="12" />
                            <circle class="auto-close-left" cx="14" cy="14" r="12" style="animation-duration: {AUTO_CLOSE_MS}ms" />
                        </svg>
                        <span class="auto-close-seconds">{secondsLeft}</span>
                    </span>
                {/if}
                <button class="btn" on:click={() => {editorStateViewerCloseable && (editorStateViewer = false)}} style="visibility: {editorStateViewerCloseable ? 'visible' : 'hidden'}">{$t('editor.close')}</button>
            </div>
        </div>
    </Popup>

    <MpeZonesPopup bind:show={showMpeZones} />

    <Popup title={$t("editor.settings")} bind:show={showSetting}>
        <div class="settings-popup">
            <div class="setting-row">
                <span>{$t("editor.device_model")}</span>
                {#if $deviceModelLocked}
                    <span class="model-locked" title={$t('editor.device_model_locked')}>
                        <Locked size={16} />{$deviceModel}
                    </span>
                {:else}
                    <div class="segmented model-picker" role="radiogroup" aria-label={$t('editor.device_model')}>
                        {#each DEVICE_MODELS as model}
                            <button class:active={$deviceModel === model} role="radio" aria-checked={$deviceModel === model}
                                    on:click={() => deviceModel.set(model)}>{model}</button>
                        {/each}
                    </div>
                {/if}
            </div>
            <span class="setting-note">{$t($deviceModelLocked ? 'editor.device_model_locked' : 'editor.device_model_hint')}</span>
            <div class="setting-row">
                <span>{$t("setting.language")}</span>
                <DropDown
                    options={new Map($locales.map(key => [key, `lang.${key}`]))}
                    bind:value={settings.language}
                    on:changed={(e) => {
                        $locale = e.detail.option;
                        settings.language = e.detail.option;
                    }}
                />
            </div>
            <span class="build-string">{__BUILD_STRING__}</span>
            <div class="popup-buttons">
                <button class="btn" on:click={() => showSetting = false}>{$t('editor.close')}</button>
            </div>
        </div>
    </Popup>
</main>

<style lang="scss">
    main {
        height: 100vh;
        display: grid;
        grid-template-rows: 44px 1fr;
        background: var(--bg-0);
    }

    /* ---- Top bar, like the toolkit's ---- */

    .top-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 0 10px 0 16px;
        background: var(--bg-0);
        border-bottom: 1px solid var(--border);
        min-width: 0;
    }

    .brand {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
        white-space: nowrap;
    }

    .brand-logo {
        height: 15px;
    }

    .brand-title {
        font-weight: 600;
        font-size: 0.86rem;
        color: var(--text-strong);
        letter-spacing: 0.01em;
    }

    .brand-subtitle {
        margin-left: 4px;
        font-weight: 600;
    }

    .divider {
        width: 1px;
        height: 14px;
        background: var(--border-strong);
        flex-shrink: 0;
    }

    .actions {
        display: flex;
        align-items: center;
        gap: 6px;
    }

    .status {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        font-size: 0.72rem;
        color: var(--muted);
    }

    .status-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: rgba(212, 212, 216, 0.4);
        flex-shrink: 0;
    }

    .status-live .status-dot, .status-dot.status-live {
        background: var(--ok);
    }

    .status-loading .status-dot, .status-dot.status-loading {
        background: var(--warn);
        animation: pulse 1.1s ease-in-out infinite;
    }

    .status-error .status-dot, .status-dot.status-error {
        background: var(--danger);
    }

    @keyframes pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.35; }
    }

    /* ---- Body ---- */

    .body {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 380px;
        min-height: 0;
    }

    /* The device in the middle, the layers in a bar along the bottom */
    .workspace {
        min-height: 0;
        display: flex;
        flex-direction: column;
        background: var(--bg-1);
    }

    .canvas-area {
        flex: 1;
        min-height: 0;
        overflow: auto;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 28px 24px;
    }

    .stage {
        width: min(672px, 100%, calc(100vh - 190px));
        min-width: 280px;
        flex-shrink: 0;
    }

    .layer-bar {
        flex-shrink: 0;
        display: flex;
        justify-content: center;
        padding: 8px 16px;
        border-top: 1px solid var(--border);
        background: var(--panel);
    }

    .layer-bar-inner {
        width: min(672px, 100%);
    }

    .model-picker {
        width: 250px;

        button {
            font-size: 0.74rem;
            white-space: nowrap;
        }
    }

    .setting-note {
        margin-top: -8px;
        font-size: 0.72rem;
        line-height: 1.5;
        color: var(--muted);
    }

    .model-locked {
        height: 28px;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        color: var(--text-strong);
        font-family: var(--mono);
        font-size: 0.78rem;

        :global(svg) {
            width: 12px;
            height: 12px;
        }
    }

    .inspector-panel {
        min-height: 0;
        background: var(--panel);
        border-left: 1px solid var(--border);
        display: flex;
        flex-direction: column;
    }

    @media (max-width: 1280px) {
        .actions .label {
            display: none;
        }

        .actions .btn {
            width: 28px;
            padding: 0;
        }
    }

    @media (max-width: 860px) {
        :global(body) {
            overflow: auto;
        }

        main {
            height: auto;
            min-height: 100vh;
        }

        .brand-subtitle {
            display: none;
        }

        .body {
            grid-template-columns: 1fr;
        }

        .inspector-panel {
            border-left: none;
            border-top: 1px solid var(--border);
        }

        .stage {
            width: min(672px, 100%);
        }
    }

    /* ---- Popups ---- */

    .editor-state-popup {
        width: 460px;
        max-width: 80vw;
        display: flex;
        flex-direction: column;
        gap: 16px;
        margin-top: 12px;
    }

    .popup-status-row {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .popup-status {
        font-size: 0.95rem;
        line-height: 1.45;
        color: var(--text);
    }

    .progress-wrap {
        display: flex;
        align-items: center;
        gap: 12px;
    }

    .progress-track {
        flex: 1;
        height: 4px;
        border-radius: 0;
        background: rgba(255, 255, 255, 0.07);
        overflow: hidden;
    }

    .progress-fill {
        height: 100%;
        background: var(--text-strong);
        transition: width 0.2s ease;
    }

    /* Next to the close button: how long until it closes by itself. */
    .auto-close {
        position: relative;
        width: 28px;
        height: 28px;
        display: inline-flex;
        align-items: center;
        justify-content: center;

        svg {
            position: absolute;
            inset: 0;
            transform: rotate(-90deg); /* Runs down from the top */
        }

        circle {
            fill: none;
            stroke-width: 2.5;
        }
    }

    .auto-close-track {
        stroke: rgba(255, 255, 255, 0.1);
    }

    .auto-close-left {
        stroke: var(--text-strong);
        stroke-linecap: round;
        stroke-dasharray: 75.4; /* 2πr */
        animation: run-down linear forwards;
    }

    .auto-close-seconds {
        font-family: var(--mono);
        font-size: 0.78rem;
        color: var(--text-strong);
    }

    @keyframes run-down {
        from { stroke-dashoffset: 0; }
        to { stroke-dashoffset: 75.4; }
    }

    .progress-label {
        font-family: var(--mono);
        font-size: 0.78rem;
        color: var(--muted);
        min-width: 3em;
        text-align: right;
    }

    .popup-error {
        padding: 12px 14px;
        border-radius: var(--radius);
        border: 1px solid rgba(255, 107, 107, 0.35);
        background: var(--danger-soft);
    }

    .popup-error-message {
        font-size: 0.84rem;
        line-height: 1.5;
        color: #ffc9c9;
        overflow-wrap: break-word;
        white-space: pre-wrap;
    }

    .popup-buttons {
        display: flex;
        justify-content: flex-end;
        align-items: center;
        gap: 10px;
    }

    .settings-popup {
        width: 420px;
        max-width: 80vw;
        display: flex;
        flex-direction: column;
        gap: 14px;
        margin-top: 12px;

        .setting-row {
            padding: 0;
        }
    }

    .build-string {
        font-family: var(--mono);
        font-size: 0.68rem;
        color: var(--muted);
    }
</style>
