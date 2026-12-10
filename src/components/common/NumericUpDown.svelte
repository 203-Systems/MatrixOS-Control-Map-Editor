<script lang="ts">
    import { ChevronUp, ChevronDown } from "carbon-icons-svelte"

    export let value: number

    export let min: number, max: number

    $: {
        if (value > max) {
            value = max
        }
        else if (value < min) {
            value = min
        }
    }
</script>

<div class="numeric-up-down-body">
    <input type="number" min="{min}" max="{max}" bind:value={value} pattern="[0-9]*" />

    <div class="numeric-up-down-buttons-container">
        <div class="num-button" on:click={() => value += 1}>
            <ChevronUp size={12}/>
        </div>

        <div class="num-button" on:click={() => value -= 1} on:mouse>
            <ChevronDown size={12}/>
        </div>
    </div>
</div>

<style lang="scss">
    .numeric-up-down-body {
        min-width: 72px;
        height: var(--field-height);

        background: var(--field-bg);
        border: 1px solid var(--field-border);
        border-radius: var(--radius);

        display: flex;
        overflow: hidden;
        transition: border-color 0.12s;

        user-select: none;
        -webkit-user-select: none;

        &:hover, &:focus-within {
            border-color: var(--field-hover);
        }

        input {
            width: 100%;
            min-width: 0;
            outline: 0;
            border: none;
            background: none;
            padding: 0 8px;
            color: var(--text);

            font-family: var(--mono);
            font-size: 0.78rem;

            -moz-appearance: textfield;

            &::-webkit-inner-spin-button, &::-webkit-outer-spin-button {
                -webkit-appearance: none;
                margin: 0;
            }
        }

        .numeric-up-down-buttons-container {
            width: 20px;
            flex-shrink: 0;
            border-left: 1px solid var(--field-border);
            color: var(--muted);
            cursor: pointer;

            .num-button {
                height: 50%;
                display: flex;
                justify-content: center;
                align-items: center;

                &:hover {
                    background-color: rgba(255, 255, 255, 0.08);
                    color: var(--text-strong);
                }
            }
        }
    }
</style>
