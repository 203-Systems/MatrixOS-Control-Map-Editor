<script lang="ts">
    import CheckBox from "../common/CheckBox.svelte";
    import NumericUpDown from "../common/NumericUpDown.svelte";
    import OutputEditor from "./OutputEditor.svelte";
    import SensitivityRow from "./SensitivityRow.svelte";
    import ColorPicker from "../common/ColorPicker.svelte";
    import type { XYPadModuleData } from "$lib/modules/XYPadModule";
    import { t } from "$lib/translations";
    import { hasTouch } from "$lib/editor/DeviceModel";
    import "./Module.css";

    export let data: XYPadModuleData;

    let pad: HTMLElement;
    let dragging = false;

    const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
    const short = (v: number) => v >= 10 ? Math.round(v) : Number(v.toFixed(v < 1 ? 2 : 1));

    // Relative: a full sweep goes from one outer key's center to the other's, the travel less one key
    // (as the device draws the point), over the sensitivity. On one key the travel is the area set;
    // over more keys it is the pad's own size.
    const sweep = (keys: number) => Math.max(1, keys - 1);
    $: relative = $hasTouch && (data.oneKey || data.virtual);
    $: keysX = short(sweep(data.oneKey ? data.virtualWidth : data.size.w) * 100 / data.sensitivity);
    $: keysY = short(sweep(data.oneKey ? data.virtualHeight : data.size.h) * 100 / data.sensitivity);
    $: speedHint = keysX === keysY
        ? $t("module.xypad.sensitivity_hint", { keys: keysX })
        : $t("module.xypad.sensitivity_axes_hint", { across: keysX, updown: keysY });

    // The inspector listens for input events to redraw the device.
    function changed() {
        pad?.dispatchEvent(new Event("input", { bubbles: true }));
    }

    function setFrom(event: PointerEvent) {
        const box = pad.getBoundingClientRect();
        data.defaultX = clamp((event.clientX - box.left) / box.width * 100);
        data.defaultY = clamp((1 - (event.clientY - box.top) / box.height) * 100);
        changed();
    }

    function down(event: PointerEvent) {
        if (event.button !== 0) return;
        dragging = true;
        pad.setPointerCapture(event.pointerId);
        setFrom(event);
    }

    function move(event: PointerEvent) {
        if (dragging) setFrom(event);
    }

    function up() {
        dragging = false;
    }

    function key(event: KeyboardEvent) {
        const step = event.shiftKey ? 10 : 1;
        const moves: { [key: string]: [number, number] } = {
            ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step],
        };
        const delta = moves[event.key];
        if (!delta) return;
        event.preventDefault();
        data.defaultX = clamp(data.defaultX + delta[0]);
        data.defaultY = clamp(data.defaultY + delta[1]);
        changed();
    }

    function center() {
        data.defaultX = 50;
        data.defaultY = 50;
    }
</script>

<div class="module-card">
    <div class="module-card-title">{$t("module.xypad.behavior")}</div>
    <div class="xy-row">
        <div
            class="xy-pad"
            class:dragging
            bind:this={pad}
            role="slider"
            tabindex="0"
            aria-label={$t("module.xypad.default_point")}
            aria-valuenow={data.defaultX}
            aria-valuetext="X {data.defaultX}%, Y {data.defaultY}%"
            on:pointerdown={down}
            on:pointermove={move}
            on:pointerup={up}
            on:pointercancel={up}
            on:keydown={key}
        >
            <div class="xy-line vertical" style="left: {data.defaultX}%"></div>
            <div class="xy-line horizontal" style="top: {100 - data.defaultY}%"></div>
            <div class="xy-dot" style="left: {data.defaultX}%; top: {100 - data.defaultY}%; --dot: {data.color}"></div>
        </div>
        <div class="xy-readout">
            <span class="xy-label">{$t("module.xypad.default_point")}</span>
            <span class="xy-value"><span>X</span>{data.defaultX}%</span>
            <span class="xy-value"><span>Y</span>{data.defaultY}%</span>
            <button class="btn xy-center" on:click={center}>{$t("module.xypad.center")}</button>
        </div>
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
            <div class="note-text">{$t("module.xypad.relative_hint")}</div>
        {/if}
    {/if}
    {#if $hasTouch && data.oneKey}
        <div class="setting-row">
            <span>{$t("module.virtual_size")}</span>
            <span class="unit-field">
                <NumericUpDown bind:value={data.virtualWidth} min={1} max={16} />
                <span class="unit">×</span>
                <NumericUpDown bind:value={data.virtualHeight} min={1} max={16} />
                <span class="unit">{$t("module.keys_unit")}</span>
            </span>
        </div>
        <div class="note-text">{$t("module.xypad.virtual_hint", { width: sweep(data.virtualWidth), height: sweep(data.virtualHeight) })}</div>
    {/if}
    {#if relative}
        <SensitivityRow bind:value={data.sensitivity} />
        <div class="note-text">{speedHint}</div>
    {/if}
    <div class="setting-row">
        <span>{$t("module.color")}</span>
        <ColorPicker bind:value={data.color} label={$t("module.color")} />
    </div>
    <div class="note-text">{$t("module.xypad.hint")}</div>
</div>

<OutputEditor bind:output={data.outputX} title="module.xypad.output_x" />
<OutputEditor bind:output={data.outputY} title="module.xypad.output_y" />
<OutputEditor bind:output={data.outputPressure} bind:enabled={data.pressure} title="module.xypad.output_pressure" />

<style lang="scss">
    .xy-row {
        display: flex;
        gap: 14px;
        padding: 6px 12px 10px;
        align-items: stretch;
    }

    .xy-pad {
        position: relative;
        width: 132px;
        aspect-ratio: 1 / 1;
        flex: none;
        border: 1px solid var(--border-strong);
        border-radius: var(--radius);
        background-color: var(--bg-1);
        background-image:
            linear-gradient(to right, rgba(255, 255, 255, 0.05) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255, 255, 255, 0.05) 1px, transparent 1px);
        background-size: 25% 25%;
        background-position: -1px -1px;
        overflow: hidden;
        cursor: crosshair;
        touch-action: none;
        outline: none;
    }

    .xy-pad:focus-visible {
        border-color: var(--text-strong);
    }

    .xy-line {
        position: absolute;
        background: rgba(255, 255, 255, 0.28);
        pointer-events: none;
    }

    .xy-line.vertical {
        top: 0;
        bottom: 0;
        width: 1px;
        transform: translateX(-0.5px);
    }

    .xy-line.horizontal {
        left: 0;
        right: 0;
        height: 1px;
        transform: translateY(-0.5px);
    }

    .xy-dot {
        position: absolute;
        width: 12px;
        height: 12px;
        border-radius: 50%;
        transform: translate(-50%, -50%);
        background: var(--dot);
        border: 2px solid #fafafa;
        box-shadow: 0 0 10px var(--dot), 0 0 0 1px rgba(0, 0, 0, 0.6);
        pointer-events: none;
    }

    .xy-pad.dragging .xy-dot {
        width: 14px;
        height: 14px;
    }

    .xy-readout {
        display: flex;
        flex-direction: column;
        gap: 6px;
        min-width: 0;
    }

    .xy-label {
        font-size: 0.72rem;
        color: var(--muted);
    }

    .xy-value {
        font-family: var(--mono);
        font-size: 0.8rem;
        color: var(--text-strong);

        span {
            display: inline-block;
            width: 16px;
            color: var(--faint);
        }
    }

    .xy-center {
        margin-top: auto;
        align-self: flex-start;
    }
</style>
