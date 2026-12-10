<script lang="ts">
    import { actions } from "./actionbodies/ActionRegistry";
    import { ACTION_TYPES } from "$lib/controls/ActionEntry";
    import { createEventDispatcher } from 'svelte';

    export let show: boolean = false;
    export let current: string | undefined = undefined; // Marked as the type already picked

    import {t} from "$lib/translations";

    const dispatch = createEventDispatcher();

    function clickOutside(node: HTMLElement) {
        const handleClick = (event: MouseEvent) => {
            if (!node.contains(event.target as Node)) {
                node.dispatchEvent(new CustomEvent("outclick"));

                setTimeout(() => show = false, 0) // This way, the UI even hides if the Enabling Button was clicked to hide it again
            }
        };

        document.addEventListener("click", handleClick, true);

        return {
            destroy() {
                document.removeEventListener("click", handleClick, true);
            }
        };
    }

    function addAction(actionIdentifier: string): void {
        dispatch('addAction', {
            actionIdentifier: actionIdentifier
        });

        show = false;
    }

    const entries: [string, any][] = ACTION_TYPES.filter((identifier) => actions[identifier] !== undefined)
        .map((identifier) => [identifier, actions[identifier]]);
</script>

{#if show}
    <div class="menu-container" use:clickOutside on:outclick={() => (show = false)}>
        {#each entries as [identifier, ActionClass]}
            <button class="menu-action-item" class:current={identifier === current} on:click={() => addAction(identifier)}>
                <span class="icon-section">
                    <svelte:component this={ActionClass.icon} size={16}/>
                </span>
                <span class="label-section">
                    {$t(ActionClass.description)}
                    {#if ActionClass.hint}<span class="label-hint">{$t(ActionClass.hint)}</span>{/if}
                </span>
            </button>
        {/each}
    </div>
{/if}

<style lang="scss">
    .menu-container {
        position: absolute;
        top: calc(100% + 6px);
        left: 0;
        right: 0;
        z-index: 50;

        max-height: 320px;
        overflow-y: auto;
        padding: 4px;

        border-radius: var(--radius-lg);
        border: 1px solid var(--border-strong);
        background-color: var(--bg-2);
        box-shadow: 0 14px 32px rgba(0, 0, 0, 0.55);

        display: flex;
        flex-direction: column;
        gap: 2px;
    }

    .menu-action-item {
        min-height: 36px;
        width: 100%;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 6px 10px;

        border: none;
        border-radius: var(--radius);
        background: none;
        color: var(--text);
        text-align: left;
        font-size: 0.8rem;

        transition: background-color 0.1s ease, color 0.1s ease;

        &:hover {
            background: var(--accent-soft);
            color: var(--text-strong);

            .icon-section {
                color: var(--accent);
            }
        }

        .icon-section {
            width: 26px;
            height: 26px;
            flex-shrink: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: var(--radius);
            background: rgba(255, 255, 255, 0.04);
            color: var(--muted);
        }

        &.current {
            color: var(--text-strong);

            .icon-section {
                color: var(--bg-0);
                background: var(--text-strong);
            }
        }

        .label-section {
            display: flex;
            flex-direction: column;
            gap: 1px;
            line-height: 1.35;
            user-select: none;
            -webkit-user-select: none;
        }

        .label-hint {
            font-size: 0.7rem;
            color: var(--muted);
        }
    }
</style>
