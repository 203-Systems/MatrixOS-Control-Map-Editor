<script lang="ts">
    import type { Editor } from "$lib/editor/Editor";
    import type { KeyID } from '$lib/types/KeyID';
    import type { ControlModule, KeyArea, Rect } from "$lib/modules/Module";
    import { hexToInt } from "$lib/modules/Module";
    import { hasTouch } from "$lib/editor/DeviceModel";
    import { geometryEdit, setGeometryDraft, cancelGeometryEdit, commitGeometryEdit } from "$lib/editor/GeometryEdit";
    import { onDestroy, onMount } from "svelte";
    import { Close } from "carbon-icons-svelte";

    import {t} from "$lib/translations";

    export let editorBackend: Editor

    export let selectedKey: KeyID = undefined;
    export let selectedRegion: Rect | undefined = undefined;
    export let selectedModule: ControlModule | undefined = undefined;
    export let updateCount: number
    export let renderTick: number = 0;

    const SIZE = 8;

    type KeyView = {
        color: string | null,  // LED color, null when the key has none
        chip?: { title: string, subtitle?: string, badge?: string }, // What a button does
        cross?: boolean[],     // A 5D key's directions that have actions
        note?: string,         // Label drawn by a control
        module?: ControlModule,
        tiled?: boolean,       // Under a big button's pad, which draws itself
        flat?: boolean,        // Lit flat, without a single LED's highlight
    };

    // A big button is one pad over its keys, with its label in the middle.
    type Tile = { module: ControlModule, color: string | null, chip?: KeyView["chip"] };
    let tiles: Tile[] = [];

    let keys: KeyView[][] = Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => ({ color: null })));
    let layerModules: ControlModule[] = [];

    $: {
        updateCount;
        renderTick;
        selectedModule;
        refreshGrid();
    }

    function isTiled(module: ControlModule): boolean {
        return (module.constructor as any).mergedTile === true && (module.rect.w > 1 || module.rect.h > 1);
    }

    function refreshGrid() {
        layerModules = editorBackend.getModules();
        for (let y = 0; y < SIZE; y++) {
            for (let x = 0; x < SIZE; x++) {
                const module = editorBackend.moduleAt(x, y);
                if (module && isTiled(module)) {
                    keys[y][x] = { color: null, module, tiled: true };
                } else if (module) {
                    const cell = module.cell(x - module.rect.x, y - module.rect.y);
                    keys[y][x] = { color: cell.color, note: cell.label, chip: cell.chip, cross: cell.cross, flat: cell.flat, module };
                } else {
                    keys[y][x] = { color: null };
                }
            }
        }
        keys = keys;
        tiles = layerModules.filter(isTiled).map((module) => {
            const cell = module.cell(0, 0);
            return { module, color: cell.color, chip: cell.chip };
        });
    }

    // The label of a big button sits on a square as big as its shorter side.
    function tileChipStyle(rect: Rect): string {
        const side = Math.min(rect.w, rect.h, 2);
        return `width: ${(100 * side) / rect.w}%; height: ${(100 * side) / rect.h}%;`;
    }

    // ---- Look, after the Mystrix visualizer of the Matrix OS Developer Toolkit ----

    function getCornerClip(x: number, y: number) {
        switch (x + y * 10) {
            case 43: return "polygon(80% 0, 100% 20%, 100% 100%, 0 100%, 0 0)";
            case 44: return "polygon(20% 0, 100% 0, 100% 100%, 0 100%, 0 20%)";
            case 33: return "polygon(100% 0, 100% 80%, 80% 100%, 0 100%, 0 0)";
            case 34: return "polygon(100% 0, 100% 100%, 20% 100%, 0 80%, 0 0)";
            default: return "none";
        }
    }

    function ledOf(color: string | null): [number, number, number] | null {
        if (!color) return null;
        const v = hexToInt(color);
        const rgb: [number, number, number] = [(v >> 16) & 0xFF, (v >> 8) & 0xFF, v & 0xFF];
        return Math.max(...rgb) < 6 ? null : rgb;
    }

    // A lit pad shows the light its LED gives: the firmware drives the LEDs with linear PWM, so a
    // channel's duty cycle is linear light, shown here as sRGB. A dim LED stays a dark, solid color
    // instead of a grey tint.
    const ledLight = (c: number) => {
        const v = c / 255;
        return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
    };

    function keyStyle(color: string | null, flat: boolean = false): string {
        const led = ledOf(color);
        if (!led) return "";
        const [r, g, b] = led.map(ledLight);
        const boost = (c: number) => Math.min(255, c + 70);
        // A dim LED should not get the bright highlight of a lit one.
        const level = Math.max(...led) / 255;
        return [
            `--key-color: rgb(${r}, ${g}, ${b})`,
            flat ? `--key-glow: none` : `--key-glow: radial-gradient(circle at 50% 50%, rgba(${boost(r)}, ${boost(g)}, ${boost(b)}, ${(0.85 * level).toFixed(2)}) 0%, rgba(${r}, ${g}, ${b}, ${(0.45 * level).toFixed(2)}) 45%, rgba(${r}, ${g}, ${b}, 0) 70%)`,
            `--key-glow-filter: drop-shadow(0 0 6px rgba(${r}, ${g}, ${b}, ${(0.75 * level).toFixed(2)})) drop-shadow(0 0 14px rgba(${r}, ${g}, ${b}, ${(0.35 * level).toFixed(2)}))`,
        ].join("; ");
    }

    // Labels go dark on a light pad, light on a dark one. An unlit pad is light grey.
    function darkLabel(color: string | null): boolean {
        const led = ledOf(color);
        if (!led) return true;
        const [r, g, b] = led.map(ledLight);
        return 0.2126 * r + 0.7152 * g + 0.0722 * b > 140;
    }

    // ---- Selection ----

    let dragging = false;
    let dragStart: [number, number] = [0, 0];
    let dragEnd: [number, number] = [0, 0];
    let anchor: [number, number] | undefined = undefined;

    function rectBetween(a: [number, number], b: [number, number]): Rect {
        const x = Math.min(a[0], b[0]);
        const y = Math.min(a[1], b[1]);
        return { x, y, w: Math.abs(a[0] - b[0]) + 1, h: Math.abs(a[1] - b[1]) + 1 };
    }

    function clickKey(x: number, y: number) {
        anchor = [x, y];
        const module = editorBackend.moduleAt(x, y);
        selectedRegion = undefined;
        if (module) {
            selectedKey = undefined;
            selectedModule = module;
        } else {
            selectedModule = undefined;
            selectedKey = [x, y];
        }
    }

    function selectRect(rect: Rect) {
        if (rect.w === 1 && rect.h === 1) {
            clickKey(rect.x, rect.y);
            return;
        }
        selectedKey = undefined;
        selectedModule = undefined;
        selectedRegion = rect;
    }

    function keyAt(event: PointerEvent): [number, number] | undefined {
        const element = (document.elementFromPoint(event.clientX, event.clientY) as HTMLElement | null)?.closest?.("[data-key]") as HTMLElement | null;
        if (!element) return undefined;
        return [Number(element.dataset.x), Number(element.dataset.y)];
    }

    function onPointerDown(event: PointerEvent, x: number, y: number) {
        if (event.button !== 0) return;
        // A click outside the control being moved or resized cancels that.
        if ($geometryEdit) {
            cancelGeometryEdit();
            return;
        }
        // Touch input captures the pointer to the first key; let the drag reach the others.
        const target = event.target as Element;
        if (target.hasPointerCapture?.(event.pointerId)) target.releasePointerCapture(event.pointerId);
        if (event.shiftKey && anchor) {
            selectRect(rectBetween(anchor, [x, y]));
            return;
        }
        dragging = true;
        dragStart = [x, y];
        dragEnd = [x, y];
    }

    function onPointerMove(event: PointerEvent) {
        if (!dragging) return;
        const key = keyAt(event);
        if (key && (key[0] !== dragEnd[0] || key[1] !== dragEnd[1])) dragEnd = key;
    }

    function onPointerUp() {
        if (!dragging) return;
        dragging = false;
        if (dragStart[0] === dragEnd[0] && dragStart[1] === dragEnd[1]) {
            clickKey(dragStart[0], dragStart[1]);
        } else {
            anchor = dragStart;
            selectRect(rectBetween(dragStart, dragEnd));
        }
    }

    $: dragRect = dragging && (dragStart[0] !== dragEnd[0] || dragStart[1] !== dragEnd[1]) ? rectBetween(dragStart, dragEnd) : undefined;
    $: shownRegion = dragRect ?? selectedRegion;

    // The × on the selected control's frame deletes it, as the inspector's delete button does: a single
    // key goes back to being an empty key, a region to a region.
    function deleteSelected() {
        if (!selectedModule) return;
        const rect = { ...selectedModule.rect };
        editorBackend.removeModule(selectedModule);
        selectedModule = undefined;
        if (rect.w === 1 && rect.h === 1) selectedKey = [rect.x, rect.y];
        else selectedRegion = rect;
    }

    function isSelected(x: number, y: number, key: KeyID): boolean {
        return Array.isArray(key) && key[0] === x && key[1] === y;
    }

    function area(rect: Rect): string {
        return `grid-column: ${rect.x + 1} / span ${rect.w}; grid-row: ${rect.y + 1} / span ${rect.h};`;
    }

    // ---- Virtual travel of the selected module ----

    // Key positions in the device's padding box, measured from the keys (layout values, so a CSS
    // transform around the device does not matter).
    let device: HTMLElement;
    let grid = { ox: 0, oy: 0, pitch: 0, gap: 0, radius: 0 };

    function measure() {
        const first = device?.querySelector('[data-x="0"][data-y="0"]') as HTMLElement | null;
        const next = device?.querySelector('[data-x="1"][data-y="1"]') as HTMLElement | null;
        if (!first || !next) return;
        const pitch = next.offsetLeft - first.offsetLeft;
        // A key's corners are 10 % of its width: frames around keys round theirs to match.
        grid = { ox: first.offsetLeft, oy: first.offsetTop, pitch, gap: pitch - first.offsetWidth, radius: first.offsetWidth * 0.1 };
    }

    let observer: ResizeObserver | undefined;
    onMount(() => {
        measure();
        observer = new ResizeObserver(measure);
        observer.observe(device);
    });
    onDestroy(() => observer?.disconnect());

    let travel: KeyArea | undefined = undefined;
    $: {
        updateCount;
        renderTick;
        travel = $hasTouch && !$geometryEdit ? selectedModule?.travelArea?.() : undefined;
    }

    // A 5D key's cross: tap in the middle, an arm for each direction; bright where there are actions.
    const crossArms = [
        { slot: 1, d: "M50 12 L40 26 H60 Z" },
        { slot: 2, d: "M50 88 L40 74 H60 Z" },
        { slot: 3, d: "M12 50 L26 40 V60 Z" },
        { slot: 4, d: "M88 50 L74 40 V60 Z" },
    ];

    // Key edges sit in the middle of the gaps; the area is cut to the grid.
    function travelStyle(t: KeyArea, g: typeof grid): string {
        const clip = (v: number) => Math.max(0, Math.min(SIZE, v));
        const px = (v: number, origin: number) => origin + clip(v) * g.pitch - g.gap / 2;
        const left = px(t.x0, g.ox), right = px(t.x1, g.ox);
        const top = px(t.y0, g.oy), bottom = px(t.y1, g.oy);
        return `left: ${left}px; top: ${top}px; width: ${right - left}px; height: ${bottom - top}px;`;
    }

    // The label goes in the corner farthest from the module, so it does not cover it.
    function travelCorner(t: KeyArea, module: ControlModule | undefined): string {
        if (!module) return "top left";
        const { x, y, w, h } = module.rect;
        const vertical = (y - t.y0) >= (t.y1 - (y + h)) ? "top" : "bottom";
        const horizontal = (x - t.x0) >= (t.x1 - (x + w)) ? "left" : "right";
        return `${vertical} ${horizontal}`;
    }

    // ---- Moving and resizing the selected control ----

    type Handle = "move" | "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";
    const HANDLES: Handle[] = ["n", "s", "e", "w", "ne", "nw", "se", "sw"];

    $: editing = $geometryEdit !== undefined && $geometryEdit.module === selectedModule ? $geometryEdit : undefined;
    $: editResizable = editing !== undefined && !(editing.module.constructor as any).fixedSize;

    let gesture: { handle: Handle, x: number, y: number, rect: Rect, pitch: number } | undefined = undefined;

    function startGesture(event: PointerEvent, handle: Handle) {
        if (event.button !== 0 || !editing) return;
        event.stopPropagation();
        event.preventDefault();
        // Key pitch in screen pixels, whatever the device is scaled to.
        const scale = device.getBoundingClientRect().width / device.offsetWidth;
        gesture = { handle, x: event.clientX, y: event.clientY, rect: { ...editing.rect }, pitch: grid.pitch * scale };
        (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
    }

    function moveGesture(event: PointerEvent) {
        if (!gesture || !editing || gesture.pitch <= 0) return;
        const dx = Math.round((event.clientX - gesture.x) / gesture.pitch);
        const dy = Math.round((event.clientY - gesture.y) / gesture.pitch);
        const start = gesture.rect;
        let x0 = start.x, y0 = start.y, x1 = start.x + start.w, y1 = start.y + start.h;
        const h = gesture.handle;
        if (h === "move") {
            x0 += dx; x1 += dx; y0 += dy; y1 += dy;
        } else {
            // Edges snap to keys; a control keeps at least one key.
            if (h.includes("w")) x0 = Math.min(x1 - 1, x0 + dx);
            if (h.includes("e")) x1 = Math.max(x0 + 1, x1 + dx);
            if (h.includes("n")) y0 = Math.min(y1 - 1, y0 + dy);
            if (h.includes("s")) y1 = Math.max(y0 + 1, y1 + dy);
        }
        // Keep the preview near the device; past the edges it shows as not fitting.
        const clamp = (v: number) => Math.max(-SIZE, Math.min(2 * SIZE, v));
        const rect = { x: clamp(x0), y: clamp(y0), w: x1 - x0, h: y1 - y0 };
        const r = editing.rect;
        if (rect.x !== r.x || rect.y !== r.y || rect.w !== r.w || rect.h !== r.h) setGeometryDraft(editorBackend, rect);
    }

    function endGesture() {
        gesture = undefined;
    }

    // Where the draft sits, in the device's padding box; unlike area() it can leave the grid.
    function draftStyle(rect: Rect, g: typeof grid): string {
        const left = g.ox + rect.x * g.pitch - g.gap / 2;
        const top = g.oy + rect.y * g.pitch - g.gap / 2;
        return `left: ${left}px; top: ${top}px; width: ${rect.w * g.pitch}px; height: ${rect.h * g.pitch}px;`;
    }

    // The done and cancel bar goes under the draft, or over it near the bottom of the device.
    $: barAbove = editing !== undefined && editing.rect.y + editing.rect.h >= SIZE - 1;
    // Near a side of the device it lines up with the draft's edge instead of its middle.
    $: barSide = editing === undefined ? "" : editing.rect.x + editing.rect.w / 2 >= SIZE - 1.5 ? "end"
        : editing.rect.x + editing.rect.w / 2 <= 1.5 ? "start" : "";

    // "4" for a fader's length, "4×4" for an XY pad's area.
    function travelText(module: ControlModule | undefined): string {
        const data = module?.data ?? {};
        return data.virtualWidth !== undefined ? `${data.virtualWidth}×${data.virtualHeight}` : `${data.virtualLength}`;
    }
</script>

<svelte:window on:pointermove={onPointerMove} on:pointerup={onPointerUp} on:pointercancel={onPointerUp} />

<div class="mystrix-border" class:dragging class:editing={editing !== undefined} bind:this={device}
     style="--key-radius: {grid.radius}px; --key-half-gap: {grid.gap / 2}px;"
     on:pointerdown={(e) => { if (editing && e.target === device) cancelGeometryEdit(); }}>
    {#each keys as row, y}
        {#each row as key, x}
            {@const lit = ledOf(key.color) !== null}
            <div
                class="key-wrap"
                class:lit
                class:in-module={key.module !== undefined}
                class:tiled={key.tiled}
                class:edit-own={editing !== undefined && key.module === editing.module}
                class:selected={isSelected(x, y, selectedKey)}
                style="grid-column: {x + 1}; grid-row: {y + 1}; {keyStyle(key.color, key.flat)}"
                data-key
                data-x={x}
                data-y={y}
                on:pointerdown={(e) => onPointerDown(e, x, y)}
            >
                <div class="key" class:lit class:dark-label={darkLabel(key.color)} style="clip-path: {getCornerClip(x, y)}">
                    {#if key.chip}
                        <!-- What a button does sits on a frosted chip over the pad, whatever its LED -->
                        <div class="action-chip">
                            <span class="chip-title">{$t(key.chip.title)}</span>
                            {#if key.chip.subtitle !== undefined || key.chip.badge}
                                <span class="chip-subtitle">
                                    {#if key.chip.subtitle !== undefined}{$t(key.chip.subtitle)}{/if}
                                    {#if key.chip.badge}<span class="chip-more">{key.chip.badge}</span>{/if}
                                </span>
                            {/if}
                        </div>
                    {:else if key.cross}
                        <div class="action-chip cross-chip">
                            <svg viewBox="0 0 100 100" aria-hidden="true">
                                {#each crossArms as arm}
                                    <path d={arm.d} class:on={key.cross[arm.slot]} />
                                {/each}
                                <circle cx="50" cy="50" r="10" class:on={key.cross[0]} />
                            </svg>
                        </div>
                    {:else if key.note}
                        <span class="key-note">{key.note}</span>
                    {/if}
                </div>
            </div>
        {/each}
    {/each}

    {#each tiles as tile (tile.module)}
        {@const lit = ledOf(tile.color) !== null}
        <div class="merged-tile" class:lit class:edit-own={editing !== undefined && tile.module === editing.module}
             style="{area(tile.module.rect)} {keyStyle(tile.color)}">
            <div class="key" class:lit class:dark-label={darkLabel(tile.color)}>
                {#if tile.chip}
                    <div class="tile-chip-box" style={tileChipStyle(tile.module.rect)}>
                        <div class="action-chip">
                            <span class="chip-title">{$t(tile.chip.title)}</span>
                            {#if tile.chip.subtitle !== undefined || tile.chip.badge}
                                <span class="chip-subtitle">
                                    {#if tile.chip.subtitle !== undefined}{$t(tile.chip.subtitle)}{/if}
                                    {#if tile.chip.badge}<span class="chip-more">{tile.chip.badge}</span>{/if}
                                </span>
                            {/if}
                        </div>
                    </div>
                {/if}
            </div>
        </div>
    {/each}

    {#each layerModules as module (module)}
        {@const single = module.rect.w === 1 && module.rect.h === 1}
        <!-- One key controls are told apart by their label; a frame only shows when selected -->
        {#if (!single || module === selectedModule) && !(editing && editing.module === module)}
            <div class="module-frame" class:selected={module === selectedModule} class:single style={area(module.rect)}>
                {#if !single}
                    <span class="module-tag">
                        <svelte:component this={module.constructor.icon} size={10}/>
                        {$t(module.constructor.title)}
                    </span>
                {/if}
            </div>
        {/if}
    {/each}

    {#if selectedModule && !editing && !dragRect && layerModules.includes(selectedModule)}
        <div class="delete-anchor" class:single={selectedModule.rect.w === 1 && selectedModule.rect.h === 1} style={area(selectedModule.rect)}>
            <button class="frame-delete"
                    title={$t('editor.delete_module')} aria-label={$t('editor.delete_module')}
                    on:pointerdown|stopPropagation on:click|stopPropagation={deleteSelected}>
                <Close size={16}/>
            </button>
        </div>
    {/if}

    {#if travel && grid.pitch > 0}
        <div class="travel-frame" style={travelStyle(travel, grid)}>
            <span class="travel-tag {travelCorner(travel, selectedModule)}">{travel && travelText(selectedModule)} {$t("module.keys_unit")}</span>
        </div>
    {/if}

    {#if editing && grid.pitch > 0}
        <!-- The control as it would be: drag it to move it, drag an edge or a corner to resize it -->
        <div class="edit-frame" class:invalid={!editing.valid} class:grabbing={gesture !== undefined}
             style={draftStyle(editing.rect, grid)}
             on:pointerdown={(e) => startGesture(e, "move")}
             on:pointermove={moveGesture} on:pointerup={endGesture} on:pointercancel={endGesture}>
            {#if editResizable}
                {#each HANDLES as handle}
                    <span class="edit-handle h-{handle}" on:pointerdown={(e) => startGesture(e, handle)}></span>
                {/each}
            {/if}
            <div class="edit-bar" class:above={barAbove} class:end={barSide === "end"} class:start={barSide === "start"} on:pointerdown|stopPropagation>
                <span class="edit-where">X{editing.rect.x} Y{editing.rect.y} · {editing.rect.w}×{editing.rect.h}</span>
                <button class="edit-cancel" on:click={cancelGeometryEdit}>{$t('editor.geometry_cancel')}</button>
                <button class="edit-done" disabled={!editing.valid} on:click={() => commitGeometryEdit(editorBackend)}>{$t('editor.geometry_done')}</button>
            </div>
        </div>
    {/if}

    {#if shownRegion}
        <div class="region-frame" class:live={dragRect !== undefined} style={area(shownRegion)}>
            <span class="region-tag">{shownRegion.w}×{shownRegion.h}</span>
        </div>
    {/if}

    <div class="fn-key" aria-hidden="true"></div>
</div>

<style lang="scss">
    /* After the Mystrix visualizer of the Matrix OS Developer Toolkit. */

    .mystrix-border {
        --chip-bg: rgba(12, 12, 14, 0.52);

        position: relative;
        width: 100%;
        aspect-ratio: 1 / 1;
        padding: 3%;

        background-color: var(--device-body);
        border: 2px solid var(--device-border);
        border-radius: 3%;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);

        display: grid;
        grid-template-columns: repeat(8, 1fr);
        grid-template-rows: repeat(8, 1fr);
        gap: 1.5%;

        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
    }

    .key-wrap {
        position: relative;
        min-width: 0;
        min-height: 0;
        cursor: pointer;
        container-type: inline-size;

        &.lit {
            filter: var(--key-glow-filter, none);
        }

        &.selected {
            z-index: 4;

            &::after {
                content: "";
                position: absolute;
                inset: -3px;
                border-radius: calc(var(--key-radius) + 3px);
                border: 2px solid #fafafa;
                box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.7), 0 0 12px rgba(255, 255, 255, 0.35);
                pointer-events: none;
            }
        }
    }

    .key {
        width: 100%;
        height: 100%;
        border-radius: 10%;
        background-color: var(--key-color, var(--device-button));
        background-image: var(--key-glow, none);
        background-repeat: no-repeat;
        background-size: 100% 100%;

        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 3cqw;
        overflow: hidden;

        color: rgba(250, 250, 250, 0.9);
        font-family: var(--mono);
        text-align: center;
        line-height: 1.05;

        transition: background-color 0.15s ease, filter 0.15s ease;

        &.dark-label {
            color: rgba(12, 12, 14, 0.78);
        }
    }

    .key-wrap:hover .key {
        filter: brightness(1.12);
    }

    /* Keys under a big button: still there to be clicked, the button's pad draws over them */
    .key-wrap.tiled {
        filter: none;

        .key {
            visibility: hidden;
        }
    }

    .merged-tile {
        position: relative;
        z-index: 1;
        min-width: 0;
        min-height: 0;
        pointer-events: none;

        &.lit {
            filter: var(--key-glow-filter, none);
        }

        .key {
            border-radius: var(--key-radius);
        }
    }

    .tile-chip-box {
        display: flex;
        align-items: center;
        justify-content: center;
        container-type: inline-size;
    }

    /* While a control is moved or resized the others step back */
    .mystrix-border.editing {
        .key-wrap:not(.edit-own),
        .merged-tile:not(.edit-own),
        .module-frame {
            opacity: 0.32;
        }

        .key-wrap {
            transition: opacity 0.15s ease;
        }
    }

    .edit-frame {
        position: absolute;
        z-index: 6;
        border: 2px solid #fafafa;
        border-radius: calc(var(--key-radius) + var(--key-half-gap));
        background: rgba(255, 255, 255, 0.12);
        box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.7), 0 0 18px rgba(255, 255, 255, 0.2);
        cursor: grab;
        touch-action: none;

        &.grabbing {
            cursor: grabbing;
        }

        &.invalid {
            border-color: #ff5a5a;
            background: rgba(255, 70, 70, 0.22);
            box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.7), 0 0 18px rgba(255, 70, 70, 0.35);

            .edit-where {
                color: #ff8a8a;
            }
        }
    }

    .edit-handle {
        position: absolute;
        width: 10px;
        height: 10px;
        border: 1.5px solid #0d0d10;
        border-radius: 2px;
        background: #fafafa;
        touch-action: none;

        &.h-n, &.h-s { left: calc(50% - 5px); cursor: ns-resize; }
        &.h-e, &.h-w { top: calc(50% - 5px); cursor: ew-resize; }
        &.h-n, &.h-ne, &.h-nw { top: -6px; }
        &.h-s, &.h-se, &.h-sw { bottom: -6px; }
        &.h-e, &.h-ne, &.h-se { right: -6px; }
        &.h-w, &.h-nw, &.h-sw { left: -6px; }
        &.h-ne, &.h-sw { cursor: nesw-resize; }
        &.h-nw, &.h-se { cursor: nwse-resize; }
    }

    .edit-bar {
        position: absolute;
        top: calc(100% + 8px);
        left: 50%;
        transform: translateX(-50%);
        display: flex;
        gap: 4px;
        padding: 3px;
        border: 1px solid var(--border-strong);
        border-radius: var(--radius);
        background: var(--bg-2);
        box-shadow: 0 8px 20px rgba(0, 0, 0, 0.5);
        cursor: default;

        &.above {
            top: auto;
            bottom: calc(100% + 14px);
        }

        &.end {
            left: auto;
            right: -2px;
            transform: none;
        }

        &.start {
            left: -2px;
            transform: none;
        }

        .edit-where {
            display: flex;
            align-items: center;
            padding: 0 6px 0 4px;
            color: var(--text-strong);
            font-family: var(--mono);
            font-size: 0.7rem;
            white-space: nowrap;
        }

        button {
            height: 24px;
            padding: 0 10px;
            border: 1px solid var(--border-strong);
            border-radius: var(--radius-sm);
            background: none;
            color: var(--text);
            font-family: var(--sans);
            font-size: 0.74rem;
            white-space: nowrap;

            &:hover:not(:disabled) {
                background: rgba(255, 255, 255, 0.06);
                color: var(--text-strong);
            }
        }

        .edit-done {
            border-color: #fafafa;
            background: #fafafa;
            color: #0d0d10;
            font-weight: 600;

            &:hover:not(:disabled) {
                background: #e4e4e7;
                color: #0d0d10;
            }

            &:disabled {
                opacity: 0.35;
                cursor: not-allowed;
            }
        }
    }

    /* The old editor's label box, now dark and frosted so it reads on any pad or LED color. */
    .action-chip {
        width: 76%;
        height: 76%;
        box-sizing: border-box;
        padding: 0 6cqw;
        border-radius: 7cqw;

        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4cqw;

        background: var(--chip-bg);
        -webkit-backdrop-filter: blur(6px) saturate(1.4);
        backdrop-filter: blur(6px) saturate(1.4);
        border: 1px solid rgba(255, 255, 255, 0.1);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 1px 4px rgba(0, 0, 0, 0.25);
        color: #fafafa;
    }

    .chip-title {
        max-width: 100%;
        font-family: var(--sans);
        font-size: 15cqw;
        font-weight: 600;
        letter-spacing: 0.01em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .chip-subtitle {
        max-width: 100%;
        display: inline-flex;
        align-items: baseline;
        gap: 4cqw;
        font-family: var(--mono);
        font-size: 12.5cqw;
        color: rgba(250, 250, 250, 0.68);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .chip-more {
        color: rgba(250, 250, 250, 0.45);
    }

    .cross-chip {
        padding: 0;

        svg {
            width: 78%;
            height: 78%;
        }

        path, circle {
            fill: rgba(250, 250, 250, 0.22);
            transition: fill 0.15s;
        }

        .on {
            fill: #fafafa;
        }
    }

    .key-note {
        font-size: 16cqw;
        font-weight: 500;
        opacity: 0.8;
    }

    .module-frame {
        position: relative;
        z-index: 2;
        margin: -4px;

        border-radius: calc(var(--key-radius) + 4px);

        &.single {
            margin: -3px;
            border-radius: calc(var(--key-radius) + 3px);
        }
        border: 1px solid rgba(255, 255, 255, 0.45);
        pointer-events: none;
        transition: border-color 0.15s ease, box-shadow 0.15s ease;

        &.selected {
            border: 2px solid #fafafa;
            box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.7), 0 0 16px rgba(255, 255, 255, 0.25);

            .module-tag {
                background: #fafafa;
                border-color: #fafafa;
                color: #0d0d10;
            }
        }
    }

    .module-tag {
        position: absolute;
        top: -9px;
        left: 6px;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        height: 16px;
        padding: 0 5px;
        border-radius: 2px;
        background: var(--device-body);
        border: 1px solid rgba(255, 255, 255, 0.45);
        color: #fafafa;
        font-family: var(--mono);
        font-size: 0.56rem;
        font-weight: 600;
        line-height: 1;
        white-space: nowrap;
        text-transform: uppercase;
        letter-spacing: 0.08em;
    }

    /* The × at the selected control's top right corner */
    .delete-anchor {
        position: relative;
        z-index: 6;
        margin: -4px;
        pointer-events: none;

        &.single {
            margin: -3px;
        }
    }

    /* The mirror of the control's type tag: on the frame's top border, as far in from the right as
       the tag is from the left, as tall as the tag. */
    .frame-delete {
        position: absolute;
        top: -7px;   /* The tag's -9px, from inside the selected frame's 2px border */
        right: 8px;
        width: 18px;
        height: 16px;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        border: 1px solid #fafafa;
        border-radius: 2px;
        background: #fafafa;
        color: #0d0d10;
        box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.55);
        pointer-events: auto;
        cursor: pointer;
        transition: background 0.12s, border-color 0.12s, color 0.12s;

        :global(svg) {
            width: 12px;
            height: 12px;
        }

        &:hover {
            background: #e5484d;
            border-color: #e5484d;
            color: #fff;
        }
    }

    /* Where a finger landing on the module's middle can slide to */
    .travel-frame {
        position: absolute;
        z-index: 1;
        border: 1px dashed rgba(255, 255, 255, 0.55);
        border-radius: calc(var(--key-radius) + var(--key-half-gap));
        background: repeating-linear-gradient(-45deg, rgba(255, 255, 255, 0.05) 0 2px, transparent 2px 7px);
        pointer-events: none;
    }

    .travel-tag {
        position: absolute;

        &.top { top: 4px; }
        &.bottom { bottom: 4px; }
        &.left { left: 4px; }
        &.right { right: 4px; }

        height: 16px;
        display: inline-flex;
        align-items: center;
        padding: 0 5px;
        border-radius: 2px;
        background: rgba(12, 12, 14, 0.7);
        -webkit-backdrop-filter: blur(4px);
        backdrop-filter: blur(4px);
        color: #fafafa;
        font-family: var(--mono);
        font-size: 0.56rem;
        font-weight: 600;
        letter-spacing: 0.06em;
        white-space: nowrap;
    }

    .region-frame {
        position: relative;
        z-index: 3;
        margin: -4px;
        border-radius: calc(var(--key-radius) + 4px);
        border: 1.5px dashed #fafafa;
        background: rgba(255, 255, 255, 0.1);
        pointer-events: none;

        &.live {
            background: rgba(255, 255, 255, 0.16);
        }
    }

    .region-tag {
        position: absolute;
        bottom: -9px;
        right: 6px;
        height: 16px;
        display: inline-flex;
        align-items: center;
        padding: 0 5px;
        border-radius: 2px;
        background: #fafafa;
        color: #0d0d10;
        font-family: var(--mono);
        font-size: 0.6rem;
        font-weight: 600;
    }

    .fn-key {
        position: absolute;
        left: 50%;
        top: 50%;
        width: 3.2%;
        height: 3.2%;
        transform: translate(-50%, -50%) rotate(45deg);
        border-radius: 20%;
        background-color: rgba(255, 255, 255, 0.14);
        box-shadow: 0 0 6px rgba(0, 0, 0, 0.45), 0 0 14px rgba(255, 255, 255, 0.22);
        pointer-events: none;
        z-index: 3;
    }
</style>
