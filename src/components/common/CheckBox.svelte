<script lang="ts">
    import { createEventDispatcher } from 'svelte';

    const dispatch = createEventDispatcher();

    export let checked: boolean
    export let text: string = ""
    export let disabled: boolean = false

    function changed(): void {
        if (disabled) return
        checked = !checked
        dispatch('changed', { checked: checked })
    }
</script>

<div class="checkbox-body" class:disabled>
    <div class="checkbox" class:checked={checked} on:click={() => changed()} role="switch" aria-checked={checked} aria-disabled={disabled}>
        <div class="inner-checkbox" class:checked={checked}></div>
    </div>

    {#if text !== ""}
        <span>{text}</span>
    {/if}
</div>

<style lang="scss">
    .checkbox-body {
        display: flex;
        align-items: center;
        user-select: none;
        -webkit-user-select: none;

        .checkbox {
            width: 32px;
            height: 18px;
            padding: 2px;
            border-radius: var(--radius);
            background: var(--field-bg);
            border: 1px solid var(--field-border);
            cursor: pointer;
            transition: background 0.15s, border-color 0.15s;

            &:hover {
                border-color: var(--field-hover);
            }

            &.checked {
                background: var(--text-strong);
                border-color: var(--text-strong);
            }

            .inner-checkbox {
                width: 12px;
                height: 12px;
                border-radius: var(--radius-sm);
                background: var(--muted);
                transition: transform 0.15s ease, background 0.15s ease;

                &.checked {
                    transform: translateX(14px);
                    background: var(--bg-0);
                }
            }
        }

        span {
            margin-left: 0.6rem;
            font-size: 0.8rem;
        }

        &.disabled {
            opacity: 0.4;

            .checkbox {
                cursor: default;
            }
        }
    }
</style>
