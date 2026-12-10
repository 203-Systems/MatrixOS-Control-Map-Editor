<script lang="ts">
    import { t } from "$lib/translations";
    import { SENSITIVITY_DEFAULT, SENSITIVITY_MAX, SENSITIVITY_MIN } from "$lib/modules/Module";
    import "./Module.css";

    // How fast the control moves, in percent; a double click puts it back to 100.
    export let value: number = SENSITIVITY_DEFAULT;
</script>

<div class="setting-row">
    <span>{$t("module.sensitivity")}</span>
    <div class="range-row" title={$t("module.sensitivity_reset")} on:dblclick={() => (value = SENSITIVITY_DEFAULT)}>
        <input type="range" min={SENSITIVITY_MIN} max={SENSITIVITY_MAX} step="5" bind:value />
        <span class="module-value sensitivity-value">{value}%</span>
    </div>
</div>

<style>
    .sensitivity-value {
        min-width: 3.4em;
        text-align: right;
    }
</style>
