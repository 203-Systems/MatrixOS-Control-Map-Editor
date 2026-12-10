<script lang="ts">
    import { Add, TrashCan, Information, Close } from "carbon-icons-svelte";
    import { createEventDispatcher } from 'svelte';
    import type { KeyID } from "$lib/types/KeyID";
    import type { Editor } from "$lib/editor/Editor";
    import type { ControlModule, ControlModuleClass, Rect } from "$lib/modules/Module";
    import { keyControlClasses } from "$lib/modules/Module";
    import { modules as moduleRegistry } from "$lib/modules/ModuleRegistry";
    import { deviceModel, hasTouch } from "$lib/editor/DeviceModel";
    import { identity } from "$lib/utils/identity";
    import { geometryEdit, startGeometryEdit, cancelGeometryEdit, commitGeometryEdit } from "$lib/editor/GeometryEdit";

    import {t} from "$lib/translations";

    const dispatch = createEventDispatcher();

    export let updateCount: number
    export let selectedKey: KeyID;
    export let selectedRegion: Rect | undefined = undefined;
    export let selectedModule: ControlModule | undefined = undefined;
    export let editorBackend: Editor;

    let layer = 0;
    let layerModules: ControlModule[] = [];

    $: {
        updateCount;
        layer = editorBackend.getSelectedLayer();
        layerModules = editorBackend.getModules();
    }

    // Anything changed in here may change what the keys show.
    function edited() {
        setTimeout(() => {
            dispatch('edited');
            watchEdits(selectedModule);
        }, 0);
    }

    // The last control of each type the user changes is what new ones of that type start from.
    let watched: ControlModule | undefined = undefined;
    let watchedConfig = "";

    function watchEdits(module: ControlModule | undefined) {
        if (!module) {
            watched = undefined;
            return;
        }
        const config = editorBackend.configOf(module);
        if (module !== watched) {
            watched = module;
            watchedConfig = config;
        } else if (config !== watchedConfig) {
            watchedConfig = config;
            editorBackend.rememberTemplate(module);
        }
    }

    // Settings bound into the inspector invalidate selectedModule as they change.
    $: watchEdits(selectedModule), updateCount;

    function selectModule(module: ControlModule) {
        selectedKey = undefined;
        selectedRegion = undefined;
        selectedModule = module;
    }

    const moduleClasses: ControlModuleClass[] = Object.values(moduleRegistry);

    // ---- Region ----

    let regionFree = false;
    $: {
        updateCount;
        regionFree = selectedRegion !== undefined && editorBackend.regionFree(selectedRegion);
    }

    function createModule(identifier: string) {
        if (!selectedRegion) return;
        const module = editorBackend.addModule(identifier, selectedRegion);
        if (module) selectModule(module);
    }

    // Only controls that can take the region are offered on it: a note pad, a fader, an XY pad.
    $: regionModules = selectedRegion ? moduleClasses.filter((ModuleClass) => ModuleClass.fits(selectedRegion!.w, selectedRegion!.h)) : [];

    // ---- Key ----

    // What one key can be: Button, 5D key, Fader, Knob, XY pad (the last two only with a touch surface).
    $: keyClasses = keyControlClasses(moduleClasses, $hasTouch);
    // What the selected control can turn into on its own keys. On one key: what a key is offered as, and
    // what it is now even when the model would not offer it (a one key fader from a Mystrix 2 map, say).
    // Over more keys: every type, but those that are always one key are greyed out.
    $: switchOptions = SelectedClass === undefined ? [] : singleKey
        ? moduleClasses.filter((ModuleClass) => keyClasses.includes(ModuleClass) || ModuleClass === SelectedClass)
            .map((ModuleClass) => ({ ModuleClass, disabled: false }))
        : moduleClasses.map((ModuleClass) => ({
            ModuleClass,
            disabled: ModuleClass.fixedSize !== undefined || !ModuleClass.fits(moduleRect.w, moduleRect.h),
        }));
    $: showSwitcher = SelectedClass !== undefined && (singleKey ? SelectedClass.onKey === true : true);

    function keyToModule(identifier: string) {
        if (!Array.isArray(selectedKey)) return;
        const module = editorBackend.addModule(identifier, { x: selectedKey[0], y: selectedKey[1], w: 1, h: 1 });
        if (module) selectModule(module);
    }

    // ---- Control ----

    // Moving and resizing happen on the device; this shows where the control is, or would be.
    $: editing = $geometryEdit !== undefined && $geometryEdit.module === selectedModule ? $geometryEdit : undefined;

    // The control's rect as it is now; moving it bumps updateCount.
    let moduleRect: Rect = { x: 0, y: 0, w: 1, h: 1 };
    $: {
        updateCount;
        moduleRect = selectedModule ? { ...selectedModule.rect } : { x: 0, y: 0, w: 1, h: 1 };
    }
    $: singleKey = moduleRect.w === 1 && moduleRect.h === 1;
    $: shownRect = editing ? editing.rect : moduleRect;

    function deleteModule() {
        if (!selectedModule) return;
        const rect = selectedModule.rect;
        editorBackend.removeModule(selectedModule);
        selectedModule = undefined;
        // A single key goes back to being an empty key, a region to a region.
        if (rect.w === 1 && rect.h === 1) {
            selectedKey = [rect.x, rect.y];
        } else {
            selectedRegion = { ...rect };
        }
    }

    function changeKeyType(identifier: string) {
        if (!selectedModule || moduleClass(selectedModule).identifier === identifier) return;
        const replacement = editorBackend.replaceModule(selectedModule, identifier);
        if (replacement) selectModule(replacement);
    }

    function moduleClass(module: ControlModule): any {
        return module.constructor;
    }

    $: SelectedClass = selectedModule ? moduleClass(selectedModule) : undefined;
    // A one key control that needs a touch surface on a model without one.
    $: touchMissing = SelectedClass !== undefined && singleKey && SelectedClass.keyNeedsTouch && !$hasTouch;

    function clearSelection() {
        selectedKey = undefined;
        selectedRegion = undefined;
        selectedModule = undefined;
    }

    $: keySelected = Array.isArray(selectedKey);
    $: headKind = selectedModule && SelectedClass ? $t('editor.module') : selectedRegion ? $t('editor.region') : keySelected ? $t('editor.key') : $t('editor.inspector');
    $: headWhere = selectedModule ? `X${moduleRect.x} Y${moduleRect.y} · ${moduleRect.w}×${moduleRect.h}`
        : selectedRegion ? `X${selectedRegion.x} Y${selectedRegion.y} · ${selectedRegion.w}×${selectedRegion.h}`
        : keySelected && Array.isArray(selectedKey) ? `X${selectedKey[0]} Y${selectedKey[1]}` : "";
</script>

<div class="inspector" on:input={edited} on:change={edited} on:click={edited}>
    <div class="inspector-head">
        <span class="head-kind">{headKind}</span>
        <span class="head-where">{$t('editor.layer')} {layer + 1}{headWhere ? ` · ${headWhere}` : ""}</span>
        {#if headWhere}
            <button class="head-close" title="Esc" on:click={clearSelection}><Close size={16}/></button>
        {/if}
    </div>

    {#if selectedModule && SelectedClass}
        <div class="panel-surface">
            <div class="panel-hero">
                <div class="hero-row">
                    <span class="hero-icon"><svelte:component this={SelectedClass.icon} size={20}/></span>
                    <div class="hero-text">
                        <span class="panel-hero-title">{$t(SelectedClass.title)}</span>
                        <span class="hero-summary">{selectedModule.summary($hasTouch)}</span>
                    </div>
                    {#if selectedModule.usesTouch($hasTouch)}
                        <span class="tag tag-accent">{$t('editor.touch_badge')}</span>
                    {/if}
                </div>
                {#if showSwitcher}
                    <div class="key-types" role="radiogroup" aria-label={$t('editor.key_type')}>
                        {#each switchOptions as option}
                            <button
                                class="key-type"
                                class:active={option.ModuleClass === SelectedClass}
                                disabled={option.disabled}
                                title={option.disabled ? $t('editor.needs_one_key') : $t(option.ModuleClass.title)}
                                on:click={() => changeKeyType(option.ModuleClass.identifier)}
                            >
                                <svelte:component this={option.ModuleClass.icon} size={16}/>
                                <span>{$t(option.ModuleClass.title)}</span>
                            </button>
                        {/each}
                    </div>
                    {#if switchOptions.some((option) => option.disabled)}
                        <span class="switch-note">{$t('editor.needs_one_key')}</span>
                    {/if}
                {/if}
            </div>

            {#if touchMissing}
                <div class="warning-box">{$t(`module.${SelectedClass.identifier}.no_touch_single`)}</div>
            {/if}

            {#if SelectedClass.singleKeyHint && singleKey && $hasTouch}
                <div class="info-box">{$t(SelectedClass.singleKeyHint)}</div>
            {/if}

            {#if SelectedClass.mergedTile && !singleKey}
                <div class="info-box">{$t('module.button.big_hint')}</div>
            {/if}

            <div class="panel-section">
                <span class="panel-section-title">{$t('editor.geometry')}</span>
                <div class="geometry-row">
                    <span class="geometry-readout" class:invalid={editing && !editing.valid}>
                        X{shownRect.x} Y{shownRect.y} · {shownRect.w}×{shownRect.h}
                    </span>
                    {#if editing}
                        <button class="btn" on:click={cancelGeometryEdit}>{$t('editor.geometry_cancel')}</button>
                        <button class="btn btn-primary" disabled={!editing.valid} on:click={() => commitGeometryEdit(editorBackend)}>{$t('editor.geometry_done')}</button>
                    {:else}
                        <button class="btn" on:click={() => selectedModule && startGeometryEdit(selectedModule)}>{$t('editor.geometry_edit')}</button>
                    {/if}
                </div>
                {#if editing}
                    <span class="geometry-hint">{$t(SelectedClass.fixedSize ? 'editor.geometry_hint_move' : 'editor.geometry_hint')}</span>
                    {#if !editing.valid}
                        <div class="warning-box">
                            {#if SelectedClass.keyNeedsTouch && editing.rect.w === 1 && editing.rect.h === 1 && !$hasTouch}
                                {$t('editor.geometry_needs_touch', { control: $t(SelectedClass.title) })}
                            {:else}
                                {$t('editor.geometry_invalid')}
                            {/if}
                        </div>
                    {/if}
                {/if}
            </div>

            <div class="panel-section">
                <!-- Drawn again when it changes size: some settings depend on it -->
                {#key `${identity(selectedModule)}:${moduleRect.w}x${moduleRect.h}`}
                    <svelte:component this={SelectedClass.body} bind:data={selectedModule.data}/>
                {/key}
            </div>

            <button class="btn btn-danger delete-module" on:click={deleteModule}>
                <TrashCan size={16}/>
                <span>{$t('editor.delete_module')}</span>
            </button>
        </div>
    {:else if selectedRegion}
        <div class="panel-surface">
            <div class="panel-hero">
                <span class="panel-hero-title">{$t('editor.region_desc', { width: selectedRegion.w, height: selectedRegion.h })}</span>
                <span class="panel-hero-desc">{$t('editor.region_hint')}</span>
            </div>

            {#if !regionFree}
                <div class="warning-box">{$t('editor.region_overlaps')}</div>
            {/if}

            <div class="panel-section">
                <span class="panel-section-title">{$t('editor.create_module')}</span>
                {#each regionModules as ModuleClass}
                    <button class="module-option" disabled={!regionFree} on:click={() => createModule(ModuleClass.identifier)}>
                        <span class="module-option-icon"><svelte:component this={ModuleClass.icon} size={20}/></span>
                        <span class="module-option-text">
                            <span class="module-option-title">{$t(ModuleClass.title)}</span>
                            <span class="module-option-desc">{$t(ModuleClass.description)}</span>
                        </span>
                        <Add size={16}/>
                    </button>
                {/each}
            </div>
        </div>
    {:else if keySelected}
        <div class="panel-surface">
            <div class="panel-hero">
                <span class="panel-hero-title">{$t('editor.key_empty')}</span>
                <span class="panel-hero-desc">{$t('editor.key_empty_hint')}</span>
            </div>

            <div class="panel-section">
                <span class="panel-section-title">{$t('editor.key_module')}</span>
                {#each keyClasses as ModuleClass}
                    <button class="module-option" on:click={() => keyToModule(ModuleClass.identifier)}>
                        <span class="module-option-icon"><svelte:component this={ModuleClass.icon} size={20}/></span>
                        <span class="module-option-text">
                            <span class="module-option-title">{$t(ModuleClass.title)}</span>
                            <span class="module-option-desc">{$t(ModuleClass.description)}</span>
                        </span>
                        <Add size={16}/>
                    </button>
                {/each}
                {#if !$hasTouch}
                    <div class="note-text no-touch">{$t('editor.no_touch_note', { model: $deviceModel })}</div>
                {/if}
            </div>
        </div>
    {:else}
        <div class="panel-surface">
            <div class="panel-hero">
                <div class="hero-row">
                    <span class="hero-icon muted"><Information size={20}/></span>
                    <span class="panel-hero-title">{$t('editor.nothing_selected')}</span>
                </div>
                <span class="panel-hero-desc">{$t('editor.select_hint')}</span>
                <span class="panel-hero-desc">{$t('editor.shortcuts')}</span>
            </div>

            <div class="panel-section">
                <span class="panel-section-title">{$t('editor.modules_on_layer')}</span>
                {#each layerModules as module (module)}
                    {@const ModuleClass = moduleClass(module)}
                    <button class="module-option" on:click={() => selectModule(module)}>
                        <span class="module-option-icon"><svelte:component this={ModuleClass.icon} size={20}/></span>
                        <span class="module-option-text">
                            <span class="module-option-title">{$t(ModuleClass.title)}</span>
                            <span class="module-option-desc">{module.summary($hasTouch)}</span>
                        </span>
                        <span class="tag">{module.rect.w}×{module.rect.h}</span>
                    </button>
                {:else}
                    <span class="empty-text">{$t('editor.no_modules')}</span>
                {/each}
            </div>
        </div>
    {/if}
</div>

<style lang="scss">
    .inspector {
        height: 100%;
        display: flex;
        flex-direction: column;
        min-height: 0;

        > .panel-surface {
            flex: 1;
            min-height: 0;
        }
    }

    /* Header bar, like a toolkit tool panel's */
    .inspector-head {
        height: 34px;
        flex-shrink: 0;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 0 6px 0 14px;
        border-bottom: 1px solid var(--border);
    }

    .head-kind {
        font-size: 0.7rem;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.1em;
        color: var(--text-strong);
    }

    .head-where {
        flex: 1;
        min-width: 0;
        font-family: var(--mono);
        font-size: 0.68rem;
        color: var(--muted);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .head-close {
        width: 24px;
        height: 24px;
        display: flex;
        align-items: center;
        justify-content: center;
        border: none;
        border-radius: var(--radius);
        background: none;
        color: var(--muted);

        &:hover {
            background: rgba(255, 255, 255, 0.06);
            color: var(--text-strong);
        }
    }

    .hero-row {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .hero-icon {
        width: 32px;
        height: 32px;
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: var(--radius);
        color: var(--text-strong);
        background: var(--bg-3);
        border: 1px solid var(--border-strong);

        &.muted {
            color: var(--muted);
            background: none;
        }
    }

    .hero-text {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
    }

    .hero-summary {
        font-family: var(--mono);
        font-size: 0.7rem;
        color: var(--muted);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .geometry-row {
        display: flex;
        align-items: center;
        gap: 6px;

        .btn {
            height: 28px;
        }
    }

    .geometry-readout {
        flex: 1;
        min-width: 0;
        height: 28px;
        display: flex;
        align-items: center;
        padding: 0 10px;
        border: 1px solid var(--field-border);
        border-radius: var(--radius);
        background: var(--field-bg);
        color: var(--text-strong);
        font-family: var(--mono);
        font-size: 0.76rem;
        white-space: nowrap;

        &.invalid {
            color: #ff8a8a;
            border-color: rgba(255, 90, 90, 0.5);
        }
    }

    .geometry-hint, .switch-note {
        font-size: 0.72rem;
        line-height: 1.5;
        color: var(--muted);
    }

    .module-option {
        width: 100%;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 9px 10px;
        border-radius: var(--radius-lg);
        border: 1px solid var(--border);
        background: var(--bg-2);
        color: var(--muted);
        text-align: left;
        transition: border-color 0.12s, background 0.12s, color 0.12s;

        &:hover:not(:disabled) {
            border-color: rgba(255, 255, 255, 0.3);
            background: var(--bg-3);
            color: var(--text-strong);

            .module-option-icon {
                color: var(--bg-0);
                background: var(--text-strong);
                border-color: var(--text-strong);
            }
        }

        &:disabled {
            opacity: 0.4;
            cursor: not-allowed;
        }
    }

    .module-option-icon {
        width: 32px;
        height: 32px;
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: var(--radius);
        border: 1px solid var(--border-strong);
        background: var(--bg-1);
        color: var(--text);
        transition: color 0.12s, background 0.12s, border-color 0.12s;
    }

    .module-option-text {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
    }

    .module-option-title {
        font-size: 0.82rem;
        font-weight: 600;
        color: var(--text-strong);
    }

    .module-option-desc {
        font-size: 0.72rem;
        line-height: 1.4;
        color: var(--muted);
    }

    .empty-text {
        font-size: 0.76rem;
        color: var(--muted);
    }

    /* Switches a single key between the controls a key can be */
    .key-types {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: 1fr;
        gap: 2px;
        padding: 2px;
        border: 1px solid var(--border);
        border-radius: var(--radius);
        background: var(--field-bg);
    }

    .key-type {
        min-width: 0;
        height: 44px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 3px;
        padding: 0 2px;
        border: 1px solid transparent;
        border-radius: var(--radius-sm);
        background: none;
        color: var(--muted);
        font-size: 0.64rem;
        transition: background 0.12s, color 0.12s;

        span {
            max-width: 100%;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }

        &:hover:not(:disabled) {
            color: var(--text);
            background: rgba(255, 255, 255, 0.03);
        }

        &.active {
            background: var(--bg-3);
            border-color: var(--border-strong);
            color: var(--text-strong);
        }

        &:disabled {
            opacity: 0.35;
            cursor: not-allowed;
        }
    }

    .no-touch {
        padding: 2px 0 0;
    }

    .delete-module {
        align-self: flex-start;
        margin-top: 4px;
    }
</style>
