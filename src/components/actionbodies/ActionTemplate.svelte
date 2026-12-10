<script lang="ts">
    import {TrashCan, ChevronDown, ChevronRight} from "carbon-icons-svelte";
    import { createEventDispatcher } from 'svelte';
    import './Action.css';

    const dispatch = createEventDispatcher();

    export let actionTitle: string = "Action"
    let expanded: boolean = true;
</script>

<div class="action-body" class:is-expanded={expanded}>
    <div class="action-header">
        <div class="action-icon" on:click={() => expanded = !expanded} role="button" tabindex="0">
            {#if expanded}
                <ChevronDown size={16}/>
            {:else}
                <ChevronRight size={16}/>
            {/if}
        </div>

        <div class="action-title" on:click={() => expanded = !expanded}>
            <span>{actionTitle}</span>
        </div>

        <div class="action-icon delete-icon" on:click={() => dispatch('removeAction')} role="button" tabindex="0">
            <TrashCan size={16}/>
        </div>
    </div>

    {#if expanded}
        <div class="action-controls">
            <slot></slot>
        </div>
    {/if}
</div>
