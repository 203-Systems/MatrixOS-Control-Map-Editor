<script lang="ts">
    import { Add, TrashCan } from "carbon-icons-svelte";
    import CheckBox from "../../common/CheckBox.svelte";
    import ActionList from "../../modules/ActionList.svelte";
    import type { MultiActionData, MultiMode } from "./MultiAction";
    import { MultiModes, MAX_OPTIONS } from "./MultiAction";
    import { t } from "$lib/translations";

    export let data: MultiActionData;

    function setMode(mode: MultiMode) {
        data.mode = mode;
    }

    function addOption() {
        if (data.options.length < MAX_OPTIONS) data.options = [...data.options, []];
    }

    function removeOption(index: number) {
        data.options.splice(index, 1);
        if (data.options.length === 0) data.options.push([]);
        data.options = data.options;
    }
</script>

<div class="multi-body">
    <div class="segmented">
        {#each MultiModes as mode}
            <button class:active={data.mode === mode} on:click={() => setMode(mode)}>{$t(`multi.mode.${mode}`)}</button>
        {/each}
    </div>
    <div class="multi-hint">{$t(`multi.mode_hint.${data.mode}`)}</div>
    {#if data.mode === "cycle"}
        <div class="multi-flag">
            <span>{$t("multi.reset_on_layer_change")}</span>
            <CheckBox bind:checked={data.resetOnLayerChange} />
        </div>
    {:else}
        <div class="multi-flag">
            <span>{$t("multi.no_repeat")}</span>
            <CheckBox bind:checked={data.noRepeat} />
        </div>
    {/if}

    {#each data.options as _, index}
        <div class="multi-option">
            <div class="option-head">
                <span class="option-title">{$t("multi.option", { number: index + 1 })}</span>
                {#if data.options.length > 1}
                    <button class="option-remove" title={$t("multi.remove_option")} on:click={() => removeOption(index)}>
                        <TrashCan size={16} />
                    </button>
                {/if}
            </div>
            <ActionList bind:entries={data.options[index]} />
        </div>
    {/each}

    {#if data.options.length < MAX_OPTIONS}
        <button class="add-option" on:click={addOption}>
            <Add size={16} />
            <span>{$t("multi.add_option")}</span>
        </button>
    {/if}
</div>

<style lang="scss">
    .multi-body {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 10px 10px 10px 12px;
    }

    .segmented button {
        height: 24px;
        font-size: 0.74rem;
    }

    .multi-hint {
        font-size: 0.72rem;
        line-height: 1.45;
        color: var(--muted);
    }

    .multi-flag {
        min-height: 28px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        font-size: 0.76rem;
        color: var(--muted);
    }

    /* An option is a nested action list: a rule down its left side, a little indented, so the depth
       of a multi inside a multi stays readable in the narrow inspector. */
    .multi-option {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 2px 0 2px 8px;
        border-left: 2px solid var(--border-strong);
    }

    .option-head {
        min-height: 22px;
        display: flex;
        align-items: center;
        justify-content: space-between;
    }

    .option-title {
        font-size: 0.66rem;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.1em;
        color: var(--muted);
    }

    .option-remove {
        width: 22px;
        height: 22px;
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

    .add-option {
        height: 28px;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        border: 1px dashed var(--border-strong);
        border-radius: var(--radius);
        background: none;
        color: var(--muted);
        font-size: 0.74rem;

        &:hover {
            color: var(--text-strong);
            border-color: rgba(255, 255, 255, 0.35);
            background: rgba(255, 255, 255, 0.03);
        }
    }

    /* Nested cards sit on the option's background, a step darker than the card around them */
    .multi-option :global(.entry-card) {
        background: var(--bg-1);
    }
</style>
