<script lang="ts">
    import { Add } from "carbon-icons-svelte";
    import AddActionMenu from "../AddActionMenu.svelte";
    import ActionEntryCard from "./ActionEntryCard.svelte";
    import type { ActionEntry } from "$lib/controls/ActionEntry";
    import { newEntry } from "$lib/controls/ActionEntry";
    import { t } from "$lib/translations";

    // The actions of a button, of one of its options, or of one direction of a 5D key.
    export let entries: ActionEntry[];

    let menuOpen = false;

    function add(identifier: string) {
        const entry = newEntry(identifier);
        if (entry !== undefined) entries = [...entries, entry];
    }

    function remove(index: number) {
        entries.splice(index, 1);
        entries = entries;
    }
</script>

<div class="action-list">
    {#each entries as entry, index (entry)}
        <ActionEntryCard bind:entry={entries[index]} on:remove={() => remove(index)}/>
    {:else}
        <div class="list-empty">{$t('module.entry.empty')}</div>
    {/each}

    <div class="list-add">
        <button class="add-button" on:click={() => (menuOpen = !menuOpen)}>
            <Add size={16}/>
            <span>{$t('editor.addAction')}</span>
        </button>
        <AddActionMenu bind:show={menuOpen} on:addAction={(e) => add(e.detail.actionIdentifier)}/>
    </div>
</div>

<style lang="scss">
    .action-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .list-empty {
        padding: 8px 0 0;
        font-size: 0.74rem;
        color: var(--muted);
        text-align: center;
    }

    .list-add {
        position: relative;
    }

    .add-button {
        width: 100%;
        height: 30px;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        border: 1px dashed var(--border-strong);
        border-radius: var(--radius);
        background: none;
        color: var(--muted);
        font-size: 0.76rem;
        transition: color 0.12s, border-color 0.12s, background 0.12s;

        &:hover {
            color: var(--text-strong);
            border-color: rgba(255, 255, 255, 0.35);
            background: rgba(255, 255, 255, 0.03);
        }
    }
</style>
