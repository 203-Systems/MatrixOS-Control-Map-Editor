<script context="module" lang="ts">
    import { writable } from "svelte/store";

    // Colors picked in this session, newest first, shared by every picker on the page.
    const recent = writable<string[]>([]);
    const RECENT_MAX = 7;

    function remember(hex: string) {
        recent.update((list) => [hex, ...list.filter((color) => color !== hex)].slice(0, RECENT_MAX));
    }

    // Colors that look like themselves on an RGB LED: full hues every 30 degrees, and white.
    const PRESETS = [
        "#ff0000", "#ff5500", "#ffaa00", "#ffff00", "#80ff00", "#00ff00", "#00ff80",
        "#00ffff", "#0080ff", "#0000ff", "#8000ff", "#ff00ff", "#ff0080", "#ffffff",
    ];
</script>

<script lang="ts">
    import { tick } from "svelte";
    import { t } from "$lib/translations";
    import { hexToHsv, hsvToHex, normalizeHex } from "$lib/utils/colors";

    // One LED color. With allowNone it may also be off (null, -1 in the map).
    export let value: string | null;
    export let allowNone: boolean = false;
    export let compact: boolean = false;
    // The swatch fades in from another color: the color blends in with the key's force.
    export let gradient: string | false = false; // A blend into the color: the color it starts from
    // What the color is for, read out on the swatch.
    export let label: string = "";

    let open = false;
    let swatch: HTMLButtonElement;
    let pop: HTMLDivElement;
    let svArea: HTMLDivElement;
    let hueBar: HTMLDivElement;
    let popStyle = "";

    // The picker works in HSV so the hue stays put while the color is grey or black.
    let hue = 0;
    let sat = 1;
    let val = 1;
    let synced: string | null | undefined = undefined;
    let hexText = "";
    let openedWith: string | null = null;

    $: if (value !== synced) syncFrom(value);

    function syncFrom(color: string | null) {
        synced = color;
        if (color === null) {
            hexText = "";
            return;
        }
        const [h, s, v] = hexToHsv(color);
        if (s > 0 && v > 0) hue = h;
        if (v > 0) sat = s;
        val = v;
        hexText = color.slice(1).toUpperCase();
    }

    function setColor(color: string) {
        value = color;
    }

    function setHsv(h: number, s: number, v: number) {
        hue = h;
        sat = s;
        val = v;
        const color = hsvToHex(h, s, v);
        synced = color; // Keep the hue and saturation picked, not the ones read back from the color
        value = color;
        hexText = color.slice(1).toUpperCase();
    }

    // ---- Opening and closing ----

    async function openPopover() {
        openedWith = value;
        open = true;
        await tick();
        place();
        pop?.focus({ preventScroll: true });
    }

    function close(refocus: boolean = false) {
        if (!open) return;
        open = false;
        if (value !== null && value !== openedWith) remember(value);
        if (refocus) swatch?.focus();
    }

    function toggle() {
        if (open) close();
        else openPopover();
    }

    // Under the swatch, or over it when there is no room below; always on screen.
    function place() {
        if (!open || !swatch || !pop) return;
        const anchor = swatch.getBoundingClientRect();
        const width = pop.offsetWidth;
        const height = pop.offsetHeight;
        const margin = 8;
        const left = Math.max(margin, Math.min(anchor.right - width, window.innerWidth - width - margin));
        let top = anchor.bottom + 6;
        if (top + height > window.innerHeight - margin) {
            top = anchor.top - 6 - height >= margin ? anchor.top - 6 - height : Math.max(margin, window.innerHeight - height - margin);
        }
        popStyle = `left: ${left}px; top: ${top}px;`;
    }

    function outside(event: PointerEvent) {
        if (!open) return;
        const target = event.target as Node;
        if (pop?.contains(target) || swatch?.contains(target)) return;
        close();
    }

    function focusLeft(event: FocusEvent) {
        const next = event.relatedTarget as Node | null;
        if (next && !pop?.contains(next) && !swatch?.contains(next)) close();
    }

    // The popover lives on <body> so a scrolling sidebar does not clip it.
    function portal(node: HTMLElement) {
        document.body.appendChild(node);
    }

    // ---- Saturation and brightness area, hue bar ----

    let dragging: "sv" | "hue" | undefined = undefined;
    const clamp = (value: number) => Math.max(0, Math.min(1, value));

    function startDrag(event: PointerEvent, what: "sv" | "hue") {
        if (event.button !== 0) return;
        dragging = what;
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
        drag(event);
    }

    function drag(event: PointerEvent) {
        if (dragging === "sv" && svArea) {
            const box = svArea.getBoundingClientRect();
            setHsv(hue, clamp((event.clientX - box.left) / box.width), 1 - clamp((event.clientY - box.top) / box.height));
        } else if (dragging === "hue" && hueBar) {
            const box = hueBar.getBoundingClientRect();
            setHsv(clamp((event.clientX - box.left) / box.width) * 360, sat, val);
        }
    }

    function endDrag() {
        dragging = undefined;
    }

    function svKey(event: KeyboardEvent) {
        const step = event.shiftKey ? 0.1 : 0.02;
        const moves: { [key: string]: [number, number] } = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
        const move = moves[event.key];
        if (!move) return;
        event.preventDefault();
        setHsv(hue, clamp(sat + move[0]), clamp(val + move[1]));
    }

    function hueKey(event: KeyboardEvent) {
        const step = event.shiftKey ? 15 : 2;
        let next: number | undefined;
        if (event.key === "ArrowLeft" || event.key === "ArrowDown") next = hue - step;
        else if (event.key === "ArrowRight" || event.key === "ArrowUp") next = hue + step;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = 359;
        if (next === undefined) return;
        event.preventDefault();
        setHsv((next + 360) % 360, sat, val);
    }

    function popKey(event: KeyboardEvent) {
        // The editor's own shortcuts (Esc clears the selection, Ctrl+C copies a control) wait outside.
        event.stopPropagation();
        if (event.key === "Escape") {
            event.preventDefault();
            close(true);
        }
    }

    // ---- Hex ----

    function hexTyped() {
        const color = normalizeHex(hexText);
        if (color && hexText.replace(/^#/, "").length === 6) setColor(color);
    }

    function hexDone() {
        const color = normalizeHex(hexText);
        if (color) setColor(color);
        else syncFrom(value);
    }

    function hexEnter(event: KeyboardEvent) {
        if (event.key === "Enter") {
            hexDone();
            (event.currentTarget as HTMLInputElement).select();
        }
    }

    $: pure = hsvToHex(hue, 1, 1);
    $: swatchFill = value === null ? "" : gradient ? `linear-gradient(90deg, ${gradient} 0%, ${value} 100%)` : value;
    $: title = (label ? `${label}: ` : "") + (value === null ? $t("module.color.none") : value.toUpperCase());
</script>

<svelte:window on:pointerdown|capture={outside} on:resize={place} on:scroll|capture={place} />

<button bind:this={swatch} class="swatch" class:compact class:none={value === null} class:open
        aria-haspopup="dialog" aria-expanded={open} {title} on:click={toggle}>
    {#if value === null}
        <span class="slash"></span>
    {:else}
        <span class="fill" style="background: {swatchFill};"></span>
    {/if}
</button>

{#if open}
    <div class="color-popover" use:portal bind:this={pop} style={popStyle} role="dialog" tabindex="-1"
         aria-label={label || $t("module.color.pick")} on:keydown={popKey} on:focusout={focusLeft}>
        <div class="sv-area" bind:this={svArea} style="background-color: {pure};"
             role="slider" tabindex="0" aria-label={$t("module.color.sv")}
             aria-valuenow={Math.round(sat * 100)} aria-valuetext="{Math.round(sat * 100)}% · {Math.round(val * 100)}%"
             on:pointerdown={(e) => startDrag(e, "sv")} on:pointermove={drag} on:pointerup={endDrag} on:pointercancel={endDrag}
             on:keydown={svKey}>
            <span class="sv-thumb" class:dim={value === null}
                  style="left: {sat * 100}%; top: {(1 - val) * 100}%; background: {value ?? 'transparent'};"></span>
        </div>

        <div class="hue-bar" bind:this={hueBar} role="slider" tabindex="0" aria-label={$t("module.color.hue")}
             aria-valuemin={0} aria-valuemax={360} aria-valuenow={Math.round(hue)}
             on:pointerdown={(e) => startDrag(e, "hue")} on:pointermove={drag} on:pointerup={endDrag} on:pointercancel={endDrag}
             on:keydown={hueKey}>
            <span class="hue-thumb" style="left: {(hue / 360) * 100}%; background: {pure};"></span>
        </div>

        <div class="hex-row">
            <span class="preview" class:none={value === null} style={value === null ? "" : `background: ${value};`}></span>
            <label class="hex-field">
                <span>#</span>
                <input type="text" maxlength="7" spellcheck="false" autocomplete="off" aria-label={$t("module.color.hex")}
                       placeholder={value === null ? $t("module.color.none") : ""}
                       bind:value={hexText} on:input={hexTyped} on:blur={hexDone} on:keydown={hexEnter} />
            </label>
            {#if allowNone}
                <button class="none-button" class:active={value === null} title={$t("module.color.none_hint")}
                        on:click={() => (value = null)}>
                    <span class="none-icon"></span>{$t("module.color.none")}
                </button>
            {/if}
        </div>

        <div class="swatch-grid" role="group" aria-label={$t("module.color.presets")}>
            {#each PRESETS as preset}
                <button class="chip" class:current={value === preset} style="background: {preset};"
                        title={preset.toUpperCase()} aria-label={preset.toUpperCase()} on:click={() => setColor(preset)}></button>
            {/each}
        </div>

        {#if $recent.length > 0}
            <div class="recent-title">{$t("module.color.recent")}</div>
            <div class="swatch-grid" role="group" aria-label={$t("module.color.recent")}>
                {#each $recent as color}
                    <button class="chip" class:current={value === color} style="background: {color};"
                            title={color.toUpperCase()} aria-label={color.toUpperCase()} on:click={() => setColor(color)}></button>
                {/each}
            </div>
        {/if}
    </div>
{/if}

<style lang="scss">
    .swatch {
        position: relative;
        width: 46px;
        height: 24px;
        flex-shrink: 0;
        padding: 3px;
        border: 1px solid var(--field-border);
        border-radius: var(--radius);
        background: var(--field-bg);
        cursor: pointer;
        transition: border-color 0.12s, box-shadow 0.12s;

        &:hover {
            border-color: var(--field-hover);
        }

        &.open,
        &:focus-visible {
            border-color: var(--text-strong);
            outline: none;
            box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.18);
        }

        &.compact {
            width: 34px;
            height: 22px;
        }

        .fill {
            display: block;
            width: 100%;
            height: 100%;
            border-radius: var(--radius-sm);
            box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.25);
        }

        /* An unlit LED: a dashed outline with a slash through it */
        &.none {
            overflow: hidden;
            border-style: dashed;

            .slash {
                position: absolute;
                left: 50%;
                top: -6px;
                bottom: -6px;
                width: 1px;
                background: var(--muted);
                transform: rotate(56deg);
            }
        }
    }

    .color-popover {
        position: fixed;
        z-index: 10000;
        width: 232px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 12px;
        border: 1px solid var(--border-strong);
        border-radius: var(--radius-lg);
        background: var(--bg-2);
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.6);
        color: var(--text);
        font-size: 0.75rem;
        animation: pop-in 0.12s ease-out;

        &:focus {
            outline: none;
        }
    }

    @keyframes pop-in {
        from { opacity: 0; transform: translateY(-4px); }
        to { opacity: 1; transform: none; }
    }

    .sv-area {
        position: relative;
        height: 124px;
        border-radius: var(--radius);
        background-image: linear-gradient(to top, #000, rgba(0, 0, 0, 0)), linear-gradient(to right, #fff, rgba(255, 255, 255, 0));
        cursor: crosshair;
        touch-action: none;

        &:focus-visible {
            outline: 1px solid var(--text-strong);
            outline-offset: 2px;
        }
    }

    .sv-thumb {
        position: absolute;
        width: 14px;
        height: 14px;
        transform: translate(-50%, -50%);
        border: 2px solid #fff;
        border-radius: 50%;
        box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.6), 0 1px 4px rgba(0, 0, 0, 0.5);
        pointer-events: none;

        &.dim {
            opacity: 0.4;
        }
    }

    .hue-bar {
        position: relative;
        height: 12px;
        border-radius: 6px;
        background: linear-gradient(to right, #f00 0%, #ff0 16.67%, #0f0 33.33%, #0ff 50%, #00f 66.67%, #f0f 83.33%, #f00 100%);
        cursor: pointer;
        touch-action: none;

        &:focus-visible {
            outline: 1px solid var(--text-strong);
            outline-offset: 2px;
        }
    }

    .hue-thumb {
        position: absolute;
        top: 50%;
        width: 14px;
        height: 14px;
        transform: translate(-50%, -50%);
        border: 2px solid #fff;
        border-radius: 50%;
        box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.6);
        pointer-events: none;
    }

    .hex-row {
        display: flex;
        align-items: center;
        gap: 6px;
    }

    .preview {
        width: 26px;
        height: 26px;
        flex-shrink: 0;
        border-radius: var(--radius);
        border: 1px solid var(--field-border);

        &.none {
            border-style: dashed;
            background: var(--field-bg);
        }
    }

    .hex-field {
        flex: 1;
        min-width: 0;
        height: 26px;
        display: flex;
        align-items: center;
        gap: 2px;
        padding: 0 6px;
        border: 1px solid var(--field-border);
        border-radius: var(--radius);
        background: var(--field-bg);
        color: var(--muted);
        font-family: var(--mono);

        &:focus-within {
            border-color: var(--field-hover);
        }

        input {
            width: 100%;
            min-width: 0;
            padding: 0;
            border: none;
            outline: none;
            background: none;
            color: var(--text-strong);
            font-family: var(--mono);
            font-size: 0.78rem;
            letter-spacing: 0.04em;
            text-transform: uppercase;
        }
    }

    .none-button {
        height: 26px;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 0 8px;
        border: 1px solid var(--field-border);
        border-radius: var(--radius);
        background: none;
        color: var(--muted);
        font-size: 0.72rem;
        white-space: nowrap;

        &:hover {
            border-color: var(--field-hover);
            color: var(--text-strong);
        }

        &.active {
            border-color: var(--text-strong);
            color: var(--text-strong);
            background: var(--accent-soft);
        }

        .none-icon {
            position: relative;
            width: 12px;
            height: 12px;
            border: 1px dashed currentColor;
            border-radius: 2px;
            overflow: hidden;

            &::after {
                content: "";
                position: absolute;
                left: 50%;
                top: -3px;
                bottom: -3px;
                width: 1px;
                background: currentColor;
                transform: rotate(45deg);
            }
        }
    }

    .swatch-grid {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        gap: 6px;
    }

    .chip {
        aspect-ratio: 1 / 1;
        padding: 0;
        border: 1px solid rgba(0, 0, 0, 0.35);
        border-radius: var(--radius);
        cursor: pointer;
        transition: transform 0.08s ease;

        &:hover {
            transform: scale(1.12);
        }

        &:focus-visible {
            outline: 1px solid var(--text-strong);
            outline-offset: 2px;
        }

        &.current {
            box-shadow: 0 0 0 2px var(--bg-2), 0 0 0 3px var(--text-strong);
        }
    }

    .recent-title {
        margin-bottom: -4px;
        color: var(--faint);
        font-size: 0.66rem;
        letter-spacing: 0.06em;
        text-transform: uppercase;
    }
</style>
