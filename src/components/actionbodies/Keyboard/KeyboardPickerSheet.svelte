<script lang="ts">
    // Picks a keyboard key: press it, click it on the keyboard, or search for it. Picking closes the
    // sheet with a `pick` event ({ key, userCode?, combo? }); Esc or a click beside it with `close`.
    import { createEventDispatcher, onDestroy } from "svelte";
    import PickerSheet from "../../common/PickerSheet.svelte";
    import { KeyboardScanCode, KeyboardScanCodeFriendlyName, KeyboardScanCodeShortName } from "./ScanCode";
    import { CODE_TO_CUSTOM, CODE_TO_KEY, KEY_ALIASES, KEYBOARD_LAYOUT, LAYOUT_SIZE, MODIFIER_KEYS, SPECIAL_GROUPS } from "./KeyCatalog";
    import type { LayoutKey, SpecialKey } from "./KeyCatalog";
    import { Keyboard, Search } from "carbon-icons-svelte";

    import { t } from "$lib/translations";

    const dispatch = createEventDispatcher();

    // The action's key now, to mark it
    export let key: number | undefined;
    export let userCode: number | undefined;

    $: friendly = (k: number) => $t((KeyboardScanCodeFriendlyName as any)[k] ?? String(k));
    $: short = (k: number) => $t((KeyboardScanCodeShortName as any)[k] ?? String(k));

    function pick(k: number, code?: number, combo = false) {
        stopCapture();
        dispatch("pick", { key: k, userCode: code, combo });
    }

    function pickSpecial(special: SpecialKey) {
        if (special.key !== undefined) pick(special.key);
        else pick(KeyboardScanCode.KEY_USER_DEFINED, special.code);
    }

    // ---- Capture: press the key to bind ----

    let capturing = false;
    let captureBar: HTMLButtonElement;
    let heldModifier: number | undefined;
    let pressed = new Set<string>();
    let unknown = false;

    function toggleCapture() {
        if (capturing) {
            stopCapture();
            return;
        }
        capturing = true;
        heldModifier = undefined;
        pressed = new Set();
        unknown = false;
        window.addEventListener("keydown", keyDown, true);
        window.addEventListener("keyup", keyUp, true);
        window.addEventListener("pointerdown", pointerAway, true);
        window.addEventListener("blur", stopCapture);
    }

    function stopCapture() {
        capturing = false;
        window.removeEventListener("keydown", keyDown, true);
        window.removeEventListener("keyup", keyUp, true);
        window.removeEventListener("pointerdown", pointerAway, true);
        window.removeEventListener("blur", stopCapture);
    }

    // Takes the key a browser saw; false if it has no HID usage the editor knows.
    function take(code: string, combo = false): boolean {
        if (CODE_TO_KEY[code] !== undefined) {
            pick(CODE_TO_KEY[code], undefined, combo);
            return true;
        }
        if (CODE_TO_CUSTOM[code] !== undefined) {
            pick(KeyboardScanCode.KEY_USER_DEFINED, CODE_TO_CUSTOM[code], combo);
            return true;
        }
        return false;
    }

    // Nothing else sees a key pressed while recording: not the sheet, not the editor's shortcuts.
    function keyDown(event: KeyboardEvent) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.repeat) return;
        pressed.add(event.code);
        if (event.code === "Escape" && heldModifier === undefined) {
            // Esc stops recording; a second Esc closes the sheet.
            stopCapture();
            return;
        }
        const k = CODE_TO_KEY[event.code];
        // A modifier alone is bound when it is let go; a key pressed while it is held is bound instead.
        if (k !== undefined && MODIFIER_KEYS.has(k)) {
            if (heldModifier === undefined) heldModifier = k;
            return;
        }
        if (!take(event.code, heldModifier !== undefined)) unknown = true;
    }

    function keyUp(event: KeyboardEvent) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (heldModifier !== undefined && CODE_TO_KEY[event.code] === heldModifier) {
            pick(heldModifier);
        } else if (!pressed.has(event.code)) {
            // Some keys only ever reach a page as let go: Print Screen on Windows.
            take(event.code);
        }
    }

    function pointerAway(event: PointerEvent) {
        if (!captureBar?.contains(event.target as Node)) stopCapture();
    }

    onDestroy(stopCapture);

    // ---- Search ----

    let query = "";

    $: words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches = (text: string) => words.every((word) => text.toLowerCase().includes(word));
    $: layoutText = (layoutKey: LayoutKey) => `${layoutKey.legend ?? ""} ${friendly(layoutKey.key)} ${short(layoutKey.key)} ${KEY_ALIASES[layoutKey.key] ?? ""}`;
    $: specialText = (special: SpecialKey, group: string) => `${special.label} ${special.name ? $t(special.name) : ""} ${$t(group)}`;

    // Each key of the picture and of the groups below, lit when it matches what is typed.
    $: layoutHits = words.length === 0 ? [] : KEYBOARD_LAYOUT.filter((layoutKey) => matches(layoutText(layoutKey)));
    $: specialHits = words.length === 0 ? [] : SPECIAL_GROUPS.flatMap((group) => group.keys.filter((special) => matches(specialText(special, group.title))));
    $: customHit = words.length > 0 && matches(`${$t("keyboard.custom")} ${$t("keyboard.user_keycode")} custom code`);
    $: anyHit = layoutHits.length + specialHits.length > 0 || customHit;

    function searchKey(event: KeyboardEvent) {
        if (event.key === "Enter") {
            if (layoutHits.length > 0) pick(layoutHits[0].key);
            else if (specialHits.length > 0) pickSpecial(specialHits[0]);
            else if (customHit) pick(KeyboardScanCode.KEY_USER_DEFINED, userCode);
        } else if (event.key === "Escape" && query !== "") {
            // Esc clears what is typed first, then closes the sheet.
            event.preventDefault();
            query = "";
        }
    }

    $: isCurrent = (layoutKey: LayoutKey) => key === layoutKey.key;
    $: isCurrentSpecial = (special: SpecialKey) => special.key !== undefined
        ? key === special.key
        : key === KeyboardScanCode.KEY_USER_DEFINED && Number(userCode) === special.code;

    // Where a key sits, in key pitches (a key and the gap after it): every gap is the same few pixels.
    const place = (k: LayoutKey) =>
        `left: calc(${k.x} * var(--pitch)); top: calc(${k.y} * var(--pitch)); ` +
        `width: calc(${k.w ?? 1} * var(--pitch) - var(--gap)); height: calc(${k.h ?? 1} * var(--pitch) - var(--gap));`;
    // Arrows and other one-character signs are drawn a size down, to sit level with the words.
    const isSign = (legend: string) => /^[↑↓←→]$/.test(legend);
</script>

<PickerSheet title={$t("keyboard.sheet_title")} subtitle={$t("keyboard.sheet_subtitle")} on:close>
    <div class="kb-sheet">
        <div class="kb-tools">
            <button class="capture-bar" class:capturing bind:this={captureBar} on:click={toggleCapture}>
                <span class="capture-icon"><Keyboard size={20}/></span>
                {#if capturing}
                    <span class="capture-name">{$t("keyboard.capture_prompt")}</span>
                    <span class="dots"><span></span><span></span><span></span></span>
                    <span class="capture-sub">{$t("keyboard.capture_cancel")}</span>
                {:else}
                    <span class="capture-name">{$t("keyboard.capture_bar")}</span>
                    <span class="capture-sub">{$t("keyboard.capture_hint")}</span>
                {/if}
            </button>

            <label class="search">
                <Search size={16}/>
                <input type="text" bind:value={query} placeholder={$t("keyboard.search_placeholder")} data-autofocus
                       spellcheck="false" autocomplete="off" on:keydown={searchKey}/>
            </label>
        </div>

        {#if unknown}
            <div class="warning-box">{$t("keyboard.capture_unknown")}</div>
        {/if}
        {#if words.length > 0 && !anyHit}
            <div class="info-box">{$t("keyboard.no_match")}</div>
        {/if}

        <!-- The keyboard, as it sits on a desk -->
        <div class="kb-frame">
            <div class="kb" class:searching={words.length > 0} role="group" aria-label={$t("keyboard.sheet_title")}
                 style="--cols: {LAYOUT_SIZE.w}; --rows: {LAYOUT_SIZE.h};">
                {#each KEYBOARD_LAYOUT as layoutKey}
                    {@const legend = layoutKey.legend ?? short(layoutKey.key)}
                    <button class="kb-key" class:current={isCurrent(layoutKey)} class:hit={layoutHits.includes(layoutKey)}
                            class:sign={isSign(legend)} style={place(layoutKey)}
                            title={friendly(layoutKey.key)} on:click={() => pick(layoutKey.key)}>
                        {legend}
                    </button>
                {/each}
            </div>
        </div>

        <!-- The keys a keyboard has beside those -->
        <div class="special" class:searching={words.length > 0}>
            {#each SPECIAL_GROUPS as group (group.title)}
                <div class="special-group">
                    <div class="special-title">{$t(group.title)}</div>
                    <div class="special-keys">
                        {#each group.keys as special}
                            <button class="kb-key chip" class:current={isCurrentSpecial(special)} class:hit={specialHits.includes(special)}
                                    title={special.name ? $t(special.name) : special.label} on:click={() => pickSpecial(special)}>
                                {special.label}
                            </button>
                        {/each}
                    </div>
                </div>
            {/each}
            <div class="special-group">
                <div class="special-title">{$t("keyboard.custom")}</div>
                <div class="special-keys">
                    <button class="kb-key chip" class:current={key === KeyboardScanCode.KEY_USER_DEFINED} class:hit={customHit}
                            title={$t("keyboard.custom_hint")} on:click={() => pick(KeyboardScanCode.KEY_USER_DEFINED, userCode)}>
                        {$t("keyboard.user_keycode")}
                    </button>
                </div>
            </div>
        </div>
    </div>
    <svelte:fragment slot="foot">{$t("keyboard.one_key_hint")}</svelte:fragment>
</PickerSheet>

<style lang="scss">
    .kb-sheet {
        display: flex;
        flex-direction: column;
        gap: 14px;
    }

    .kb-tools {
        display: grid;
        grid-template-columns: minmax(0, 1.5fr) minmax(220px, 1fr);
        gap: 8px;
    }

    .capture-bar {
        height: var(--control-height);
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 0 12px;
        border: 1px solid var(--chip-line);
        border-radius: 6px;
        background: var(--control-bg);
        color: var(--text);
        text-align: left;
        cursor: pointer;
        transition: border-color 0.12s, background 0.12s;

        &:hover {
            background: #212126;
        }

        &:focus-visible {
            outline: none;
            box-shadow: var(--chip-ring);
        }

        &.capturing {
            border-color: rgba(250, 250, 250, 0.7);
            background: #222227;
        }
    }

    .capture-icon {
        display: flex;
        color: var(--faint);
    }

    .capturing .capture-icon {
        color: var(--text-strong);
    }

    .capture-name {
        color: var(--text);
        font-size: 0.8rem;
        font-weight: 500;
        white-space: nowrap;
    }

    .capture-sub {
        margin-left: auto;
        overflow: hidden;
        color: var(--faint);
        font-size: 0.72rem;
        text-align: right;
        white-space: nowrap;
        text-overflow: ellipsis;
    }

    .dots {
        display: flex;
        gap: 4px;

        span {
            width: 4px;
            height: 4px;
            border-radius: 50%;
            background: var(--text-strong);
            animation: blink 1s infinite ease-in-out;

            &:nth-child(2) { animation-delay: 0.15s; }
            &:nth-child(3) { animation-delay: 0.3s; }
        }
    }

    @keyframes blink {
        0%, 100% { opacity: 0.25; }
        50% { opacity: 1; }
    }

    .search {
        height: var(--control-height);
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 0 11px;
        border: 1px solid var(--chip-line);
        border-radius: 6px;
        background: var(--control-bg);
        color: var(--faint);

        &:focus-within {
            border-color: rgba(255, 255, 255, 0.22);
            color: var(--muted);
        }

        input {
            flex: 1;
            min-width: 0;
            border: none;
            outline: none;
            background: none;
            color: var(--text-strong);
            font-size: 0.8rem;
        }
    }

    /* Keys sit at their places in key pitches; every gap is --gap wide */
    .kb-frame {
        container-type: inline-size;
    }

    .kb {
        --gap: 4px;
        --pitch: calc((100cqw + var(--gap)) / var(--cols));
        position: relative;
        height: calc(var(--rows) * var(--pitch) - var(--gap));

        .kb-key {
            position: absolute;
            padding: 0 3px;
            font-size: clamp(10px, calc(var(--pitch) * 0.27), 13px);

            &.sign {
                font-size: clamp(9px, calc(var(--pitch) * 0.23), 11.5px);
            }
        }
    }

    /* One flat key: a fill a step lighter than the sheet, a hairline, no bevel */
    .kb-key {
        display: flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        border: 1px solid var(--chip-line);
        border-radius: var(--chip-radius);
        background: var(--chip-bg);
        color: var(--chip-text);
        font-family: var(--sans);
        font-weight: 500;
        line-height: 1;
        white-space: nowrap;
        overflow: hidden;
        cursor: pointer;
        transition: background-color 0.1s, color 0.1s, opacity 0.12s, box-shadow 0.1s;

        &:hover {
            background: var(--chip-hover);
            color: var(--text-strong);
        }

        &:focus-visible {
            outline: none;
            box-shadow: var(--chip-ring);
        }

        &.current {
            border-color: var(--chip-on-bg);
            background: var(--chip-on-bg);
            color: var(--chip-on-text);
        }
    }

    /* While searching, what matches is outlined and the rest steps back */
    .searching .kb-key:not(.hit):not(.current) {
        opacity: 0.25;
    }

    .searching .kb-key.hit:not(.current) {
        border-color: var(--chip-hit);
        color: var(--text-strong);
    }

    /* The other keys: the same chips, a size down, each group on one line under a quiet label */
    .special {
        display: flex;
        flex-wrap: wrap;
        gap: 14px 28px;
    }

    .special-group {
        display: flex;
        flex-direction: column;
        gap: 6px;
        min-width: 0;
    }

    .special-title {
        color: var(--faint);
        font-size: 0.7rem;
        font-weight: 500;
    }

    .special-keys {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
    }

    .kb-key.chip {
        min-width: 36px;
        height: 28px;
        padding: 0 8px;
        font-size: 0.72rem;
    }
</style>
