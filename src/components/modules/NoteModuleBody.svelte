<script lang="ts">
    import ColorPicker from "../common/ColorPicker.svelte";
    import CheckBox from "../common/CheckBox.svelte";
    import DropDown from "../common/DropDown.svelte";
    import NumericUpDown from "../common/NumericUpDown.svelte";
    import type { NoteModuleData } from "$lib/modules/NoteModule";
    import { NOTE_NAMES, SCALES, noteName } from "$lib/modules/NoteLayout";
    import { t } from "$lib/translations";
    import { hasTouch } from "$lib/editor/DeviceModel";
    import MpeSlideControls from "../common/MpeSlideControls.svelte";
    import MpeZonePicker from "../common/MpeZonePicker.svelte";
    import MpeChannelNote from "../common/MpeChannelNote.svelte";
    import "./Module.css";

    export let data: NoteModuleData;

    const layouts = ["octave", "offset", "chromatic", "piano"];
    const rootOptions = new Map(NOTE_NAMES.map((name, index) => [index, name]));
    const scaleOptions = new Map(
        Object.keys(SCALES).map((key) => [key, key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())])
    );
    const widthOptions = new Map([[0, "module.note.in_tune.narrow"], [1, "module.note.in_tune.normal"], [2, "module.note.in_tune.wide"]]);

    // MPE needs a touch surface; without one the pad plays on its one channel.
    $: mpeOn = $hasTouch && data.mpe;
    $: lowest = data.layout === "piano" ? 12 * data.octave : 12 * data.octave + data.root;
</script>

<div class="module-card">
    <div class="module-card-title">{$t("module.note.layout_title")}</div>
    <div class="segmented">
        {#each layouts as layout}
            <button class:active={data.layout === layout} on:click={() => (data.layout = layout)}>{$t(`module.note.layout.${layout}`)}</button>
        {/each}
    </div>
    {#if data.layout === "custom"}
        <div class="note-text">{$t("module.note.custom_hint")}</div>
    {:else}
        <div class="setting-row">
            <span>{$t("module.note.root")}</span>
            <DropDown options={rootOptions} bind:value={data.root} translate={false} />
        </div>
        <div class="setting-row">
            <span>{$t("module.note.scale")}</span>
            <DropDown options={scaleOptions} bind:value={data.scale} translate={false} />
        </div>
        <div class="setting-row">
            <span>{$t("module.note.octave")}</span>
            <div class="range-row">
                <span class="module-value">{noteName(lowest)}</span>
                <NumericUpDown bind:value={data.octave} min={0} max={9} />
            </div>
        </div>
        {#if data.layout !== "piano"}
            <div class="setting-row">
                <span>{$t("module.note.in_scale_only")}</span>
                <CheckBox bind:checked={data.enforceScale} />
            </div>
        {/if}
        {#if data.layout === "offset"}
            <div class="setting-row">
                <span>{data.enforceScale ? $t("module.note.x_offset_steps") : $t("module.note.x_offset")}</span>
                <NumericUpDown bind:value={data.xOffset} min={0} max={12} />
            </div>
            <div class="setting-row">
                <span>{data.enforceScale ? $t("module.note.y_offset_steps") : $t("module.note.y_offset")}</span>
                <NumericUpDown bind:value={data.yOffset} min={0} max={12} />
            </div>
        {/if}
    {/if}
</div>

<div class="module-card">
    <div class="module-card-title">{$t("module.note.playing")}</div>
    {#if mpeOn}
        <!-- With MPE every note takes a member channel of the map's zone (set in the top bar) -->
        <MpeZonePicker bind:zone={data.mpeZone} />
    {:else}
        <div class="setting-row">
            <span>{$t("module.note.channel")}</span>
            <NumericUpDown bind:value={data.channel} min={1} max={16} />
        </div>
        <MpeChannelNote channel={data.channel} />
    {/if}
    <div class="setting-row">
        <span>{$t("module.note.velocity_sensitive")}</span>
        <CheckBox bind:checked={data.velocitySensitive} />
    </div>
    {#if !data.velocitySensitive}
        <div class="setting-row">
            <span>{$t("module.note.fixed_velocity")}</span>
            <NumericUpDown bind:value={data.fixedVelocity} min={1} max={127} />
        </div>
    {:else}
        <div class="setting-row">
            <span>{$t("module.note.poly_aftertouch")}</span>
            <CheckBox bind:checked={data.polyAftertouch} />
        </div>
    {/if}
    {#if $hasTouch}
        <div class="setting-row">
            <span>{$t("module.note.mpe")}</span>
            <CheckBox bind:checked={data.mpe} />
        </div>
        {#if data.mpe}
            <!-- X bends to the notes slid onto (within the zone's bend range), sends a CC or nothing; the
                 in-tune width is the dead zone for both -->
            <MpeSlideControls bind:x={data.mpeX} bind:y={data.mpeY} bendHint="module.note.mpe_x_bend_hint">
                <div slot="dead-zone" class="setting-row">
                    <span>{$t("module.note.in_tune_label")}</span>
                    <DropDown options={widthOptions} bind:value={data.inTuneWidth} />
                </div>
            </MpeSlideControls>
        {/if}
        <div class="note-text">{$t("module.note.mpe_hint")}</div>
    {/if}
</div>

<div class="module-card">
    <div class="module-card-title">{$t("module.colors")}</div>
    <div class="color-grid">
        <div class="setting-row">
            <span>{$t("module.note.color.root")}</span>
            <ColorPicker bind:value={data.rootColor} label={$t("module.note.color.root")} />
        </div>
        <div class="setting-row">
            <span>{$t("module.note.color.scale")}</span>
            <ColorPicker bind:value={data.scaleColor} label={$t("module.note.color.scale")} />
        </div>
        <div class="setting-row">
            <span>{$t("module.note.color.off_scale")}</span>
            <ColorPicker bind:value={data.offScaleColor} label={$t("module.note.color.off_scale")} />
        </div>
        <div class="setting-row">
            <span>{$t("module.note.color.pressed")}</span>
            <ColorPicker bind:value={data.pressedColor} label={$t("module.note.color.pressed")} />
        </div>
    </div>
    <div class="setting-row">
        <span>{$t("module.note.pressure_color")}</span>
        <CheckBox bind:checked={data.pressureColor} />
    </div>
    <div class="note-text">{$t("module.note.pressure_color_hint")}</div>
</div>

