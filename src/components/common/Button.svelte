<script lang="ts">
    import { createEventDispatcher } from 'svelte';

    const dispatch = createEventDispatcher();

    export let text: string
</script>

<button class="btn custom-button" on:click={() => dispatch('click')}>
    {text}
</button>

<style lang="scss">
    .custom-button {
        min-width: 120px;
    }
</style>
