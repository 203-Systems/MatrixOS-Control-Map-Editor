<script lang="ts">
    import {ChevronLeft, ChevronRight, Add, Close} from "carbon-icons-svelte";
    import LayerArrowDownIcon from "./common/LayerArrowDownIcon.svelte";
    import type {Editor} from "$lib/editor/Editor";
    import {t} from "$lib/translations";

    export let updateCount: number
    export let editorBackend: Editor

    const MAX_LAYERS = 16;

    let selectedLayer: number = 0;
    let layerCount: number = 1;

    $: {
        updateCount;
        selectedLayer = editorBackend.getSelectedLayer();
        layerCount = editorBackend.getLayerCount();
    }

    // Redefined on every update, so the tabs drawn from them are redrawn too.
    $: layerHasModules = (layer: number): boolean => {
        updateCount;
        return editorBackend.getModules(layer).length > 0;
    };

    $: passes = (layer: number): boolean => {
        updateCount;
        return editorBackend.getPassthrough(layer);
    };

    // A layer with anything on it asks first.
    function deleteLayer(layer: number) {
        if (layerCount <= 1) return;
        if (layerHasModules(layer) && !confirm($t('editor.delete_layer_confirm', { layer: layer + 1 }))) return;
        editorBackend.deleteLayer(layer);
    }

    // Layer 1 has nothing under it to pass keys to.
    function togglePassthrough(layer: number) {
        if (layer === 0) return;
        editorBackend.setPassthrough(layer, !editorBackend.getPassthrough(layer));
    }

    // The selected layer's tab, hovered, splits in two: passthrough on the left, delete on the right.
    $: canPass = (layer: number) => layer > 0;
    $: canDelete = layerCount > 1;

    function selectOffsetLayer(offset: -1 | 1): void {
        const layer = editorBackend.getSelectedLayer() + offset;
        if (layer >= 0 && layer < editorBackend.getLayerCount()) {
            editorBackend.selectLayer(layer)
        }
    }
</script>

<div class="layer-selector">
    <button class="layer-control" on:click={() => selectOffsetLayer(-1)} disabled={selectedLayer === 0} aria-label="Previous layer">
        <ChevronLeft size={20}/>
    </button>

    <div class="layers">
        {#each Array(layerCount) as _, layer}
            {@const selected = selectedLayer === layer}
            {@const passOn = passes(layer)}
            {@const floor = !canPass(layer) || !passOn}
            {@const filled = layerHasModules(layer)}
            <div class="layer" class:selected class:has-actions={selected && (canPass(layer) || canDelete)}>
                <button class="layer-main"
                        title={`${$t('editor.layer')} ${layer + 1}`
                            + (!canPass(layer) ? ` · ${$t('editor.layer_bottom')}` : !passOn ? ` · ${$t('editor.passthrough_off')}` : '')
                            + (filled ? ` · ${$t('editor.layer_has_modules')}` : '')}
                        on:click={() => editorBackend.selectLayer(layer)}>
                    <span class="layer-number">{layer + 1}</span>
                </button>
                {#if floor}
                    <!-- A floor under the number: keys stop at this layer (the bottom one, or passthrough off) -->
                    <span class="floor-mark" aria-hidden="true"></span>
                {/if}
                {#if filled}
                    <!-- Something is on this layer -->
                    <span class="filled-mark" aria-hidden="true"></span>
                {/if}
                {#if selected && (canPass(layer) || canDelete)}
                    <div class="layer-actions">
                        {#if canPass(layer)}
                            <button class="layer-half pass" class:off={!passOn}
                                    title={passOn ? $t('editor.passthrough_on_hint') : $t('editor.passthrough_off_hint')}
                                    aria-label={passOn ? $t('editor.passthrough_on') : $t('editor.passthrough_off')} aria-pressed={passOn}
                                    on:click={() => togglePassthrough(layer)}>
                                <span class="pass-icon"><LayerArrowDownIcon size={16}/></span>
                            </button>
                        {/if}
                        {#if canDelete}
                            <button class="layer-half delete" title={$t('editor.delete_layer', { layer: layer + 1 })}
                                    aria-label={$t('editor.delete_layer', { layer: layer + 1 })} on:click={() => deleteLayer(layer)}>
                                <Close size={16}/>
                            </button>
                        {/if}
                    </div>
                {/if}
            </div>
        {/each}

        {#if layerCount < MAX_LAYERS}
            <button class="layer layer-add" title={$t('editor.add_layer')} on:click={() => editorBackend.createLayer()}>
                <Add size={20}/>
            </button>
        {/if}
    </div>

    <button class="layer-control" on:click={() => selectOffsetLayer(1)} disabled={selectedLayer >= layerCount - 1} aria-label="Next layer">
        <ChevronRight size={20}/>
    </button>
</div>

<style lang="scss">
    /* The editor's original layer strip: tiles that share the device's width, the selected one wider. */

    .layer-selector {
        width: 100%;
        display: flex;
        align-items: center;
        gap: 6px;
    }

    .layers {
        flex: 1;
        min-width: 0;
        display: flex;
        justify-content: center;
        gap: 4px;
    }

    .layer-control {
        width: 36px;
        height: 36px;
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 1px solid var(--border-strong);
        border-radius: var(--radius);
        background: transparent;
        color: var(--text);
        transition: background 0.12s, color 0.12s, border-color 0.12s;

        &:hover:not(:disabled) {
            background: rgba(255, 255, 255, 0.06);
            border-color: rgba(255, 255, 255, 0.24);
            color: var(--text-strong);
        }

        &:disabled {
            opacity: 0.3;
            cursor: default;
        }
    }

    .layer {
        position: relative;
        height: 36px;
        min-width: 22px;
        max-width: 44px;
        flex: 1 1 0;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        border: 1px solid var(--border);
        border-radius: var(--radius);
        background: var(--bg-3);
        color: var(--muted);
        font-family: var(--mono);
        font-size: 0.82rem;
        font-weight: 500;
        transition: background-color 0.18s ease, color 0.18s ease, min-width 0.18s ease, max-width 0.18s ease, border-color 0.18s ease;

        &:hover {
            min-width: 46px;
            background: #2c2c32;
            color: var(--text-strong);
        }

        &.selected {
            min-width: 64px;
            max-width: 96px;
            background: #fafafa;
            border-color: #fafafa;
            color: #0d0d10;
            font-weight: 600;
        }

    }

    .layer-main {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        border: none;
        border-radius: inherit;
        background: none;
        color: inherit;
        font: inherit;
    }

    /* The selected tab, hovered: passthrough on the left half, delete on the right */
    .layer-actions {
        position: absolute;
        inset: -1px;
        display: none;
        overflow: hidden;
        border-radius: var(--radius);
    }

    .layer.has-actions:hover .layer-actions,
    .layer.has-actions:focus-within .layer-actions {
        display: flex;
    }

    /* Passthrough: dark grey, white under the pointer (its icon struck through while it is off).
       Delete: dark red, red under the pointer. */
    .layer-half {
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        border: 1px solid transparent;
        background: var(--half-bg);
        transition: background 0.12s, color 0.12s;

        &.pass {
            --half-bg: #3a3a40;
            border-right-color: rgba(0, 0, 0, 0.28);
            color: #e4e4e7;

            &:hover {
                --half-bg: #fafafa;
                color: #0d0d10;
            }
        }

        &.delete {
            --half-bg: #6e1d22;
            color: #f3c4c6;

            &:hover {
                --half-bg: #e5484d;
                color: #fff;
            }
        }
    }

    /* The layer-and-arrow icon, struck through when the layer keeps its empty keys */
    .pass-icon {
        position: relative;
        display: flex;
    }

    .layer-half.pass.off .pass-icon::after {
        content: "";
        position: absolute;
        left: 50%;
        top: -2px;
        bottom: -2px;
        width: 2px;
        margin-left: -1px;
        background: currentColor;
        box-shadow: 0 0 0 1px var(--half-bg);
        transform: rotate(45deg);
    }

    /* Keys stop at this layer: a floor under the number */
    .floor-mark {
        position: absolute;
        bottom: 5px;
        left: 50%;
        width: 10px;
        height: 2px;
        border-radius: 1px;
        transform: translateX(-50%);
        background: currentColor;
        opacity: 0.75;
        pointer-events: none;
    }

    /* Something is on this layer: a dot in the corner */
    .filled-mark {
        position: absolute;
        top: 4px;
        right: 4px;
        width: 4px;
        height: 4px;
        border-radius: 50%;
        background: currentColor;
        opacity: 0.55;
        pointer-events: none;
    }

    .layer-add {
        background: none;
        border-style: dashed;
        border-color: var(--border-strong);
        color: var(--muted);

        &:hover {
            background: rgba(255, 255, 255, 0.04);
        }
    }
</style>
