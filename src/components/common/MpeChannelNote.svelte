<script lang="ts">
    // Under a channel that is not MPE: on a touch model, whether an MPE zone the map plays in uses that
    // channel. A member channel is taken by MPE notes, so other MIDI there mixes with them; a master
    // channel speaks to the whole zone. A zone no control plays in is not announced and takes nothing.
    import { t } from "$lib/translations";
    import { hasTouch } from "$lib/editor/DeviceModel";
    import { channelRole, mpeZones, mpeZonesInUse, roleZone } from "$lib/editor/MpeZones";

    export let channel: number;
    // How far it is set in, to line up with the rows.
    export let inset = 12;

    $: zoneRole = $hasTouch ? channelRole($mpeZones, Math.round(Number(channel))) : "normal";
    $: zone = roleZone(zoneRole);
    $: role = zone !== 0 && $mpeZonesInUse.includes(zone) ? zoneRole : "normal";
    $: values = { channel: String(channel) } as any;
</script>

{#if role === "lowerMember" || role === "upperMember"}
    <div class="warning-box channel-note" style="--inset: {inset}px">
        {$t(role === "lowerMember" ? "midi.body.channel_member_lower" : "midi.body.channel_member_upper", values)}
    </div>
{:else if role === "lowerMaster" || role === "upperMaster"}
    <div class="channel-hint" style="--inset: {inset}px">
        {$t(role === "lowerMaster" ? "midi.body.channel_master_lower" : "midi.body.channel_master_upper")}
    </div>
{/if}

<style>
    .channel-note {
        --callout-pad-y: 6px;
        --callout-pad-x: 10px;
        --callout-icon-size: 13px;
        margin: 0 var(--inset) 4px;
        font-size: 0.7rem;
        font-weight: 400;
    }

    .channel-hint {
        margin-top: -4px;
        padding: 0 var(--inset) 4px;
        color: var(--faint);
        font-size: 0.68rem;
        line-height: 1.35;
    }
</style>
