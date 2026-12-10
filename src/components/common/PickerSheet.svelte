<script lang="ts">
    // A large sheet over the editor for making one choice (a keyboard key, a gamepad control). It is
    // shown while it is mounted: the owner mounts it to open it and drops it on `close`.
    // Esc, a click beside it or the × cancel; a child that wants Esc for itself calls preventDefault().
    import { createEventDispatcher, onDestroy, onMount } from "svelte";
    import { Close } from "carbon-icons-svelte";
    import { t } from "$lib/translations";

    export let title: string;
    export let subtitle: string = "";

    const dispatch = createEventDispatcher();

    let sheet: HTMLElement;
    let opener: Element | null = null;
    let downOnBackdrop = false;

    // Over everything, whatever panel opened it.
    function portal(node: HTMLElement) {
        document.body.appendChild(node);
    }

    onMount(() => {
        opener = document.activeElement;
        (sheet.querySelector<HTMLElement>("[data-autofocus]") ?? sheet).focus();
    });

    // Focus goes back to what opened the sheet: the field showing the choice.
    onDestroy(() => {
        if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    });

    function cancel() {
        dispatch("close");
    }

    function sheetKey(event: KeyboardEvent) {
        // The editor's own shortcuts (Esc deselects, Delete removes a control) wait outside.
        event.stopPropagation();
        if (event.key === "Escape" && !event.defaultPrevented) {
            event.preventDefault();
            cancel();
        }
    }

    // Tab stays inside the sheet.
    function focusIn(event: FocusEvent) {
        if (sheet && !sheet.contains(event.target as Node)) sheet.focus();
    }
</script>

<svelte:window on:focusin={focusIn} />

<!-- svelte-ignore a11y-click-events-have-key-events (Esc in the sheet does what a click beside it does) -->
<div class="sheet-backdrop" use:portal
     on:pointerdown={(e) => (downOnBackdrop = e.target === e.currentTarget)}
     on:click={(e) => { if (downOnBackdrop && e.target === e.currentTarget) cancel(); downOnBackdrop = false; }}>
    <div class="sheet" bind:this={sheet} role="dialog" aria-modal="true" aria-label={title} tabindex="-1" on:keydown={sheetKey}>
        <header class="sheet-head">
            <div class="sheet-titles">
                <span class="sheet-title">{title}</span>
                {#if subtitle}<span class="sheet-sub">{subtitle}</span>{/if}
            </div>
            <button class="sheet-close" title={$t("editor.close")} aria-label={$t("editor.close")} on:click={cancel}>
                <Close size={20}/>
            </button>
        </header>
        <div class="sheet-body">
            <slot/>
        </div>
        {#if $$slots.foot}
            <footer class="sheet-foot"><slot name="foot"/></footer>
        {/if}
    </div>
</div>

<style lang="scss">
    .sheet-backdrop {
        position: fixed;
        inset: 0;
        z-index: 10000;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 4vh 3vw;
        background: rgba(4, 4, 6, 0.74);
        backdrop-filter: blur(4px);
        animation: backdrop-in 0.15s ease-out;
    }

    /* The color picker's popover, at full size */
    .sheet {
        /* The flat keys and chips the sheets pick from, and the fields above them */
        --chip-bg: #232328;
        --chip-hover: #2e2e34;
        --chip-line: rgba(255, 255, 255, 0.06);
        --chip-text: rgba(228, 228, 231, 0.78);
        --chip-on-bg: #fafafa;
        --chip-on-text: #111114;
        --chip-hit: rgba(250, 250, 250, 0.8);
        --chip-radius: 5px;
        --chip-ring: 0 0 0 2px var(--bg-2), 0 0 0 3.5px rgba(250, 250, 250, 0.7);
        --control-bg: #1d1d22;
        --control-height: 38px;

        width: min(1120px, 100%);
        min-height: min(560px, 100%);
        max-height: 100%;
        display: flex;
        flex-direction: column;
        border: 1px solid var(--border-strong);
        border-radius: var(--radius-lg);
        background: var(--bg-2);
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.65);
        color: var(--text);
        font-size: 0.75rem;
        animation: sheet-in 0.16s ease-out;

        &:focus {
            outline: none;
        }
    }

    .sheet-head {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 14px 14px 12px 18px;
        border-bottom: 1px solid var(--border);
    }

    .sheet-titles {
        display: flex;
        flex-direction: column;
        gap: 3px;
        min-width: 0;
    }

    .sheet-title {
        color: var(--text-strong);
        font-size: 0.95rem;
        font-weight: 600;
        letter-spacing: 0.01em;
    }

    .sheet-sub {
        color: var(--muted);
        font-size: 0.74rem;
    }

    .sheet-close {
        margin-left: auto;
        width: 30px;
        height: 30px;
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        border: 1px solid transparent;
        border-radius: var(--radius);
        background: none;
        color: var(--muted);
        cursor: pointer;

        &:hover,
        &:focus-visible {
            border-color: var(--border-strong);
            color: var(--text-strong);
            outline: none;
        }
    }

    .sheet-body {
        flex: 1;
        min-height: 0;
        overflow: auto;
        padding: 16px 18px;
        scrollbar-width: thin;
        scrollbar-color: rgba(255, 255, 255, 0.12) transparent;
    }

    .sheet-foot {
        padding: 10px 18px 12px;
        border-top: 1px solid var(--border);
        color: var(--faint);
        font-size: 0.72rem;
        line-height: 1.45;
    }

    @keyframes backdrop-in {
        from { opacity: 0; }
        to { opacity: 1; }
    }

    @keyframes sheet-in {
        from { opacity: 0; transform: translateY(6px) scale(0.99); }
        to { opacity: 1; transform: none; }
    }
</style>
