<script lang="ts">
    // Where an MPE note plays, out of the map's zones (set in the top bar): a choice with both zones on,
    // the one zone that is on otherwise, and a warning with none.
    import DropDown from "./DropDown.svelte";
    import { t } from "$lib/translations";
    import { MPE_LOWER_ZONE, MPE_UPPER_ZONE, bothZonesOn, memberSpan, mpeZones, playingZone, spanText } from "$lib/editor/MpeZones";
    import type { MpeZone, MpeZones } from "$lib/editor/MpeZones";

    export let zone: number; // 1 lower, 16 upper
    // The row's class where it sits: "setting-row" in a module card, "action-setting-slot" in an action.
    export let rowClass = "setting-row";
    // How far the warning is set in, to line up with the rows.
    export let inset = 12;

    function zoneLabel(zones: MpeZones, which: MpeZone, translate: (key: string, vars?: any) => string): string {
        const name = translate(which === MPE_UPPER_ZONE ? "midi.body.mpe_zone_upper" : "midi.body.mpe_zone_lower");
        const span = memberSpan(zones, which);
        return span ? translate("midi.body.mpe_zone_channels", { zone: name, range: spanText(span) }) : name;
    }

    $: options = new Map([MPE_LOWER_ZONE, MPE_UPPER_ZONE].map((which) => [which, zoneLabel($mpeZones, which as MpeZone, $t)]));
    $: playing = playingZone($mpeZones, zone);
</script>

{#if playing === 0}
    <div class="warning-box zone-warning" style="--inset: {inset}px">{$t("midi.body.mpe_no_zone")}</div>
{:else if bothZonesOn($mpeZones)}
    <div class={rowClass}>
        <span>{$t("midi.body.mpe_zone")}</span>
        <DropDown options={options} bind:value={zone} translate={false}/>
    </div>
{:else}
    <div class={rowClass}>
        <span>{$t("midi.body.mpe_zone")}</span>
        <span class="zone-value">{options.get(playing)}</span>
    </div>
{/if}

<style>
    .zone-warning {
        margin: 2px var(--inset) 4px;
    }

    .zone-value {
        color: var(--text);
        font-size: 0.76rem;
        text-align: right;
    }
</style>
