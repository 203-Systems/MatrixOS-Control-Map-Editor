<script lang="ts">
    import ActionTemplate from "../ActionTemplate.svelte";
    import GamepadPickerSheet from "./GamepadPickerSheet.svelte";
    import { createEventDispatcher } from 'svelte';
    import { AnalogSource, GamepadKeycode as G } from "./GamepadActionData";
    import { ACROSS_AXES, AXES, BUTTON_NAMES, DPAD_NAMES, DPAD_VECTORS, TRIGGER_AXES, isAxis, isButton, sayAxisValue } from "./GamepadCatalog";
    import { ChevronRight } from "carbon-icons-svelte";
    import '../Action.css';

    import { t } from "$lib/translations";

    const dispatch = createEventDispatcher();

    // { key, analog, begin, end, dpad }: begin is sent on release, end on a full press (see GamepadAction)
    export let data: any;

    let sheetOpen = false;

    function picked(event: CustomEvent<any>) {
        const choice = event.detail;
        data.key = choice.key;
        if (choice.dpad !== undefined) data.dpad = choice.dpad;
        if (choice.analog !== undefined) data.analog = choice.analog;
        if (choice.begin !== undefined) data.begin = choice.begin;
        if (choice.end !== undefined) data.end = choice.end;
        sheetOpen = false;
    }

    $: buttonName = (n: number) => BUTTON_NAMES[n] ? `${$t('gamepad.button_n', { num: n })} · ${BUTTON_NAMES[n]}` : $t('gamepad.button_n', { num: n });

    // ---- What is picked, in words ----

    $: key = data?.key === undefined || data?.key === null ? undefined : Number(data.key);
    $: axis = key !== undefined && isAxis(key) ? AXES[key] : undefined;
    // A trigger reads 0% released to 100% fully pressed, a stick -100% to +100% around the middle.
    $: say = (value: number) => sayAxisValue($t, Number(key), value);
    $: title = key === undefined ? $t('gamepad.no_key_selected')
        : isButton(key) ? buttonName(key - G.GAMEPAD_1 + 1)
        : key === G.GAMEPAD_DPAD ? `${$t('gamepad.dpad')} · ${$t(DPAD_NAMES[Number(data.dpad)] ?? 'gamepad.dpad.centered')}`
        : axis ? `${$t(axis.name)}` : String(key);
    $: subtitle = axis
        ? `${$t('gamepad.released')} ${say(data.begin)} → ${$t('gamepad.pressed')} ${say(data.end)} · ` +
          $t(Number(data.analog) === AnalogSource.KeyForce ? 'gamepad.source_force' : 'gamepad.source_binary')
        : key === undefined ? $t('gamepad.choose_hint') : $t('gamepad.change_hint');

    // ---- Its icon ----

    $: buttonNumber = key !== undefined && isButton(key) ? key - G.GAMEPAD_1 + 1 : 0;
    $: shoulder = buttonNumber === 5 || buttonNumber === 6;
    $: dpadVector = key === G.GAMEPAD_DPAD ? DPAD_VECTORS[Number(data.dpad)] : undefined;
    $: trigger = key !== undefined && TRIGGER_AXES.has(key);
    // Where a stick's tip goes on a full press: its range's way, across or up and down
    $: toward = Math.sign(Number(data?.end) - Number(data?.begin));
    $: tip = axis && !trigger ? (ACROSS_AXES.has(Number(key)) ? [toward, 0] : [0, toward]) : [0, 0];
</script>

<ActionTemplate actionTitle={$t('gamepad.title')} on:removeAction={() => dispatch('removeAction')}>
    <div class="action-settings pad-field">
        <button class="pick-field" class:empty={key === undefined} aria-haspopup="dialog" on:click={() => (sheetOpen = true)}>
            <span class="glyph" aria-hidden="true">
                <svg viewBox="0 0 40 40">
                    {#if key === undefined}
                        <circle class="ghost" cx="20" cy="20" r="14"/>
                        <text x="20" y="24.5">?</text>
                    {:else if dpadVector}
                        {#each [[0, -1], [1, 0], [0, 1], [-1, 0]] as arm}
                            <rect class:on={(arm[0] !== 0 && arm[0] === dpadVector[0]) || (arm[1] !== 0 && arm[1] === dpadVector[1])}
                                  x={20 + arm[0] * 9 - 5} y={20 + arm[1] * 9 - 5} width="10" height="10" rx="1.5"/>
                        {/each}
                        <rect x="15" y="15" width="10" height="10"/>
                    {:else if trigger}
                        <path class="on" d="M 9 30 V 16 C 9 10 14 7 20 7 C 26 7 31 10 31 16 V 30 Z"/>
                        <text class="dark" x="20" y="24">{key === G.GAMEPAD_RY_AXIS ? "LT" : "RT"}</text>
                    {:else if axis}
                        <circle class="ring" cx="20" cy="20" r="15"/>
                        <circle class="on" cx={20 + tip[0] * 7} cy={20 + tip[1] * 7} r="7"/>
                    {:else if shoulder}
                        <rect class="on" x="5" y="13" width="30" height="14" rx="5"/>
                        <text class="dark" x="20" y="23.5">{BUTTON_NAMES[buttonNumber]}</text>
                    {:else}
                        <circle class="on" cx="20" cy="20" r="14"/>
                        <text class="dark" class:small={String(BUTTON_NAMES[buttonNumber] ?? buttonNumber).length > 2}
                              x="20" y="24">{BUTTON_NAMES[buttonNumber] ?? buttonNumber}</text>
                    {/if}
                </svg>
            </span>
            <span class="pick-text">
                <span class="pick-name">{title}</span>
                <span class="pick-sub">{subtitle}</span>
            </span>
            <ChevronRight size={16}/>
        </button>
    </div>
</ActionTemplate>

{#if sheetOpen}
    <GamepadPickerSheet current={data} on:pick={picked} on:close={() => (sheetOpen = false)}/>
{/if}

<style lang="scss">
    .pad-field {
        gap: 8px;
        padding: 10px 12px 12px;
    }

    /* One big field showing the control; the sheet opens from it */
    .pick-field {
        display: flex;
        align-items: center;
        gap: 12px;
        width: 100%;
        padding: 8px 10px;
        border: 1px solid var(--field-border);
        border-radius: var(--radius-lg);
        background: var(--field-bg);
        color: var(--muted);
        text-align: left;
        cursor: pointer;
        transition: border-color 0.12s, background 0.12s;

        &:hover,
        &:focus-visible {
            border-color: var(--field-hover);
            background: rgba(255, 255, 255, 0.03);
            color: var(--text-strong);
            outline: none;
        }

        &.empty {
            border-style: dashed;
        }

        > :global(svg) {
            margin-left: auto;
            flex-shrink: 0;
        }
    }

    .glyph {
        width: 46px;
        height: 46px;
        flex-shrink: 0;
        display: flex;
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 6px;
        background: #1a1a1f;

        svg {
            width: 100%;
            height: 100%;
        }

        rect, circle, path {
            fill: #2a2a31;
            stroke: rgba(255, 255, 255, 0.2);
            stroke-width: 1;

            &.on {
                fill: #fafafa;
                stroke: #fafafa;
            }
        }

        .ring {
            fill: #121216;
        }

        .ghost {
            fill: none;
            stroke-dasharray: 3 3;
        }

        text {
            fill: var(--muted);
            font-family: var(--mono);
            font-size: 12px;
            font-weight: 700;
            text-anchor: middle;

            &.dark {
                fill: #0d0d10;
                font-size: 10px;
            }

            &.small {
                font-size: 6.5px;
            }
        }
    }

    .pick-text {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
    }

    .pick-name {
        color: var(--text-strong);
        font-size: 0.84rem;
        font-weight: 600;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .pick-field.empty .pick-name {
        color: var(--muted);
    }

    .pick-sub {
        color: var(--muted);
        font-size: 0.7rem;
        line-height: 1.4;
    }
</style>
