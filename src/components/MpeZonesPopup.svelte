<script lang="ts">
    // The map's MPE zones (the top bar's "MPE zones", touch models only): how many member channels each
    // zone has, its bend range, and whether loading the map tells the synth.
    import Popup from "./common/Popup.svelte";
    import CheckBox from "./common/CheckBox.svelte";
    import NumericUpDown from "./common/NumericUpDown.svelte";
    import { t } from "$lib/translations";
    import { get } from "svelte/store";
    import { MPE_DEFAULT_ZONE_BEND, MPE_LOWER_ZONE, MPE_MAX_MEMBERS, MPE_SHARED_MEMBERS, MPE_UPPER_ZONE, channelRole, mpeZones, mpeZonesInUse, roleZone, zonesFromArray } from "$lib/editor/MpeZones";
    import type { ChannelRole } from "$lib/editor/MpeZones";

    export let show = false;

    // The popup edits these and writes the map's zones on every change. A zone turned off keeps its
    // count to come back with.
    let lowerOn = true, upperOn = false;
    let lower = MPE_MAX_MEMBERS, upper = 7;
    let lowerBend = MPE_DEFAULT_ZONE_BEND, upperBend = MPE_DEFAULT_ZONE_BEND;
    let announce = true;
    let lastLower = lower, lastUpper = upper;
    let loaded = false;

    function load() {
        const zones = get(mpeZones);
        lowerOn = zones.lowerMembers > 0;
        upperOn = zones.upperMembers > 0;
        if (lowerOn) lower = zones.lowerMembers;
        if (upperOn) upper = zones.upperMembers;
        lowerBend = zones.lowerBend;
        upperBend = zones.upperBend;
        announce = zones.announce;
        lastLower = lower;
        lastUpper = upper;
    }

    // Each opening starts from the map's zones (a map loaded since may have others).
    $: if (show && !loaded) {
        load();
        loaded = true;
    } else if (!show) {
        loaded = false;
    }

    // Turning a zone on next to the other: it takes what the other leaves of the 14 shared member
    // channels, or the two split them evenly when the other has (nearly) all of them.
    function setZone(which: "lower" | "upper", on: boolean) {
        if (which === "lower") lowerOn = on;
        else upperOn = on;
        if (!(on && lowerOn && upperOn)) return;
        let mine = Math.max(1, Math.min(MPE_MAX_MEMBERS, which === "lower" ? lower : upper));
        let other = which === "lower" ? upper : lower;
        if (mine + other > MPE_SHARED_MEMBERS) {
            if (other < MPE_SHARED_MEMBERS) {
                mine = MPE_SHARED_MEMBERS - other;
            } else {
                other = MPE_SHARED_MEMBERS / 2;
                mine = Math.min(mine, MPE_SHARED_MEMBERS - other);
            }
        }
        if (which === "lower") [lower, upper] = [mine, other];
        else [upper, lower] = [mine, other];
        lastLower = lower;
        lastUpper = upper;
    }

    // Both on, a count that grows past the 14 shared channels takes them from the other zone.
    function commit(..._changed: any[]) {
        if (!loaded) return;
        if (lowerOn && upperOn && lower + upper > MPE_SHARED_MEMBERS) {
            if (upper !== lastUpper) lower = MPE_SHARED_MEMBERS - upper;
            else upper = MPE_SHARED_MEMBERS - lower;
        }
        lastLower = lower;
        lastUpper = upper;
        mpeZones.set(zonesFromArray([lowerOn ? lower : 0, lowerBend, upperOn ? upper : 0, upperBend, announce ? 1 : 0]));
    }

    $: commit(lowerOn, lower, lowerBend, upperOn, upper, upperBend, announce);

    $: maxMembers = lowerOn && upperOn ? MPE_SHARED_MEMBERS - 1 : MPE_MAX_MEMBERS;

    const ROLES: ChannelRole[] = ["lowerMaster", "lowerMember", "upperMember", "upperMaster", "normal"];
    const ROLE_NAMES: { [role: string]: string } = {
        lowerMaster: "editor.mpe_role_lower_master",
        lowerMember: "editor.mpe_role_lower_member",
        upperMember: "editor.mpe_role_upper_member",
        upperMaster: "editor.mpe_role_upper_master",
        normal: "editor.mpe_role_normal",
    };
    const masterValues = (channel: number): any => ({ channel: String(channel) });
    $: roles = Array.from({ length: 16 }, (_, index) => channelRole($mpeZones, index + 1));
    // A zone that is on but no control plays in: not announced, its channels stay free.
    const isUsed = (zone: number, inUse: number[]) => inUse.includes(zone);
    const unused = (role: ChannelRole, inUse: number[]) => roleZone(role) !== 0 && !isUsed(roleZone(role), inUse);
</script>

<Popup title={$t("editor.mpe_zones")} bind:show>
    <div class="mpe-popup">
        <div class="explain">
            <p>{$t("editor.mpe_explain_members")}</p>
            <p>{$t("editor.mpe_explain_master")}</p>
            <p>{$t("editor.mpe_explain_upper")}</p>
        </div>

        {#each [{ which: "lower", zone: MPE_LOWER_ZONE }, { which: "upper", zone: MPE_UPPER_ZONE }] as item (item.which)}
            {@const on = item.which === "lower" ? lowerOn : upperOn}
            <section class="zone zone-{item.which}" class:off={!on}>
                <div class="zone-head">
                    <span class="zone-dot"></span>
                    <span class="zone-name">{$t(item.which === "lower" ? "midi.body.mpe_zone_lower" : "midi.body.mpe_zone_upper")}</span>
                    <span class="zone-master">{$t("editor.mpe_master", masterValues(item.zone))}</span>
                    {#if on && !isUsed(item.zone, $mpeZonesInUse)}
                        <span class="zone-unused" title={$t("editor.mpe_unused_hint")}>{$t("editor.mpe_unused")}</span>
                    {/if}
                    <CheckBox checked={on} on:changed={(e) => setZone(item.which === "lower" ? "lower" : "upper", e.detail.checked)}/>
                </div>
                {#if on}
                    <div class="setting-row">
                        <span>{$t("editor.mpe_members")}</span>
                        {#if item.which === "lower"}
                            <NumericUpDown bind:value={lower} min={1} max={maxMembers}/>
                        {:else}
                            <NumericUpDown bind:value={upper} min={1} max={maxMembers}/>
                        {/if}
                    </div>
                    <div class="setting-row">
                        <span>{$t("editor.mpe_bend_range")}</span>
                        <div class="with-unit">
                            {#if item.which === "lower"}
                                <NumericUpDown bind:value={lowerBend} min={1} max={96}/>
                            {:else}
                                <NumericUpDown bind:value={upperBend} min={1} max={96}/>
                            {/if}
                            <span class="unit">{$t("midi.body.mpe_semitones")}</span>
                        </div>
                    </div>
                {/if}
            </section>
        {/each}

        <div class="channels">
            <div class="strip" role="img" aria-label={$t("editor.mpe_channels")}>
                {#each roles as role, index}
                    <div class="cell {role}" class:unused={unused(role, $mpeZonesInUse)}
                         title={`${index + 1} · ${$t(ROLE_NAMES[role])}${unused(role, $mpeZonesInUse) ? ` · ${$t("editor.mpe_unused")}` : ""}`}>{index + 1}</div>
                {/each}
            </div>
            <div class="legend">
                {#each ROLES as role}
                    <span class="legend-item"><span class="swatch {role}"></span>{$t(ROLE_NAMES[role])}</span>
                {/each}
            </div>
            {#if lowerOn && upperOn}
                <div class="hint">{$t("editor.mpe_shared_hint")}</div>
            {:else if !lowerOn && !upperOn}
                <div class="warning-box">{$t("editor.mpe_all_off")}</div>
            {/if}
        </div>

        <div class="announce">
            <CheckBox bind:checked={announce}/>
            <div class="announce-text">
                <span>{$t("editor.mpe_announce")}</span>
                <span class="hint">{$t("editor.mpe_announce_hint")}</span>
            </div>
        </div>

        <div class="popup-buttons">
            <button class="btn" on:click={() => (show = false)}>{$t("editor.close")}</button>
        </div>
    </div>
</Popup>

<style lang="scss">
    .mpe-popup {
        --lower: #6ea4ff;
        --upper: #ffa266;
        width: 460px;
        max-width: 80vw;
        display: flex;
        flex-direction: column;
        gap: 12px;
        margin-top: 10px;

        .setting-row {
            padding: 0;
        }
    }

    .explain {
        display: flex;
        flex-direction: column;
        gap: 4px;

        p {
            margin: 0;
            font-size: 0.76rem;
            line-height: 1.5;
            color: var(--muted);
        }
    }

    .zone {
        padding: 6px 12px 4px;
        border: 1px solid var(--border-strong);
        border-radius: var(--radius-lg);
        background: var(--bg-1);

        &.off {
            padding-bottom: 6px;
        }
    }

    .zone-head {
        min-height: 30px;
        display: flex;
        align-items: center;
        gap: 8px;

        .zone-dot {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: var(--zone-color);
        }

        .zone-name {
            color: var(--text-strong);
            font-size: 0.84rem;
            font-weight: 600;
        }

        .zone-unused {
            padding: 1px 6px;
            border: 1px solid var(--border-strong);
            border-radius: var(--radius);
            color: var(--muted);
            font-size: 0.68rem;
        }

        .zone-master {
            margin-right: auto;
            color: var(--faint);
            font-size: 0.72rem;
        }
    }

    .zone-lower {
        --zone-color: var(--lower);
    }

    .zone-upper {
        --zone-color: var(--upper);
    }

    .zone.off .zone-dot {
        background: var(--faint);
    }

    .with-unit {
        display: flex;
        align-items: center;
        gap: 6px;

        .unit {
            color: var(--faint);
            font-size: 0.72rem;
        }
    }

    .channels {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .strip {
        display: grid;
        grid-template-columns: repeat(16, 1fr);
        gap: 2px;
    }

    .cell {
        height: 26px;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 1px solid var(--field-border);
        border-radius: var(--radius);
        background: var(--field-bg);
        color: var(--faint);
        font-family: var(--mono);
        font-size: 0.68rem;
        font-weight: 600;
    }

    /* The master: the zone's color in full; members: a tint of it */
    .cell.lowerMaster, .swatch.lowerMaster {
        border-color: var(--lower);
        background: var(--lower);
        color: #0d0d10;
    }

    .cell.lowerMember, .swatch.lowerMember {
        border-color: rgba(110, 164, 255, 0.5);
        background: rgba(110, 164, 255, 0.2);
        color: #d6e5ff;
    }

    .cell.upperMember, .swatch.upperMember {
        border-color: rgba(255, 162, 102, 0.5);
        background: rgba(255, 162, 102, 0.2);
        color: #ffe2cf;
    }

    .cell.upperMaster, .swatch.upperMaster {
        border-color: var(--upper);
        background: var(--upper);
        color: #0d0d10;
    }

    /* A zone nothing plays in */
    .cell.unused {
        opacity: 0.4;
    }

    .legend {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 12px;
        font-size: 0.7rem;
        color: var(--muted);
    }

    .legend-item {
        display: inline-flex;
        align-items: center;
        gap: 5px;
    }

    .swatch {
        width: 10px;
        height: 10px;
        border: 1px solid var(--field-border);
        border-radius: 2px;
        background: var(--field-bg);
    }

    .hint {
        color: var(--faint);
        font-size: 0.7rem;
        line-height: 1.4;
    }

    .announce {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        font-size: 0.8rem;
        color: var(--text);

        .announce-text {
            display: flex;
            flex-direction: column;
            gap: 2px;
            padding-top: 1px;
        }
    }

    .popup-buttons {
        display: flex;
        justify-content: flex-end;
    }
</style>
