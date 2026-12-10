<script lang="ts">
    import { ChevronLeft, ChevronDown } from "carbon-icons-svelte";
    import { createEventDispatcher } from 'svelte';

    import {t} from "$lib/translations";

    const dispatch = createEventDispatcher();

    export let options: 
        | Array<string | { key: string; value: string }>
        | { [key: string]: string }
        | Map<string|number, string>;
    export let value: any;
    export let translate: boolean = true; // Option texts are i18n keys

    let dropdownMain: HTMLDivElement;
    let expanded: boolean = false;

    function clickOutside(node) {
        const handleClick = (event) => {
            if (!node.contains(event.target)) {
                node.dispatchEvent(new CustomEvent("outclick"));
                setTimeout(() => expanded = false, 0);
            }
        };

        document.addEventListener("click", handleClick, true);

        return {
            destroy() {
                document.removeEventListener("click", handleClick, true);
            }
        };
    }

    function selectOption(selectedOption: any) {
        value = selectedOption;
        expanded = false;
        dispatch('changed', { option: selectedOption });
    }

    let parsedOptions: { key: number | string; value: string }[] = [];

$: {
    if (options instanceof Map) {
        // For a Map, just keep keys as they are. If they are numeric, they remain numbers.
        parsedOptions = Array.from(options.entries()).map(([k, v]) => ({ key: k, value: v }));
    } else if (Array.isArray(options)) {
        // If it's an array, it can be strings or {key,value} objects
        parsedOptions = options.map((opt) => {
            if (typeof opt === 'string') {
                return { key: opt, value: opt };
            } else {
                // Assuming opt is { key: string|number; value: string }
                return opt;
            }
        });
    } else if (options && typeof options === 'object') {
        // If it's a plain object/dictionary:
        // Attempt to convert keys to numbers if possible to maintain numeric keys.
        parsedOptions = Object.entries(options).map(([k, v]) => {
            const numericKey = Number(k);
            return !isNaN(numericKey) ? { key: numericKey, value: v } : { key: k, value: v };
        });
    } else {
        parsedOptions = [];
    }
}
    function getDisplayValue(selectedValue: any): string {
    if (!parsedOptions || parsedOptions.length === 0) return String(selectedValue);

    const found = parsedOptions.find(option => {
        if (typeof option === 'object') {
            return option.key === selectedValue;
        } else {
            return option === selectedValue;
        }
    });

    if (!found) return String(selectedValue);

    const text = typeof found === 'object' ? found.value : found;
    return translate ? $t(text) : text;
}


</script>

<div class="dropdown-body">
    <div class="dropdown-main" bind:this={dropdownMain} on:click={() => expanded = !expanded}>
        <div class="dropdown-selection-display">
            <span>{getDisplayValue(value)}</span>
        </div>

        <div class="dropdown-button">
            {#if expanded}
                <ChevronDown size={12}/>
            {:else}
                <ChevronLeft size={12}/>
            {/if}
        </div>
    </div>

    {#if expanded}
        <div class="option-selector" style="width: {dropdownMain?.clientWidth + 20 || 140}px" use:clickOutside on:outclick={() => expanded = false}>
            {#each parsedOptions as option}
                <div class="selectable-option" on:click={() => selectOption(option.key)}>
                    <span>{translate ? $t(option.value) : option.value}</span>
                </div>
            {/each}
        </div>
    {/if}
</div>

<style lang="scss">
    .dropdown-body {
        min-width: 130px;
        height: var(--field-height);
        background: var(--field-bg);
        border: 1px solid var(--field-border);
        border-radius: var(--radius);
        user-select: none;
        transition: border-color 0.12s;

        &:hover {
            border-color: var(--field-hover);
        }

        .dropdown-main {
            height: 100%;
            display: grid;
            grid-template-columns: 1fr 22px;
            cursor: pointer;
            overflow: hidden;

            .dropdown-selection-display {
                display: flex;
                align-items: center;
                padding: 0 8px;
                font-size: 0.8rem;
                color: var(--text);
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                min-width: 0;

                span {
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
            }

            .dropdown-button {
                display: flex;
                justify-content: center;
                align-items: center;
                color: var(--muted);
                border-left: 1px solid var(--field-border);
            }
        }

        .option-selector {
            position: fixed;
            z-index: 1000;
            margin-top: 6px;
            margin-left: -10px;
            padding: 4px;
            max-height: 240px;
            overflow-y: auto;
            background: var(--bg-2);
            border: 1px solid var(--border-strong);
            border-radius: var(--radius-lg);
            display: flex;
            flex-direction: column;
            gap: 2px;
            box-shadow: 0 12px 28px rgba(0, 0, 0, 0.5);

            .selectable-option {
                min-height: 28px;
                display: flex;
                align-items: center;
                padding: 0 8px;
                border-radius: var(--radius);
                cursor: pointer;
                color: var(--text);

                span {
                    font-size: 0.8rem;
                }

                &:hover {
                    background-color: var(--accent-soft);
                    color: var(--accent);
                }
            }
        }
    }
</style>
