<script lang="ts">
    // The frosted chip on a key: what a button does, a 5D key's cross, a one key control's picture or a
    // note's name. The key around it keeps its LED color, so the chip reads on any pad.
    import type { ChipIcon, ModuleCell, ModuleGlyph } from "$lib/modules/Module";
    import { t } from "$lib/translations";

    export let chip: ModuleCell["chip"] = undefined;
    export let cross: boolean[] | undefined = undefined;
    export let glyph: ModuleGlyph | undefined = undefined;
    export let note: string | undefined = undefined;

    // A 5D key's cross: tap in the middle, an arm for each direction; bright where there are actions.
    const crossArms = [
        { slot: 1, d: "M50 12 L40 26 H60 Z" },
        { slot: 2, d: "M50 88 L40 74 H60 Z" },
        { slot: 3, d: "M12 50 L26 40 V60 Z" },
        { slot: 4, d: "M88 50 L74 40 V60 Z" },
    ];

    // ---- One key controls, drawn at their defaults ----

    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

    // A fader: its track, the fill up to the value (from the middle when bipolar) and the cap on it.
    function fader(g: Extract<ModuleGlyph, { kind: "fader" }>) {
        const v = clamp01(g.value);
        const at = 20 + 60 * v;                      // Along the track, from its start
        const from = g.bipolar ? Math.min(50, at) : 14;
        const to = g.bipolar ? Math.max(50, at) : at;
        // Drawn upright, turned for a horizontal fader.
        const along = (a: number) => (g.horizontal ? a : 100 - a);
        return {
            track: g.horizontal ? { x: 12, y: 45, w: 76, h: 10 } : { x: 45, y: 12, w: 10, h: 76 },
            fill: g.horizontal
                ? { x: from, y: 45, w: to - from, h: 10 }
                : { x: 45, y: along(to), w: 10, h: to - from },
            cap: g.horizontal ? { x: at - 8, y: 26, w: 16, h: 48 } : { x: 26, y: along(at) - 8, w: 48, h: 16 },
            grip: g.horizontal ? { x: at - 1.5, y: 34, w: 3, h: 32 } : { x: 34, y: along(at) - 1.5, w: 32, h: 3 },
        };
    }

    // A knob: a ring from 7 to 5 o'clock, lit up to the value (from the top when bipolar), and its pointer.
    // The ring is open at the bottom: its center sits low so the ring itself is centered.
    const KNOB_R = 32;
    const KNOB_CY = 55;
    const knobPoint = (angle: number, r: number) => {
        const a = (angle * Math.PI) / 180;
        return [50 + r * Math.sin(a), KNOB_CY - r * Math.cos(a)];
    };
    function arc(from: number, to: number): string {
        if (Math.abs(to - from) < 0.5) return "";
        const [x0, y0] = knobPoint(from, KNOB_R);
        const [x1, y1] = knobPoint(to, KNOB_R);
        const large = Math.abs(to - from) > 180 ? 1 : 0;
        const sweep = to > from ? 1 : 0;
        return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${KNOB_R} ${KNOB_R} 0 ${large} ${sweep} ${x1.toFixed(2)} ${y1.toFixed(2)}`;
    }
    function knob(g: Extract<ModuleGlyph, { kind: "knob" }>) {
        const angle = -135 + 270 * clamp01(g.value);
        const [px, py] = knobPoint(angle, 15);
        return {
            ring: arc(-135, 135),
            lit: g.bipolar ? arc(Math.min(0, angle), Math.max(0, angle)) : arc(-135, angle),
            pointer: `M50 ${KNOB_CY} L${px.toFixed(2)} ${py.toFixed(2)}`,
        };
    }

    // An XY pad: the pad lit, and the point white on it.
    function xy(g: Extract<ModuleGlyph, { kind: "xy" }>) {
        return { x: 28 + 44 * clamp01(g.x), y: 72 - 44 * clamp01(g.y) };
    }

    // ---- What a button does ----

    $: iconOnly = chip?.icon !== undefined && !chipText && !chip?.badge;
    // An icon names the kind of action, the text its value.
    $: chipText = chip?.icon === undefined ? undefined : chip.subtitle !== undefined ? $t(chip.subtitle) : "";
</script>

{#if chip}
    <div class="action-chip" class:with-icon={chip.icon !== undefined} class:icon-only={iconOnly}>
        {#if chip.icon !== undefined}
            <svg class="chip-icon icon-{chip.icon}" viewBox="0 0 100 100" aria-hidden="true">
                {#if chip.icon === "note"}
                    <!-- An eighth note -->
                    <ellipse cx="39" cy="71" rx="15" ry="11" transform="rotate(-22 39 71)" />
                    <rect x="47" y="16" width="7" height="56" rx="2" />
                    <path d="M51 16 C55 30 76 34 74 54 C72 46 64 41 51 40 Z" />
                {:else if chip.icon === "keyboard"}
                    <!-- A keyboard -->
                    <rect class="line" x="12" y="25" width="76" height="50" rx="9" />
                    {#each [0, 1] as row}
                        {#each [0, 1, 2, 3, 4] as column}
                            <rect x={22 + column * 12} y={35 + row * 11} width="8" height="7" rx="1.5" />
                        {/each}
                    {/each}
                    <rect x="32" y="58" width="36" height="7" rx="2" />
                {:else if chip.icon === "gamepad"}
                    <!-- A gamepad: the d-pad and two buttons cut out of it -->
                    <path fill-rule="evenodd"
                          d="M30 30 H70 C83 30 91 44 93 60 C95 76 86 82 78 75 L67 64 H33 L22 75 C14 82 5 76 7 60 C9 44 17 30 30 30 Z
                             M25 42 H32 V48 H38 V55 H32 V61 H25 V55 H19 V48 H25 Z
                             M62 47 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z
                             M72 57 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 Z" />
                {:else if chip.icon === "layer"}
                    <!-- Two layers -->
                    <path class="dim" d="M14 56 L22 51 L50 67 L78 51 L86 56 L50 77 Z" />
                    <path d="M50 20 L86 41 L50 62 L14 41 Z" />
                {:else if chip.icon === "empty"}
                    <rect class="dim" x="46" y="30" width="8" height="40" rx="3" />
                    <rect class="dim" x="30" y="46" width="40" height="8" rx="3" />
                {/if}
            </svg>
            {#if chipText || chip.badge}
                <span class="chip-subtitle">
                    {#if chipText}{chipText}{/if}
                    {#if chip.badge}<span class="chip-more">{chip.badge}</span>{/if}
                </span>
            {/if}
        {:else}
            <span class="chip-title">{$t(chip.title)}</span>
            {#if chip.subtitle !== undefined || chip.badge}
                <span class="chip-subtitle">
                    {#if chip.subtitle !== undefined}{$t(chip.subtitle)}{/if}
                    {#if chip.badge}<span class="chip-more">{chip.badge}</span>{/if}
                </span>
            {/if}
        {/if}
    </div>
{:else if cross}
    <div class="action-chip picture">
        <svg viewBox="0 0 100 100" aria-hidden="true">
            {#each crossArms as arm}
                <path d={arm.d} class:dim={!cross[arm.slot]} />
            {/each}
            <circle cx="50" cy="50" r="10" class:dim={!cross[0]} />
        </svg>
    </div>
{:else if glyph}
    <div class="action-chip" class:picture={!glyph.label} class:with-icon={glyph.label} class:glyph={glyph.label}>
        <svg class="chip-icon" viewBox="0 0 100 100" aria-hidden="true">
            {#if glyph.kind === "fader"}
                {@const f = fader(glyph)}
                <rect class="track" x={f.track.x} y={f.track.y} width={f.track.w} height={f.track.h} rx="5" />
                {#if f.fill.w > 0 && f.fill.h > 0}
                    <rect x={f.fill.x} y={f.fill.y} width={f.fill.w} height={f.fill.h} rx="5" />
                {/if}
                <rect x={f.cap.x} y={f.cap.y} width={f.cap.w} height={f.cap.h} rx="4" />
                <rect class="grip" x={f.grip.x} y={f.grip.y} width={f.grip.w} height={f.grip.h} rx="1.5" />
            {:else if glyph.kind === "knob"}
                {@const k = knob(glyph)}
                <path class="line dim" d={k.ring} />
                {#if k.lit}<path class="line" d={k.lit} />{/if}
                <path class="line" d={k.pointer} />
            {:else if glyph.kind === "xy"}
                {@const p = xy(glyph)}
                <rect class="pad" x="14" y="14" width="72" height="72" rx="14" />
                <circle class="halo" cx={p.x} cy={p.y} r="15" />
                <circle cx={p.x} cy={p.y} r="8.5" />
            {/if}
        </svg>
        {#if glyph.label}<span class="chip-subtitle" style="--chars: {glyph.label.length}">{glyph.label}</span>{/if}
    </div>
{:else if note}
    <div class="action-chip">
        <span class="chip-title">{note}</span>
    </div>
{/if}

<style lang="scss">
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
        color: rgba(250, 250, 250, 0.72);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .chip-more {
        color: rgba(250, 250, 250, 0.45);
    }

    /* Pictures and icons: bright where it matters, dim for the rest. */
    svg {
        fill: #fafafa;
        overflow: visible;

        .dim {
            fill: rgba(250, 250, 250, 0.22);
        }

        .line {
            fill: none;
            stroke: #fafafa;
            stroke-width: 9;
            stroke-linecap: round;

            &.dim {
                stroke: rgba(250, 250, 250, 0.22);
            }

            &.thin {
                stroke-width: 4;
            }
        }

        .halo {
            fill: rgba(250, 250, 250, 0.2);
        }

        .pad {
            fill: rgba(250, 250, 250, 0.26);
        }

        .track {
            fill: rgba(250, 250, 250, 0.32);
        }

        .grip {
            fill: rgba(12, 12, 14, 0.55);
        }

        path, circle, rect {
            transition: fill 0.15s;
        }
    }

    .picture {
        padding: 0;

        svg {
            width: 78%;
            height: 78%;
        }
    }

    /* Every icon and picture gets the same box, so labels on keys side by side line up. */
    .with-icon {
        gap: 3cqw;
        padding: 0 4cqw;

        .chip-icon {
            flex: none;
            width: 36cqw;
            height: 36cqw;
        }

        &.icon-only .chip-icon {
            width: 44cqw;
            height: 44cqw;
        }
    }

    .glyph {
        /* A long label ("CC 100/127") gets smaller rather than cut. */
        .chip-subtitle {
            font-size: min(12.5cqw, calc(108cqw / var(--chars)));
        }
    }

    .icon-keyboard .line {
        stroke-width: 6;
    }
</style>
