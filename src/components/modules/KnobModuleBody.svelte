<script lang="ts">
    import ColorPicker from "../common/ColorPicker.svelte";
    import CheckBox from "../common/CheckBox.svelte";
    import DropDown from "../common/DropDown.svelte";
    import OutputEditor from "./OutputEditor.svelte";
    import SensitivityRow from "./SensitivityRow.svelte";
    import type { KnobModuleData } from "$lib/modules/KnobModule";
    import { KnobGestures } from "$lib/modules/KnobModule";
    import { t } from "$lib/translations";
    import { hasTouch } from "$lib/editor/DeviceModel";
    import "./Module.css";

    export let data: KnobModuleData;

    // A number of turns or keys, short: 12, 3, 1.5, 0.75.
    const short = (v: number) => v >= 10 ? Math.round(v) : Number(v.toFixed(v < 1 ? 2 : 1));

    // Pressure sets the value directly: only circling and dragging have a speed.
    $: moves = $hasTouch && KnobGestures[data.gesture] !== KnobGestures["module.knob.gesture.pressure"];
    $: speedHint = KnobGestures[data.gesture] === KnobGestures["module.knob.gesture.drag"]
        ? $t("module.knob.sensitivity_drag_hint", { keys: short(150 / data.sensitivity) })
        : $t("module.knob.sensitivity_circle_hint", { turns: short(300 / data.sensitivity) });
</script>

<div class="module-card">
    <div class="module-card-title">{$t("module.knob.behavior")}</div>
    {#if $hasTouch}
        <div class="setting-row">
            <span>{$t("module.knob.gesture_label")}</span>
            <DropDown options={Object.keys(KnobGestures)} bind:value={data.gesture} />
        </div>
        <div class="note-text">{$t(data.gesture + "_hint")}</div>
        {#if moves}
            <SensitivityRow bind:value={data.sensitivity} />
            <div class="note-text">{speedHint}</div>
        {/if}
    {:else}
        <div class="note-text">{$t("module.knob.no_touch")} {$t("module.knob.gesture.pressure_hint")}</div>
    {/if}
    <div class="setting-row">
        <span>{$t("module.bipolar")}</span>
        <CheckBox bind:checked={data.bipolar} />
    </div>
    <div class="setting-row">
        <span>{$t("module.spring_back")}</span>
        <CheckBox bind:checked={data.springBack} />
    </div>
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
</div>

<OutputEditor bind:output={data.output} />
