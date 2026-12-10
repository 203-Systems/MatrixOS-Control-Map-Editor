<script lang="ts">
    import { ChevronDown, TrashCan } from "carbon-icons-svelte";
    import AddActionMenu from "../AddActionMenu.svelte";
    import ColorPicker from "../common/ColorPicker.svelte";
    import CheckBox from "../common/CheckBox.svelte";
    import type { ActionEntry } from "$lib/controls/ActionEntry";
    import { BASE_COLOR_CONTEXT, actionBlendsByForce, actionHasState, actionIsOneShot, changeEntryType, identifierOf } from "$lib/controls/ActionEntry";
    import { createEventDispatcher, getContext } from "svelte";
    import { readable, type Readable } from "svelte/store";
    import { t } from "$lib/translations";
    import { identity } from "$lib/utils/identity";

    // One action of a button or 5D key: its type, its own settings, and the light and timing around it.
    export let entry: ActionEntry;

    const dispatch = createEventDispatcher();
    let picking = false;

    $: ActionClass = entry.action.constructor as any;
    // The body edits entry.action.data in place; `entry` is invalidated with it.
    $: hasState = entry && actionHasState(entry.action);
    $: oneShot = entry && actionIsOneShot(entry.action);
    // A MIDI or gamepad action: its press color can blend in with the key's force, from the base color.
    $: followsForce = entry && actionBlendsByForce(entry.action);
    $: byForce = followsForce && entry.pressByForce && entry.pressColor !== null;
    const baseColor = getContext<Readable<string | null> | undefined>(BASE_COLOR_CONTEXT) ?? readable(null);
    // An unlit base is the dark of the pad.
    let blendFrom: string | false;
    $: blendFrom = byForce ? ($baseColor ?? "#0d0d10") : false;

    function changeType(identifier: string) {
        if (identifier !== identifierOf(entry.action)) entry = changeEntryType(entry, identifier);
    }
</script>

<div class="entry-card">
    <div class="entry-head">
        <div class="type-picker">
            <button class="type-button" title={$t('module.entry.change_type')} on:click={() => (picking = !picking)}>
                <span class="type-icon"><svelte:component this={ActionClass.icon} size={16}/></span>
                <span class="type-name">{$t(ActionClass.description)}</span>
                <ChevronDown size={16}/>
            </button>
            <AddActionMenu bind:show={picking} current={identifierOf(entry.action)} on:addAction={(e) => changeType(e.detail.actionIdentifier)}/>
        </div>
        <button class="remove" title={$t('module.entry.remove')} on:click={() => dispatch('remove')}>
            <TrashCan size={16}/>
        </button>
    </div>

    <div class="entry-body">
        {#key identity(entry.action)}
            <svelte:component this={ActionClass.body} bind:data={entry.action.data} on:removeAction={() => dispatch('remove')}/>
        {/key}
    </div>

    <div class="entry-light">
        <div class="light-field">
            <span>{$t('module.entry.press_color')}</span>
            <ColorPicker bind:value={entry.pressColor} allowNone compact gradient={blendFrom} label={$t('module.entry.press_color')}/>
        </div>
        {#if hasState}
            <div class="light-field">
                <span>{$t('module.entry.state_color')}</span>
                <ColorPicker bind:value={entry.stateColor} allowNone compact label={$t('module.entry.state_color')}/>
            </div>
        {/if}
        {#if followsForce}
            <div class="light-field by-force" class:unavailable={entry.pressColor === null}>
                <CheckBox checked={byForce} disabled={entry.pressColor === null}
                          on:changed={(e) => (entry.pressByForce = e.detail.checked)}/>
                <div class="by-force-text">
                    <span class="by-force-title">{$t('module.entry.by_force')}</span>
                    <span class="by-force-hint">{entry.pressColor === null ? $t('module.entry.by_force_needs_color') : $t('module.entry.by_force_hint')}</span>
                </div>
            </div>
        {/if}
        {#if oneShot}
            <div class="light-field fires">
                <span>{$t('module.entry.fires')}</span>
                <div class="segmented">
                    <button class:active={entry.trigger === 0} on:click={() => (entry.trigger = 0)}>{$t('module.entry.fires_press')}</button>
                    <button class:active={entry.trigger === 1} on:click={() => (entry.trigger = 1)}>{$t('module.entry.fires_release')}</button>
                </div>
            </div>
        {/if}
    </div>
</div>

<style lang="scss">
    .entry-card {
        border: 1px solid var(--border);
        border-radius: var(--radius-lg);
        background: var(--bg-2);
        transition: border-color 0.15s;

        &:hover {
            border-color: var(--border-strong);
        }
    }

    .entry-head {
        height: 34px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        padding: 0 4px 0 6px;
        border-bottom: 1px solid var(--border);
    }

    .type-picker {
        position: relative;
        flex: 1;
        min-width: 0;
    }

    .type-button {
        max-width: 100%;
        height: 26px;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 0 6px 0 2px;
        border: 1px solid transparent;
        border-radius: var(--radius);
        background: none;
        color: var(--text-strong);
        font-size: 0.78rem;
        font-weight: 600;

        &:hover {
            border-color: var(--border-strong);
            background: rgba(255, 255, 255, 0.03);
        }

        .type-icon {
            width: 22px;
            height: 22px;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            border-radius: var(--radius-sm);
            background: var(--bg-3);
            color: var(--text);
        }

        .type-name {
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }

        :global(svg:last-child) {
            flex-shrink: 0;
            color: var(--muted);
        }
    }

    .remove {
        width: 26px;
        height: 26px;
        display: flex;
        align-items: center;
        justify-content: center;
        border: none;
        border-radius: var(--radius);
        background: none;
        color: var(--muted);

        &:hover {
            color: #ffb3b3;
            background: var(--danger-soft);
        }
    }

    /* The action's own settings, without its old card around them */
    .entry-body {
        :global(.action-body) {
            border: none;
            background: none;
        }

        :global(.action-header) {
            display: none;
        }
    }

    .entry-light {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 16px;
        padding: 7px 12px 8px;
        border-top: 1px solid var(--border);
        background: rgba(255, 255, 255, 0.015);
    }

    .light-field {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 0.72rem;
        color: var(--muted);

        &.by-force {
            flex-basis: 100%;
            gap: 10px;

            .by-force-text {
                display: flex;
                flex-direction: column;
                gap: 1px;
                min-width: 0;
            }

            .by-force-title {
                color: var(--text);
            }

            .by-force-hint {
                color: var(--faint);
                font-size: 0.68rem;
            }

            &.unavailable .by-force-title {
                color: var(--muted);
            }
        }

        &.fires {
            flex-basis: 100%;
            justify-content: space-between;

            .segmented {
                width: 150px;

                button {
                    height: 22px;
                    font-size: 0.72rem;
                }
            }
        }
    }
</style>
