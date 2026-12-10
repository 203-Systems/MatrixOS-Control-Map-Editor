<script lang="ts">
    import ColorPicker from "../common/ColorPicker.svelte";
    import ActionList from "./ActionList.svelte";
    import type { ButtonModuleData } from "$lib/modules/ButtonModule";
    import { t } from "$lib/translations";
    import "./Module.css";
    import { setContext } from "svelte";
    import { writable } from "svelte/store";
    import { BASE_COLOR_CONTEXT } from "$lib/controls/ActionEntry";

    export let data: ButtonModuleData;

    // The actions' force blend starts from the base color.
    const baseColor = writable<string | null>(data.baseColor);
    setContext(BASE_COLOR_CONTEXT, baseColor);
    $: baseColor.set(data.baseColor);
</script>

<div class="module-card">
    <div class="module-card-title">{$t("module.button.light")}</div>
    <div class="setting-row">
        <span>{$t("module.button.base_color")}</span>
        <ColorPicker bind:value={data.baseColor} allowNone label={$t("module.button.base_color")} />
    </div>
    <div class="note-text">{$t("module.button.base_hint")}</div>
</div>

<div class="action-block">
    <div class="action-block-title">{$t("module.button.actions")}</div>
    <ActionList bind:entries={data.actions} />
    <div class="action-block-hint">{$t("module.button.actions_hint")}</div>
</div>

<style lang="scss">
    .action-block {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 10px;
        border: 1px solid var(--border);
        border-radius: var(--radius-lg);
        background: var(--bg-1);
    }

    .action-block-title {
        font-size: 0.68rem;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.1em;
        color: var(--muted);
    }

    .action-block-hint {
        font-size: 0.72rem;
        line-height: 1.5;
        color: var(--muted);
    }
</style>
