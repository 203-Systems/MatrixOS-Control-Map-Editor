<script lang="ts">
    import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight, TouchInteraction } from "carbon-icons-svelte";
    import CheckBox from "../common/CheckBox.svelte";
    import ColorPicker from "../common/ColorPicker.svelte";
    import ActionList from "./ActionList.svelte";
    import type { FiveDModuleData } from "$lib/modules/FiveDModule";
    import { FIVE_D_SLOTS } from "$lib/modules/FiveDModule";
    import { t } from "$lib/translations";
    import "./Module.css";
    import { setContext } from "svelte";
    import { writable } from "svelte/store";
    import { BASE_COLOR_CONTEXT } from "$lib/controls/ActionEntry";

    export let data: FiveDModuleData;

    // The actions' force blend starts from the base color.
    const baseColor = writable<string | null>(data.baseColor);
    setContext(BASE_COLOR_CONTEXT, baseColor);
    $: baseColor.set(data.baseColor);

    // The key in the middle, its four neighbors around it.
    const pad = [
        { slot: 1, column: 2, row: 1, icon: ArrowUp },
        { slot: 3, column: 1, row: 2, icon: ArrowLeft },
        { slot: 0, column: 2, row: 2, icon: TouchInteraction },
        { slot: 4, column: 3, row: 2, icon: ArrowRight },
        { slot: 2, column: 2, row: 3, icon: ArrowDown },
    ];
    let selected = 0;
</script>

<div class="module-card">
    <div class="module-card-title">{$t("module.button.light")}</div>
    <div class="setting-row">
        <span>{$t("module.button.base_color")}</span>
        <ColorPicker bind:value={data.baseColor} allowNone label={$t("module.button.base_color")} />
    </div>
    <div class="setting-row">
        <span>{$t("module.fived.tap_on_press")}</span>
        <CheckBox bind:checked={data.tapOnPress} />
    </div>
    <div class="note-text">{$t("module.fived.hint")}</div>
</div>

<div class="option-block">
    <div class="cross-picker">
        <div class="cross">
            {#each pad as cell}
                <button
                    class="cross-cell"
                    class:tap={cell.slot === 0}
                    class:active={selected === cell.slot}
                    class:filled={(data.slots[cell.slot]?.length ?? 0) > 0}
                    style="grid-column: {cell.column}; grid-row: {cell.row};"
                    title={$t(`module.fived.slot.${FIVE_D_SLOTS[cell.slot]}`)}
                    on:click={() => (selected = cell.slot)}
                >
                    <svelte:component this={cell.icon} size={16} />
                    {#if (data.slots[cell.slot]?.length ?? 0) > 0}
                        <span class="cross-count">{data.slots[cell.slot].length}</span>
                    {/if}
                </button>
            {/each}
        </div>
        <div class="cross-picked">
            <span class="cross-picked-label">{$t(`module.fived.slot.${FIVE_D_SLOTS[selected]}`)}</span>
            <span class="cross-picked-desc">{$t(`module.fived.slot_hint.${FIVE_D_SLOTS[selected]}`)}</span>
            {#if selected === 0 && data.tapOnPress}
                <span class="cross-picked-desc">{$t("module.fived.tap_on_press_hint")}</span>
            {/if}
        </div>
    </div>

    {#key selected}
        <ActionList bind:entries={data.slots[selected]} />
    {/key}
</div>

<style lang="scss">
    .option-block {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 10px;
        border: 1px solid var(--border);
        border-radius: var(--radius-lg);
        background: var(--bg-1);
    }

    .cross-picker {
        display: flex;
        align-items: center;
        gap: 14px;
    }

    .cross {
        display: grid;
        grid-template-columns: repeat(3, 34px);
        grid-template-rows: repeat(3, 34px);
        gap: 3px;
        flex-shrink: 0;
    }

    .cross-cell {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 1px solid var(--border-strong);
        border-radius: var(--radius);
        background: var(--bg-2);
        color: var(--faint);
        transition: background 0.12s, color 0.12s, border-color 0.12s;

        &.tap {
            background: var(--bg-3);
        }

        &.filled {
            color: var(--text-strong);
        }

        &:hover {
            border-color: rgba(255, 255, 255, 0.3);
            color: var(--text-strong);
        }

        &.active {
            background: var(--text-strong);
            border-color: var(--text-strong);
            color: var(--bg-0);
        }
    }

    .cross-count {
        position: absolute;
        top: 1px;
        right: 3px;
        font-family: var(--mono);
        font-size: 0.6rem;
        line-height: 1.2;
    }

    .cross-picked {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
    }

    .cross-picked-label {
        font-size: 0.84rem;
        font-weight: 600;
        color: var(--text-strong);
    }

    .cross-picked-desc {
        font-size: 0.72rem;
        line-height: 1.45;
        color: var(--muted);
    }
</style>
