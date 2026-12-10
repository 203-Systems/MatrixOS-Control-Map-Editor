<script lang="ts">
    import ColorPicker from "../common/ColorPicker.svelte";
    import CheckBox from "../common/CheckBox.svelte";
    import NumericUpDown from "../common/NumericUpDown.svelte";
    import OutputEditor from "./OutputEditor.svelte";
    import SensitivityRow from "./SensitivityRow.svelte";
    import type { FaderModuleData } from "$lib/modules/FaderModule";
    import { t } from "$lib/translations";
    import { hasTouch } from "$lib/editor/DeviceModel";
    import "./Module.css";

    export let data: FaderModuleData;

    const short = (v: number) => v >= 10 ? Math.round(v) : Number(v.toFixed(v < 1 ? 2 : 1));

    // Relative: the whole range takes this many keys at this sensitivity. On one key the travel is
    // set; over more keys it is the fader's own length.
    $: travel = data.oneKey ? data.virtualLength : data.horizontal ? data.size.w : data.size.h;
    $: speedHint = data.virtual
        ? $t("module.fader.sensitivity_virtual_hint", { keys: short(travel * 100 / data.sensitivity) })
        : $t("module.fader.sensitivity_hint");
</script>

<div class="module-card">
    <div class="module-card-title">{$t("module.fader.behavior")}</div>
    <div class="segmented">
        <button class:active={!data.horizontal} on:click={() => (data.horizontal = false)}>{$t("module.fader.vertical")}</button>
        <button class:active={data.horizontal} on:click={() => (data.horizontal = true)}>{$t("module.fader.horizontal")}</button>
    </div>
    <div class="setting-row">
        <span>{$t("module.bipolar")}</span>
        <CheckBox bind:checked={data.bipolar} />
    </div>
    <div class="setting-row">
        <span>{$t("module.spring_back")}</span>
        <CheckBox bind:checked={data.springBack} />
    </div>
    {#if $hasTouch && !data.oneKey}
        <div class="setting-row">
            <span>{$t("module.relative")}</span>
            <CheckBox bind:checked={data.virtual} />
        </div>
        {#if data.virtual}
            <div class="note-text">{$t("module.fader.relative_hint")}</div>
        {/if}
    {/if}
    {#if $hasTouch && data.oneKey}
        <div class="setting-row">
            <span>{$t("module.virtual_length")}</span>
            <span class="unit-field">
                <NumericUpDown bind:value={data.virtualLength} min={1} max={16} />
                <span class="unit">{$t("module.keys_unit")}</span>
            </span>
        </div>
        <div class="note-text">{$t("module.fader.virtual_hint", { length: data.virtualLength })}</div>
    {/if}
    {#if $hasTouch}
        <SensitivityRow bind:value={data.sensitivity} />
        <div class="note-text">{speedHint}</div>
    {/if}
    <div class="setting-row">
        <span>{$t("module.default_value")}</span>
        <div class="range-row">
            <input type="range" min="0" max="100" bind:value={data.defaultValue} />
            <span class="module-value">{data.defaultValue}%</span>
        </div>
    </div>
    <div class="setting-row">
        <span>{$t("module.color")}</span>
        <ColorPicker bind:value={data.color} label={$t("module.color")} />
    </div>
    <div class="note-text">{$t("module.fader.hint")}</div>
</div>

<OutputEditor bind:output={data.output} />
