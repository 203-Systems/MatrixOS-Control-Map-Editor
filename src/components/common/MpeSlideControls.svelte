<script lang="ts">
    // What a finger does on a touch surface under MPE: sliding across (X) bends the pitch, sends a CC or
    // nothing; its height (Y) sends a CC or nothing. Used by a MIDI note action and by the note pad,
    // each with its own rows: `bend` shows while X bends (the note's slide range), `dead-zone` while X does
    // anything (the note pad's in-tune width).
    import DropDown from "./DropDown.svelte";
    import NumericUpDown from "./NumericUpDown.svelte";
    import { MPE_DEFAULT_X_CC, MPE_DEFAULT_Y_CC, MPE_OFF, MPE_X_BEND, mpeX, mpeY } from "../actionbodies/Midi/MidiActionData";
    import { t } from "$lib/translations";

    export let x: number; // 128 pitch bend, 0–127 a CC, -1 off
    export let y: number; // 0–127 a CC, -1 off
    // The rows' class where they sit: "setting-row" in a module card, "action-setting-slot" in an action.
    export let rowClass = "setting-row";
    // How far the hints are set in, to line up with the rows' labels.
    export let hintInset = 12;
    // What bending does here, in words, and the values it names.
    export let bendHint = "";
    export let bendHintValues: { [name: string]: string } | undefined = undefined;

    const X_MODES = new Map([["bend", "midi.body.mpe_bend"], ["cc", "midi.body.mpe_cc"], ["off", "midi.body.mpe_off"]]);
    const Y_MODES = new Map([["cc", "midi.body.mpe_cc"], ["off", "midi.body.mpe_off"]]);

    // Read as sent: missing or out of range is the default (X bends, Y is CC 74).
    $: xValue = mpeX({ mpeX: x });
    $: yValue = mpeY({ mpeY: y });
    $: xMode = xValue === MPE_X_BEND ? "bend" : xValue === MPE_OFF ? "off" : "cc";
    $: yMode = yValue === MPE_OFF ? "off" : "cc";

    // The CC each had, to come back to after bend or off.
    let lastXCC = MPE_DEFAULT_X_CC, lastYCC = MPE_DEFAULT_Y_CC;
    $: if (xMode === "cc") lastXCC = xValue;
    $: if (yMode === "cc") lastYCC = yValue;

    function setXMode(mode: string) {
        x = mode === "bend" ? MPE_X_BEND : mode === "off" ? MPE_OFF : lastXCC;
    }

    function setYMode(mode: string) {
        y = mode === "off" ? MPE_OFF : lastYCC;
    }
</script>

<div class="mpe-slide" style="--hint-inset: {hintInset}px">
    <div class={rowClass}>
        <span>{$t("midi.body.mpe_x")}</span>
        <DropDown options={X_MODES} value={xMode} on:changed={(e) => setXMode(e.detail.option)}/>
    </div>
    {#if xMode === "bend"}
        <slot name="bend"/>
        {#if bendHint}
            <div class="slide-hint">{$t(bendHint, bendHintValues)}</div>
        {/if}
    {:else if xMode === "cc"}
        <div class={rowClass}>
            <span>{$t("midi.body.mpe_cc_number")}</span>
            <NumericUpDown bind:value={x} min={0} max={127}/>
        </div>
        <div class="slide-hint">{$t("midi.body.mpe_x_cc_hint")}</div>
    {/if}
    {#if xMode !== "off"}
        <slot name="dead-zone"/>
    {/if}

    <div class={rowClass}>
        <span>{$t("midi.body.mpe_y")}</span>
        <DropDown options={Y_MODES} value={yMode} on:changed={(e) => setYMode(e.detail.option)}/>
    </div>
    {#if yMode === "cc"}
        <div class={rowClass}>
            <span>{$t("midi.body.mpe_cc_number")}</span>
            <NumericUpDown bind:value={y} min={0} max={127}/>
        </div>
        <div class="slide-hint">{$t("midi.body.mpe_y_cc_hint")}</div>
    {/if}
</div>

<style>
    /* The rows stay where the card or the action lays them out */
    .mpe-slide {
        display: contents;
    }

    .slide-hint {
        margin-top: -4px;
        padding: 0 var(--hint-inset) 4px;
        color: var(--faint);
        font-size: 0.68rem;
        line-height: 1.35;
    }
</style>
