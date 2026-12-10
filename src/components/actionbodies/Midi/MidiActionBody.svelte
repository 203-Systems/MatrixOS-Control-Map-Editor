<script lang="ts">
    import type { MidiActionData } from "./MidiActionData";
    import { AnalogSource, MidiType, MidiTypeMap, AnalogSourceMap, MPE_SOURCES } from "./MidiActionData";
    import { mpeSlideRange, mpeX, mpeY } from "./MidiActionData";
    import MpeSlideControls from "../../common/MpeSlideControls.svelte";
    import MpeZonePicker from "../../common/MpeZonePicker.svelte";
    import MpeChannelNote from "../../common/MpeChannelNote.svelte";
    import { hasTouch } from "$lib/editor/DeviceModel";
    import { MPE_LOWER_ZONE, MPE_UPPER_ZONE, asZone, mpeZones, playingZone, zoneBend } from "$lib/editor/MpeZones";
    import ActionTemplate from "../ActionTemplate.svelte";
    import DropDown from "../../common/DropDown.svelte";
    import {createEventDispatcher} from 'svelte';
    import NumericUpDown from "../../common/NumericUpDown.svelte";
    import FloatUpDown from "../../common/FloatUpDown.svelte";
    import CheckBox from "../../common/CheckBox.svelte";
    import {MidiAction, SysexToByteArray} from "./MidiAction";
    import '../Action.css';

    import {t} from "$lib/translations";

    const dispatch = createEventDispatcher();
    
    export let data: MidiActionData;

    let sysexParseResult: Uint8Array | Error | null = null;

    function sysexUpdated(type: MidiType, sysex?: string | null) {
        if (type !== MidiType.Sysex) {
            sysexParseResult = null;
            return;
        }

        sysexParseResult = SysexToByteArray(sysex);
    }


    function changeMidiActionType(type: MidiType): void {
        console.log("Changing type to " + type);
        data.type = type;
        switch (type) {
            case MidiType.Note:
                data.data = {
                    channel: 1,
                    note: 60,
                    source: AnalogSource.KeyForce,
                    begin: 0,
                    end: 127,
                }
                break;

            case MidiType.ControlChange:
                data.data = {
                    channel: 1,
                    control: 0,
                    source: AnalogSource.KeyForce,
                    begin: 0,
                    end: 127,
                }
                break;

            case MidiType.ProgramChange:
                data.data = {
                    channel: 1,
                    control: 0,
                }
                break;

            case MidiType.ChannelPressure:
                data.data = {
                    channel: 1,
                    source: AnalogSource.KeyForce,
                    begin: 0,
                    end: 127,
                }
                break;
            
            case MidiType.PitchBend:
                data.data = {
                    channel: 1,
                    source: AnalogSource.KeyForce,
                    begin: 0.0, // Range is -1.0 to 1.0
                    end: 1.0,
                }
                break;

            case MidiType.RPN:
            case MidiType.NRPN:
                data.data = {
                    channel: 1,
                    control: 0,
                    source: AnalogSource.Persistent,
                    begin: 0,
                    end: 16383,
                }
                break;

            case MidiType.Sysex:
                data.data = {
                    sysex: "0xF0 0xF7",
                }
                break;

            case MidiType.Start:
            case MidiType.Continue:
            case MidiType.Stop:
            case MidiType.Reset:
                data.data = null;
                break;

            default:
                console.log("unknown type");
        }
    }

  $: sysexUpdated(data?.type, (data?.data as { sysex?: string } | null)?.sysex);

    // ---- MPE, for a note the key plays ----

    // A note's fields: { channel, note, source, begin, end, mpe?, slideRange?, mpeX?, mpeY? }
    // MPE needs a touch surface (Mystrix 2): elsewhere the switch is hidden and the note plays plainly.
    $: note = data.data as any;
    $: mpeAvailable = $hasTouch && data.type === MidiType.Note && MPE_SOURCES.includes(Number(note?.source));
    $: mpeOn = mpeAvailable && !!note?.mpe;
    // The zone it plays in, for its bend range (the lower one when none is on: it says so anyway).
    $: slideZone = playingZone($mpeZones, note?.channel) || MPE_LOWER_ZONE;

    // On, the channel becomes a zone: the upper zone stays, anything else is the lower zone.
    // Off, the channel stays what it is.
    function setMpe(on: boolean) {
        const fields = data.data as any;
        fields.mpe = on;
        if (on) {
            fields.channel = asZone(fields.channel);
            // What the finger does on a touch surface starts at its defaults: a key bends 2, X bend, Y CC 74.
            fields.slideRange = mpeSlideRange(fields);
            fields.mpeX = mpeX(fields);
            fields.mpeY = mpeY(fields);
        }
        data = data;
    }

    // A source that cannot carry MPE turns it off, so it never comes back on by itself.
    function noteSourceChanged(source: number) {
        if (!MPE_SOURCES.includes(Number(source))) {
            (data.data as any).mpe = false;
            data = data;
        }
    }
</script>

<ActionTemplate actionTitle={$t('midi.title')} on:removeAction={() => dispatch('removeAction')}>
    <div class="action-settings">
        <div class="action-setting-slot">
            <span>{$t('midi.body.message_type')}</span>

            <DropDown options={MidiTypeMap} bind:value={data.type} on:changed={e => changeMidiActionType(e.detail.option)}/>
        </div>

        {#if data.type === MidiType.Note}
            {#if mpeOn}
                <MpeZonePicker bind:zone={data.data.channel} rowClass="action-setting-slot" inset={12}/>
            {:else}
                <div class="action-setting-slot">
                    <span>{$t('midi.body.channel')}</span>
                    <NumericUpDown bind:value={data.data.channel} min={1} max={16}/>
                </div>
                <MpeChannelNote channel={note?.channel} inset={12}/>
            {/if}

            <div class="action-setting-slot">
                <span>{$t('midi.body.note')}</span>

                <NumericUpDown bind:value={data.data.note} min={0} max={127}/>
            </div>

            <div class="action-setting-slot">
                <span>{$t('midi.body.velocity_source')}</span>

                <DropDown options={AnalogSourceMap} bind:value={data.data.source} on:changed={(e) => noteSourceChanged(e.detail.option)}/>
            </div>

            {#if data.data.source === AnalogSource.KeyForce || data.data.source === AnalogSource.Momentary || data.data.source === AnalogSource.Toggle}
                <div class="action-setting-slot">
                    <span>{$t('midi.body.velocity_range')}</span>

                    <NumericUpDown bind:value={data.data.begin} min={0} max={127}/>
                    <NumericUpDown bind:value={data.data.end} min={0} max={127}/>
                </div>
            {:else if data.data.source === AnalogSource.Persistent}
                <div class="action-setting-slot">
                    <span>{$t('midi.body.velocity_value')}</span>
                    <NumericUpDown bind:value={data.data.end} min={0} max={127}/>
                </div>
            {/if}

            {#if mpeAvailable}
                <div class="action-setting-slot option-row">
                    <CheckBox checked={mpeOn} on:changed={(e) => setMpe(e.detail.checked)}/>
                    <div class="option-text">
                        <span class="option-title">{$t('midi.body.mpe')}</span>
                        <span class="option-hint">{$t('midi.body.mpe_hint')}</span>
                    </div>
                </div>

                {#if mpeOn}
                    <!-- What the finger does on the touch surface -->
                    <div class="mpe-touch">
                        <MpeSlideControls bind:x={data.data.mpeX} bind:y={data.data.mpeY} rowClass="action-setting-slot" hintInset={0}
                                          bendHint={slideZone === MPE_UPPER_ZONE ? 'midi.body.mpe_slide_hint_upper' : 'midi.body.mpe_slide_hint_lower'}
                                          bendHintValues={{ range: String(zoneBend($mpeZones, slideZone)) }}>
                            <div slot="bend" class="action-setting-slot">
                                <span>{$t('midi.body.mpe_slide_range')}</span>
                                <div class="with-unit">
                                    <NumericUpDown bind:value={data.data.slideRange} min={1} max={96}/>
                                    <span class="unit">{$t('midi.body.mpe_semitones')}</span>
                                </div>
                            </div>
                        </MpeSlideControls>

                        <div class="slot-hint touch-hint">{$t('midi.body.mpe_touch_hint')}</div>
                    </div>
                {/if}
            {/if}

        {:else if data.type === MidiType.ControlChange}
            <div class="action-setting-slot">
                <span>{$t('midi.body.channel')}</span>
                <NumericUpDown bind:value={data.data.channel} min={1} max={16}/>
            </div>
            <MpeChannelNote channel={note?.channel} inset={12}/>
            
            <div class="action-setting-slot">
                <span>{$t('midi.body.control')}</span>

                <NumericUpDown bind:value={data.data.control} min={0} max={127}/>
            </div>

            <div class="action-setting-slot">
                <span>{$t('midi.body.value_source')}</span>

                <DropDown options={AnalogSourceMap} bind:value={data.data.source}/>
            </div>

            {#if data.data.source === AnalogSource.KeyForce || data.data.source === AnalogSource.Momentary || data.data.source === AnalogSource.Toggle}
                <div class="action-setting-slot">
                    <span>{$t('midi.body.value_range')}</span>

                    <NumericUpDown bind:value={data.data.begin} min={0} max={127}/>
                    <NumericUpDown bind:value={data.data.end} min={0} max={127}/>
                </div>
            {:else if data.data.source === AnalogSource.Persistent}
                <div class="action-setting-slot">
                    <span>{$t('midi.body.value')}</span>
                    <NumericUpDown bind:value={data.data.end} min={0} max={127}/>
                </div>
            {/if}

        {:else if data.type === MidiType.ProgramChange}
            <div class="action-setting-slot">
                <span>{$t('midi.body.channel')}</span>
                <NumericUpDown bind:value={data.data.channel} min={1} max={16}/>
            </div>
            <MpeChannelNote channel={note?.channel} inset={12}/>
            
            <div class="action-setting-slot">
                <span>{$t('midi.body.control')}</span>

                <NumericUpDown bind:value={data.data.control} min={0} max={127}/>
            </div>

        {:else if data.type === MidiType.ChannelPressure}
            <div class="action-setting-slot">
                <span>{$t('midi.body.channel')}</span>
                <NumericUpDown bind:value={data.data.channel} min={1} max={16}/>
            </div>
            <MpeChannelNote channel={note?.channel} inset={12}/>

            <div class="action-setting-slot">
                <span>{$t('midi.body.velocity_source')}</span>

                <DropDown options={AnalogSourceMap} bind:value={data.data.source}/>
            </div>

            {#if data.data.source === AnalogSource.KeyForce || data.data.source === AnalogSource.Momentary || data.data.source === AnalogSource.Toggle}
                <div class="action-setting-slot">
                    <span>{$t('midi.body.velocity_range')}</span>

                    <NumericUpDown bind:value={data.data.begin} min={0} max={127}/>
                    <NumericUpDown bind:value={data.data.end} min={0} max={127}/>
                </div>
            {:else if data.data.source === AnalogSource.Persistent}
                <div class="action-setting-slot">
                    <span>{$t('midi.body.velocity_value')}</span>
                    <NumericUpDown bind:value={data.data.end} min={0} max={127}/>
                </div>
            {/if}
        {:else if data.type === MidiType.PitchBend}
            <div class="action-setting-slot">
                <span>{$t('midi.body.channel')}</span>
                <NumericUpDown bind:value={data.data.channel} min={1} max={16}/>
            </div>
            <MpeChannelNote channel={note?.channel} inset={12}/>

            <div class="action-setting-slot">
                <span>{$t('midi.body.pitch_source')}</span>

                <DropDown options={AnalogSourceMap} bind:value={data.data.source}/>
            </div>

            {#if data.data.source === AnalogSource.KeyForce || data.data.source === AnalogSource.Momentary || data.data.source === AnalogSource.Toggle}
                <div class="action-setting-slot">
                    <span>{$t('midi.body.pitch_range')}</span>

                    <FloatUpDown bind:value={data.data.begin} min={-1.0} max={1.0}/>
                    <FloatUpDown bind:value={data.data.end} min={-1.0} max={1.0}/>
                </div>
            {:else if data.data.source === AnalogSource.Persistent}
                <div class="action-setting-slot">
                    <span>{$t('midi.body.pitch')}</span>
                    <FloatUpDown bind:value={data.data.end} min={-1.0} max={1.0}/>
                </div>
            {/if}
        {:else if data.type === MidiType.RPN || data.type === MidiType.NRPN}
            <div class="action-setting-slot">
                <span>{$t('midi.body.channel')}</span>
                <NumericUpDown bind:value={data.data.channel} min={1} max={16}/>
            </div>
            <MpeChannelNote channel={note?.channel} inset={12}/>

            <div class="action-setting-slot">
                <span>{$t('midi.body.control')}</span>

                <NumericUpDown bind:value={data.data.control} min={0} max={16383}/>
            </div>

            <div class="action-setting-slot">
                <span>{$t('midi.body.value_source')}</span>

                <DropDown options={AnalogSourceMap} bind:value={data.data.source}/>
            </div>

            {#if data.data.source === AnalogSource.KeyForce || data.data.source === AnalogSource.Momentary || data.data.source === AnalogSource.Toggle}
                <div class="action-setting-slot">
                    <span>{$t('midi.body.value_range')}</span>

                    <NumericUpDown bind:value={data.data.begin} min={0} max={16383}/>
                    <NumericUpDown bind:value={data.data.end} min={0} max={16383}/>
                </div>
            {:else if data.data.source === AnalogSource.Persistent}
                <div class="action-setting-slot">
                    <span>{$t('midi.body.value')}</span>
                    <NumericUpDown bind:value={data.data.end} min={0} max={16383}/>
                </div>
            {/if}
        {:else if data.type === MidiType.Sysex}
            <div class="action-setting-slot">
                <span>{$t('midi.body.data')}</span>

                <textarea class="sysex-input {sysexParseResult instanceof Error ? 'sysex-input-error' : ''}" bind:value={data.data.sysex}/>
            </div>
            {#if sysexParseResult instanceof Error}
            <div class="action-error-box">
                <span>{sysexParseResult.message}</span>
            </div>
            {/if}
        {:else if data.type === MidiType.Start || data.type === MidiType.Continue || data.type === MidiType.Stop || data.type === MidiType.Reset}
            <!-- No additional settings -->
        {:else}
            <div class="action-setting-slot">
                <span>{$t('midi.body.unknown_type')}</span>
            </div>
        {/if}

    </div>
</ActionTemplate>

<style lang="scss"> 
    /* A switch with its name and a line on what it does, like the press color's force blend */
    .option-row {
        justify-content: flex-start;
        gap: 10px;
        padding-top: 4px;
        padding-bottom: 4px;

        .option-text {
            display: flex;
            flex-direction: column;
            gap: 1px;
            min-width: 0;
        }

        .option-title {
            color: var(--text);
        }

        .option-hint {
            color: var(--faint);
            font-size: 0.68rem;
            line-height: 1.35;
        }
    }

    /* The finger's X and Y, set in a little from the MPE switch they belong to */
    .mpe-touch {
        display: flex;
        flex-direction: column;
        gap: 2px;
        margin: 0 12px 4px 34px;
        padding-left: 10px;
        border-left: 1px solid var(--border);

        :global(.action-setting-slot) {
            padding: 0;
        }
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

    .slot-hint {
        margin-top: -4px;
        padding-bottom: 4px;
        color: var(--faint);
        font-size: 0.68rem;
        line-height: 1.35;

        &.touch-hint {
            margin-top: 4px;
        }
    }

    .sysex-input {
        box-sizing: border-box;  /* includes padding and border in the overall height */
        min-height: 32px;
        height: 32px;
        margin-top: 4px;
        margin-bottom: 4px;
        max-width: 240px;
        border-radius: var(--radius);
        background: var(--field-bg);
        border: 1px solid var(--field-border);
        padding: 8px;
        resize: vertical; /* disables the manual resize handle */
        overflow: hidden; /* hides the scrollbar */
        white-space: pre-wrap; /* preserves and wraps whitespace */

        font-family: var(--sans);
        font-size: 0.8rem;

        transition: background-color 0.3s ease, color 0.3s ease, border 0.3s ease;

        
        &:focus {
            outline: none;
            box-shadow: none;
            border-color: inherit; /* or set it to your desired color */
        }
    }

    
    .sysex-input-error
    {
        background-color: var(--danger-soft);
        color: #ffb3b3;
        border: 1px solid rgba(255, 107, 107, 0.5);
    }

    .action-error-box {
        background-color: var(--danger-soft);
        color: #ffb3b3;
        border: 1px solid rgba(255, 107, 107, 0.3);
        display: flex;
        justify-content: space-between;
        align-items: center;
        box-sizing: border-box;
        padding: 12px 12px;
        margin-left: 10px;
        margin-right: 10px;
        margin-bottom: 6px;
        border-radius: var(--radius);

        font-family: var(--sans);
        font-size: 0.8rem;

        span {    
            text-align: center;
        }
    }
</style>
