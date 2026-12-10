<script lang="ts">
    import CheckBox from "../common/CheckBox.svelte";
    import DropDown from "../common/DropDown.svelte";
    import NumericUpDown from "../common/NumericUpDown.svelte";
    import MpeChannelNote from "../common/MpeChannelNote.svelte";
    import type { ModuleOutputData } from "$lib/modules/Module";
    import { OutputTypes, outputHasParameter, outputLimit, outputParameterLimit } from "$lib/modules/Module";
    import { t } from "$lib/translations";
    import "./Module.css";

    export let output: ModuleOutputData;
    export let title: string = "module.output.title";
    // Given, the output can be turned off with a switch in its title.
    export let enabled: boolean | undefined = undefined;

    function typeChanged() {
        const limit = outputLimit(output);
        // Keep the full range when moving between 7 and 14 bit outputs.
        if (output.maximum === 127 || output.maximum === 16383 || output.maximum > limit) output.maximum = limit;
        if (output.minimum > limit) output.minimum = 0;
        if (output.parameter > outputParameterLimit(output)) output.parameter = 0;
        output = output;
    }

    $: limit = outputLimit(output);
</script>

<div class="module-card" class:off={enabled === false}>
    {#if enabled === undefined}
        <div class="module-card-title">{$t(title)}</div>
    {:else}
        <div class="module-card-title with-switch">
            <span>{$t(title)}</span>
            <CheckBox bind:checked={enabled} />
        </div>
    {/if}
    {#if enabled !== false}
    <div class="setting-row">
        <span>{$t("module.output.type")}</span>
        <DropDown options={Object.keys(OutputTypes)} bind:value={output.type} on:changed={typeChanged} />
    </div>
    <div class="setting-row">
        <span>{$t("module.output.channel")}</span>
        <NumericUpDown bind:value={output.channel} min={1} max={16} />
    </div>
    <MpeChannelNote channel={output.channel} />
    {#if outputHasParameter(output)}
        <div class="setting-row">
            <span>{OutputTypes[output.type] === 0xB0 ? $t("module.output.control") : $t("module.output.parameter")}</span>
            <NumericUpDown bind:value={output.parameter} min={0} max={outputParameterLimit(output)} />
        </div>
    {/if}
    <div class="setting-row">
        <span>{$t("module.output.minimum")}</span>
        <NumericUpDown bind:value={output.minimum} min={0} max={limit} />
    </div>
    <div class="setting-row">
        <span>{$t("module.output.maximum")}</span>
        <NumericUpDown bind:value={output.maximum} min={0} max={limit} />
    </div>
    {/if}
</div>
