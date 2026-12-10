<script lang="ts">
    import type { KeyboardActionData } from "./KeyboardActionData";
    import ActionTemplate from "../ActionTemplate.svelte";
    import KeyboardPickerSheet from "./KeyboardPickerSheet.svelte";
    import { createEventDispatcher } from 'svelte';
    import { KeyboardScanCode, KeyboardScanCodeFriendlyName, KeyboardScanCodeShortName } from "./ScanCode";
    import { LEGEND_BY_KEY, SPECIAL_BY_CODE, SPECIAL_BY_KEY } from "./KeyCatalog";
    import NumericUpDown from "../../common/NumericUpDown.svelte";
    import { ChevronRight } from "carbon-icons-svelte";
    import '../Action.css';

    import { t } from "$lib/translations";

    const dispatch = createEventDispatcher();

    export let data: KeyboardActionData;

    let sheetOpen = false;
    // A key pressed with a modifier held: only the key was taken, which the field says until the next pick.
    let combo = false;

    function picked(event: CustomEvent<{ key: number, userCode?: number, combo: boolean }>) {
        data.key = event.detail.key;
        if (event.detail.userCode !== undefined) data.user_keycode = event.detail.userCode;
        combo = event.detail.combo;
        sheetOpen = false;
    }

    $: friendly = (key: number) => $t((KeyboardScanCodeFriendlyName as any)[key] ?? String(key));
    $: short = (key: number) => $t((KeyboardScanCodeShortName as any)[key] ?? String(key));

    $: hasKey = data.key !== undefined && data.key !== null;
    $: custom = data.key === KeyboardScanCode.KEY_USER_DEFINED;
    $: code = Number(data.user_keycode ?? 0);
    $: special = custom ? SPECIAL_BY_CODE[code] : hasKey ? SPECIAL_BY_KEY[Number(data.key)] : undefined;

    // The key as its cap reads, and its full name
    $: cap = !hasKey ? "?" : special ? special.label : custom ? `#${code}` : (LEGEND_BY_KEY[Number(data.key)] ?? short(Number(data.key)));
    $: name = !hasKey ? $t('keyboard.no_key_selected')
        : special ? (special.name ? $t(special.name) : special.label)
        : custom ? $t('keyboard.custom_code', { code })
        : friendly(Number(data.key));
</script>

<ActionTemplate actionTitle={$t('keyboard.title')} on:removeAction={() => dispatch('removeAction')}>
    <div class="action-settings key-field">
        <button class="pick-field" class:empty={!hasKey} aria-haspopup="dialog" on:click={() => (sheetOpen = true)}>
            <span class="keycap" class:empty={!hasKey}>{cap}</span>
            <span class="pick-text">
                <span class="pick-name">{name}</span>
                <span class="pick-sub">{hasKey ? $t('keyboard.change_hint') : $t('keyboard.choose_hint')}</span>
            </span>
            <ChevronRight size={16}/>
        </button>

        {#if combo}
            <div class="info-box">{$t('keyboard.combo_hint')}</div>
        {/if}

        {#if custom}
            <div class="action-setting-slot">
                <span>{$t('keyboard.user_keycode')}</span>
                <NumericUpDown bind:value={data.user_keycode} min={0} max={255}/>
            </div>
        {/if}
    </div>
</ActionTemplate>

{#if sheetOpen}
    <KeyboardPickerSheet key={hasKey ? Number(data.key) : undefined} userCode={data.user_keycode}
                         on:pick={picked} on:close={() => (sheetOpen = false)}/>
{/if}

<style lang="scss">
    .key-field {
        gap: 8px;
        padding: 10px 12px 12px;
    }

    /* One big field showing the key; the sheet opens from it */
    .pick-field {
        display: flex;
        align-items: center;
        gap: 12px;
        width: 100%;
        padding: 9px 10px;
        border: 1px solid var(--field-border);
        border-radius: var(--radius-lg);
        background: var(--field-bg);
        color: var(--muted);
        text-align: left;
        cursor: pointer;
        transition: border-color 0.12s, background 0.12s;

        &:hover,
        &:focus-visible {
            border-color: var(--field-hover);
            background: rgba(255, 255, 255, 0.03);
            color: var(--text-strong);
            outline: none;
        }

        &.empty {
            border-style: dashed;
        }

        > :global(svg) {
            margin-left: auto;
            flex-shrink: 0;
        }
    }

    /* A keycap: the key as it sits on a keyboard */
    .keycap {
        min-width: 52px;
        height: 46px;
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0 9px 4px;
        border: 1px solid rgba(255, 255, 255, 0.16);
        border-radius: 6px;
        background: linear-gradient(#2c2c33, #222227);
        box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.35), 0 1px 0 rgba(255, 255, 255, 0.06);
        color: var(--text-strong);
        font-family: var(--mono);
        font-size: 0.92rem;
        font-weight: 600;
        white-space: nowrap;

        &.empty {
            color: var(--faint);
            border-style: dashed;
            background: none;
            box-shadow: none;
            padding-bottom: 0;
        }
    }

    .pick-text {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
    }

    .pick-name {
        color: var(--text-strong);
        font-size: 0.84rem;
        font-weight: 600;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .pick-field.empty .pick-name {
        color: var(--muted);
    }

    .pick-sub {
        color: var(--muted);
        font-size: 0.7rem;
    }

    .key-field .action-setting-slot {
        padding: 0;
    }
</style>
