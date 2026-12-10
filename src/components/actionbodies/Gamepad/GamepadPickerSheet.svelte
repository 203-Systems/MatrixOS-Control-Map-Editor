<script lang="ts">
    // Picks a gamepad control on a picture of a gamepad or from a list. A button or a D-pad direction
    // is picked at once; an axis is set up here (which way, how far, how it follows the press) and
    // picked with Done. Picking closes the sheet with a `pick` event carrying the fields to set on the
    // action's data; Esc or a click beside it close it with `close`.
    import { createEventDispatcher } from "svelte";
    import PickerSheet from "../../common/PickerSheet.svelte";
    import { AnalogSource, GamepadDpadDirection as D, GamepadKeycode as G } from "./GamepadActionData";
    import {
        AXES, BODY_PATH, BUMPER_PATH, BUMPERS, BUTTON_ALIASES, BUTTON_NAMES, DPAD, DPAD_NAMES, FACE, GUIDE, MIDDLE, MIRROR,
        PAD_VIEWBOX, STICKS, TRIGGER_AXES, TRIGGER_PATH, TRIGGERS, axisPercent, axisValue, isAxis, sameChoice, sayAxisValue, wedge,
    } from "./GamepadCatalog";
    import type { PadChoice } from "./GamepadCatalog";
    import { Search } from "carbon-icons-svelte";

    import { t } from "$lib/translations";

    const dispatch = createEventDispatcher();

    // The action's data now: { key, analog, begin, end, dpad }
    export let current: any;

    // What the sheet shows picked: the action's control, then an axis being set up here.
    let draft: any = {
        key: current?.key === undefined || current?.key === null ? undefined : Number(current.key),
        dpad: current?.dpad,
        analog: current?.analog,
        begin: Number(current?.begin ?? 0),
        end: Number(current?.end ?? 1),
    };

    function choose(choice: PadChoice) {
        if (!isAxis(choice.key)) {
            const detail: any = { key: choice.key };
            if (choice.dpad !== undefined) detail.dpad = choice.dpad;
            dispatch("pick", detail);
            return;
        }
        // A stick direction or a trigger brings its range; an axis from the list keeps the one set.
        draft = {
            ...draft,
            key: choice.key,
            analog: draft.analog ?? AnalogSource.KeyForce,
            begin: choice.begin ?? draft.begin,
            end: choice.end ?? draft.end,
        };
    }

    function done() {
        dispatch("pick", { key: draft.key, analog: draft.analog, begin: draft.begin, end: draft.end });
    }

    // Whether a spot on the picture is what is picked here.
    $: lit = (choice: PadChoice) => draft.key !== undefined && sameChoice(draft, choice);

    function keyActivate(event: KeyboardEvent, choice: PadChoice) {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            choose(choice);
        }
    }

    const button = (n: number): PadChoice => ({ key: G.GAMEPAD_1 + n - 1 });
    const dpad = (direction: number): PadChoice => ({ key: G.GAMEPAD_DPAD, dpad: direction });
    const push = (axis: number, sign: 1 | -1): PadChoice => ({ key: axis, begin: 0, end: sign });
    const trigger = (axis: number): PadChoice => ({ key: axis, begin: -1, end: 1 });

    $: buttonName = (n: number) => BUTTON_NAMES[n] ? `${$t('gamepad.button_n', { num: n })} · ${BUTTON_NAMES[n]}` : $t('gamepad.button_n', { num: n });

    // ---- The axis being set up ----

    $: axis = draft.key !== undefined && isAxis(draft.key) ? AXES[draft.key] : undefined;
    $: isTrigger = TRIGGER_AXES.has(draft.key);
    // A trigger reads 0% released to 100% fully pressed, a stick -100% to +100% around the middle;
    // what is stored and sent stays -1 to 1.
    $: say = (value: number) => sayAxisValue($t, Number(draft.key), value);
    $: rangeMin = isTrigger ? 0 : -100;

    function setRange(which: "begin" | "end", event: Event) {
        draft = { ...draft, [which]: axisValue(Number(draft.key), Number((event.currentTarget as HTMLInputElement).value)) };
    }

    // ---- The picture ----

    // A small arrow pointing out from (cx, cy) at an angle, `r` out: which way a stick wedge or a D-pad arm goes.
    function arrow(cx: number, cy: number, degrees: number, r: number, size = 3): string {
        const a = (degrees * Math.PI) / 180;
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        const ux = Math.cos(a), uy = Math.sin(a);
        const tip = [x + ux * size, y + uy * size];
        const l = [x - ux * size * 0.6 - uy * size, y - uy * size * 0.6 + ux * size];
        const rr = [x - ux * size * 0.6 + uy * size, y - uy * size * 0.6 - ux * size];
        return `M ${tip[0].toFixed(2)} ${tip[1].toFixed(2)} L ${l[0].toFixed(2)} ${l[1].toFixed(2)} L ${rr[0].toFixed(2)} ${rr[1].toFixed(2)} Z`;
    }

    // The D-pad's up arm, from the hub out, its outer end rounded; the others are it turned.
    const ARM = (() => {
        const { x, y, arm, half } = DPAD, r = 3.5;
        return `M ${x - half} ${y - half + 0.5} V ${y - arm + r} Q ${x - half} ${y - arm} ${x - half + r} ${y - arm} ` +
            `H ${x + half - r} Q ${x + half} ${y - arm} ${x + half} ${y - arm + r} V ${y - half + 0.5} Z`;
    })();
    // The whole cross's outline, drawn over the arms.
    const CROSS = (() => {
        const { x, y, arm: a, half: h } = DPAD, r = 3.5;
        return `M ${x - h} ${y - a + r} Q ${x - h} ${y - a} ${x - h + r} ${y - a} H ${x + h - r} Q ${x + h} ${y - a} ${x + h} ${y - a + r} ` +
            `V ${y - h} H ${x + a - r} Q ${x + a} ${y - h} ${x + a} ${y - h + r} V ${y + h - r} Q ${x + a} ${y + h} ${x + a - r} ${y + h} ` +
            `H ${x + h} V ${y + a - r} Q ${x + h} ${y + a} ${x + h - r} ${y + a} H ${x - h + r} Q ${x - h} ${y + a} ${x - h} ${y + a - r} ` +
            `V ${y + h} H ${x - a + r} Q ${x - a} ${y + h} ${x - a} ${y + h - r} V ${y - h + r} Q ${x - a} ${y - h} ${x - a + r} ${y - h} H ${x - h} Z`;
    })();
    const ARMS = [
        { d: D.GAMEPAD_DPAD_UP, turn: 0 }, { d: D.GAMEPAD_DPAD_RIGHT, turn: 90 },
        { d: D.GAMEPAD_DPAD_DOWN, turn: 180 }, { d: D.GAMEPAD_DPAD_LEFT, turn: 270 },
    ];
    const DIAGONALS = [
        { d: D.GAMEPAD_DPAD_UP_LEFT, dx: -1, dy: -1 }, { d: D.GAMEPAD_DPAD_UP_RIGHT, dx: 1, dy: -1 },
        { d: D.GAMEPAD_DPAD_DOWN_LEFT, dx: -1, dy: 1 }, { d: D.GAMEPAD_DPAD_DOWN_RIGHT, dx: 1, dy: 1 },
    ];

    // ---- The list ----

    let query = "";

    type Item = { choice: PadChoice, label: string, title: string, search: string };
    $: groups = [
        {
            title: 'gamepad.buttons',
            items: Array.from({ length: 32 }, (_, i) => i + 1).map((n): Item => ({
                choice: button(n), label: String(n), title: buttonName(n),
                search: `${n} ${BUTTON_NAMES[n] ?? ""} ${BUTTON_ALIASES[n] ?? ""} ${$t('gamepad.button_n', { num: n })}`,
            })),
        },
        {
            title: 'gamepad.dpad',
            items: [D.GAMEPAD_DPAD_UP, D.GAMEPAD_DPAD_UP_RIGHT, D.GAMEPAD_DPAD_RIGHT, D.GAMEPAD_DPAD_DOWN_RIGHT,
                D.GAMEPAD_DPAD_DOWN, D.GAMEPAD_DPAD_DOWN_LEFT, D.GAMEPAD_DPAD_LEFT, D.GAMEPAD_DPAD_UP_LEFT].map((direction): Item => ({
                choice: dpad(direction), label: $t(DPAD_NAMES[direction]), title: `${$t('gamepad.dpad')} · ${$t(DPAD_NAMES[direction])}`,
                search: `dpad hat ${$t('gamepad.dpad')} ${$t(DPAD_NAMES[direction])}`,
            })),
        },
        {
            title: 'gamepad.axes',
            items: Object.keys(AXES).map(Number).map((axisKey): Item => ({
                choice: { key: axisKey }, label: $t(AXES[axisKey].name), title: $t('gamepad.axis_raw', { axis: AXES[axisKey].raw }),
                search: `${AXES[axisKey].raw} axis ${$t(AXES[axisKey].name)} ${$t('gamepad.axes')}`,
            })),
        },
    ];
    $: words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    $: shown = groups
        .map((group) => ({
            title: group.title,
            items: words.length === 0 ? group.items : group.items.filter((item) => {
                const text = `${item.search} ${$t(group.title)}`.toLowerCase();
                return words.every((word) => text.includes(word));
            }),
        }))
        .filter((group) => group.items.length > 0);

    function searchKey(event: KeyboardEvent) {
        if (event.key === "Enter" && shown.length > 0) choose(shown[0].items[0].choice);
        else if (event.key === "Escape" && query !== "") {
            // Esc clears what is typed first, then closes the sheet.
            event.preventDefault();
            query = "";
        }
    }

    $: listLit = (choice: PadChoice) => choice.dpad === undefined && choice.end === undefined
        ? draft.key === choice.key
        : lit(choice);
</script>

<PickerSheet title={$t('gamepad.sheet_title')} subtitle={$t('gamepad.pick_hint')} on:close>
    <div class="pad-sheet">
        <div class="pad-stage">
            <!-- A gamepad from the front, its bumpers and triggers above it: click what this key should press -->
            <svg class="pad" viewBox={PAD_VIEWBOX} role="group" aria-label={$t('gamepad.select_a_key')}>
                <!-- Triggers (axes), behind the bumpers -->
                {#each TRIGGERS as tr}
                    {@const choice = trigger(tr.axis)}
                    <g class="hot" class:on={lit(choice)} role="button" tabindex="0" aria-label={$t(AXES[tr.axis].name)}
                       on:click={() => choose(choice)} on:keydown={(e) => keyActivate(e, choice)}>
                        <title>{$t(AXES[tr.axis].name)} · {$t('gamepad.axis_raw', { axis: AXES[tr.axis].raw })}</title>
                        <path class="shape" d={TRIGGER_PATH} transform={tr.mirror ? MIRROR : undefined}/>
                        <text class="name" x={tr.x} y={tr.y}>{tr.name}</text>
                    </g>
                {/each}

                <path class="body" d={BODY_PATH}/>

                <!-- Bumpers along the top edge -->
                {#each BUMPERS as bumper, i}
                    <g class="hot" class:on={lit(button(bumper.button))} role="button" tabindex="0" aria-label={buttonName(bumper.button)}
                       on:click={() => choose(button(bumper.button))} on:keydown={(e) => keyActivate(e, button(bumper.button))}>
                        <title>{buttonName(bumper.button)}</title>
                        <path class="shape" d={BUMPER_PATH} transform={i === 1 ? MIRROR : undefined}/>
                        <text class="name small" x={bumper.x} y={bumper.y} transform="rotate({bumper.turn} {bumper.x} {bumper.y})">{BUTTON_NAMES[bumper.button]}</text>
                    </g>
                    <text class="num" x={bumper.nx} y={bumper.ny} text-anchor={bumper.anchor}>{bumper.button}</text>
                {/each}

                <!-- Left stick, right stick: push one way for that direction, press the middle for its button -->
                {#each STICKS as stick}
                    <circle class="well" cx={stick.x} cy={stick.y} r="30"/>
                    {#each [
                        { axisKey: stick.v, sign: -1, from: 225, to: 315, at: 270 },
                        { axisKey: stick.h, sign: 1, from: 315, to: 405, at: 0 },
                        { axisKey: stick.v, sign: 1, from: 45, to: 135, at: 90 },
                        { axisKey: stick.h, sign: -1, from: 135, to: 225, at: 180 },
                    ] as arm}
                        {@const choice = push(arm.axisKey, arm.sign > 0 ? 1 : -1)}
                        <g class="hot" class:on={lit(choice)} role="button" tabindex="0"
                           aria-label="{$t(AXES[arm.axisKey].name)} {$t(arm.sign > 0 ? AXES[arm.axisKey].plus : AXES[arm.axisKey].minus)}"
                           on:click={() => choose(choice)} on:keydown={(e) => keyActivate(e, choice)}>
                            <title>{$t(AXES[arm.axisKey].name)} → {$t(arm.sign > 0 ? AXES[arm.axisKey].plus : AXES[arm.axisKey].minus)} · {$t('gamepad.axis_raw', { axis: AXES[arm.axisKey].raw })}</title>
                            <path class="shape" d={wedge(stick.x, stick.y, 14, 27, arm.from + 4, arm.to - 4)}/>
                            <path class="glyph" d={arrow(stick.x, stick.y, arm.at, 19.5, 2.6)}/>
                        </g>
                    {/each}
                    <g class="hot" class:on={lit(button(stick.click))} role="button" tabindex="0" aria-label={buttonName(stick.click)}
                       on:click={() => choose(button(stick.click))} on:keydown={(e) => keyActivate(e, button(stick.click))}>
                        <title>{buttonName(stick.click)}</title>
                        <circle class="shape" cx={stick.x} cy={stick.y} r="11"/>
                        <text class="name small" x={stick.x} y={stick.y + 3}>{BUTTON_NAMES[stick.click]}</text>
                    </g>
                    <text class="num" x={stick.x} y={stick.y + 42}>{stick.click}</text>
                {/each}

                <!-- D-pad: one cross; its diagonals show in the corners while the pointer is on it -->
                <g class="dpad">
                {#each ARMS as arm}
                    <g class="hot" class:on={lit(dpad(arm.d))} role="button" tabindex="0" aria-label="{$t('gamepad.dpad')} {$t(DPAD_NAMES[arm.d])}"
                       on:click={() => choose(dpad(arm.d))} on:keydown={(e) => keyActivate(e, dpad(arm.d))}>
                        <title>{$t('gamepad.dpad')} · {$t(DPAD_NAMES[arm.d])}</title>
                        <g transform="rotate({arm.turn} {DPAD.x} {DPAD.y})">
                            <path class="shape flat" d={ARM}/>
                            <path class="glyph" d={arrow(DPAD.x, DPAD.y, 270, 19, 2.6)}/>
                        </g>
                    </g>
                {/each}
                <rect class="hub" x={DPAD.x - DPAD.half} y={DPAD.y - DPAD.half} width={DPAD.half * 2} height={DPAD.half * 2}/>
                <path class="outline" d={CROSS}/>
                {#each DIAGONALS as diagonal}
                    <g class="hot diagonal" class:on={lit(dpad(diagonal.d))} role="button" tabindex="0" aria-label="{$t('gamepad.dpad')} {$t(DPAD_NAMES[diagonal.d])}"
                       on:click={() => choose(dpad(diagonal.d))} on:keydown={(e) => keyActivate(e, dpad(diagonal.d))}>
                        <title>{$t('gamepad.dpad')} · {$t(DPAD_NAMES[diagonal.d])}</title>
                        <circle class="target" cx={DPAD.x + diagonal.dx * 21} cy={DPAD.y + diagonal.dy * 21} r="8"/>
                        <circle class="shape" cx={DPAD.x + diagonal.dx * 21} cy={DPAD.y + diagonal.dy * 21} r="4"/>
                    </g>
                {/each}
                </g>

                <!-- A, B, X, Y -->
                {#each FACE.buttons as face}
                    <g class="hot" class:on={lit(button(face.button))} role="button" tabindex="0" aria-label={buttonName(face.button)}
                       on:click={() => choose(button(face.button))} on:keydown={(e) => keyActivate(e, button(face.button))}>
                        <title>{buttonName(face.button)}</title>
                        <circle class="shape" cx={FACE.x + face.dx} cy={FACE.y + face.dy} r="12.5"/>
                        <text class="name" x={FACE.x + face.dx} y={FACE.y + face.dy + 3.6}>{BUTTON_NAMES[face.button]}</text>
                    </g>
                    <text class="num" x={FACE.x + face.nx} y={FACE.y + face.ny} text-anchor={face.anchor}>{face.button}</text>
                {/each}

                <!-- View, Menu, and the guide button above them -->
                {#each MIDDLE as middle}
                    <g class="hot" class:on={lit(button(middle.button))} role="button" tabindex="0" aria-label={buttonName(middle.button)}
                       on:click={() => choose(button(middle.button))} on:keydown={(e) => keyActivate(e, button(middle.button))}>
                        <title>{buttonName(middle.button)}</title>
                        <circle class="shape" cx={middle.x} cy={middle.y} r="9"/>
                        {#if middle.button === 9}
                            <rect class="glyph line" x={middle.x - 3.6} y={middle.y - 3.6} width="5" height="5" rx="0.8"/>
                            <rect class="glyph line" x={middle.x - 1.4} y={middle.y - 1.4} width="5" height="5" rx="0.8"/>
                        {:else}
                            <path class="glyph line" d="M {middle.x - 3.6} {middle.y - 2.6} h 7.2 M {middle.x - 3.6} {middle.y} h 7.2 M {middle.x - 3.6} {middle.y + 2.6} h 7.2"/>
                        {/if}
                    </g>
                    <text class="caption" x={middle.x} y={middle.y + 21}>{BUTTON_NAMES[middle.button]} <tspan class="num">{middle.button}</tspan></text>
                {/each}
                <g class="hot" class:on={lit(button(GUIDE.button))} role="button" tabindex="0" aria-label={buttonName(GUIDE.button)}
                   on:click={() => choose(button(GUIDE.button))} on:keydown={(e) => keyActivate(e, button(GUIDE.button))}>
                    <title>{buttonName(GUIDE.button)}</title>
                    <circle class="shape" cx={GUIDE.x} cy={GUIDE.y} r="12"/>
                    <circle class="glyph line" cx={GUIDE.x} cy={GUIDE.y} r="4.5"/>
                </g>
                <text class="caption" x={GUIDE.x} y={GUIDE.y - 18}>{BUTTON_NAMES[GUIDE.button]} <tspan class="num">{GUIDE.button}</tspan></text>
            </svg>
        </div>

        <aside class="pad-side">
            {#if axis}
                <div class="axis-panel">
                    <div class="axis-head">
                        <span class="axis-name">{$t(axis.name)}</span>
                        <span class="axis-raw">{$t('gamepad.axis_raw', { axis: axis.raw })}</span>
                    </div>
                    <div class="segmented">
                        <button class:active={Number(draft.analog) === AnalogSource.Binary} on:click={() => (draft = { ...draft, analog: AnalogSource.Binary })}>{$t('gamepad.source_binary')}</button>
                        <button class:active={Number(draft.analog) === AnalogSource.KeyForce} on:click={() => (draft = { ...draft, analog: AnalogSource.KeyForce })}>{$t('gamepad.source_force')}</button>
                    </div>
                    <div class="range-line">
                        <span class="range-label">{$t('gamepad.released')}</span>
                        <input type="range" min={rangeMin} max="100" step="1" value={axisPercent(Number(draft.key), draft.begin)} on:input={(e) => setRange("begin", e)}/>
                        <span class="range-value">{say(draft.begin)}</span>
                    </div>
                    <div class="range-line">
                        <span class="range-label">{Number(draft.analog) === AnalogSource.KeyForce ? $t('gamepad.pressed_full') : $t('gamepad.pressed')}</span>
                        <input type="range" min={rangeMin} max="100" step="1" value={axisPercent(Number(draft.key), draft.end)} on:input={(e) => setRange("end", e)}/>
                        <span class="range-value">{say(draft.end)}</span>
                    </div>
                    <div class="presets">
                        {#if isTrigger}
                            <button on:click={() => choose({ key: draft.key, begin: -1, end: 1 })}>{$t('gamepad.preset_full')}</button>
                            <button on:click={() => choose({ key: draft.key, begin: 0, end: 1 })}>{$t('gamepad.preset_half')}</button>
                        {:else}
                            <button on:click={() => choose({ key: draft.key, begin: 0, end: -1 })}>{$t('gamepad.preset_push', { dir: $t(axis.minus) })}</button>
                            <button on:click={() => choose({ key: draft.key, begin: 0, end: 1 })}>{$t('gamepad.preset_push', { dir: $t(axis.plus) })}</button>
                            <button on:click={() => choose({ key: draft.key, begin: -1, end: 1 })}>{$t('gamepad.preset_sweep', { from: $t(axis.minus), to: $t(axis.plus) })}</button>
                        {/if}
                    </div>
                    <div class="axis-done">
                        <span>{$t('gamepad.axis_done_hint')}</span>
                        <button class="done" on:click={done}>{$t('gamepad.done')}</button>
                    </div>
                </div>
            {/if}

            <label class="search">
                <Search size={16}/>
                <input type="text" bind:value={query} placeholder={$t('gamepad.search_placeholder')} data-autofocus
                       spellcheck="false" autocomplete="off" on:keydown={searchKey}/>
            </label>
            <div class="groups">
                {#each shown as group (group.title)}
                    <div class="group-title">{$t(group.title)}</div>
                    <div class="group-items" class:numbers={group.title === 'gamepad.buttons'}>
                        {#each group.items as item}
                            <button class="pad-chip" class:current={listLit(item.choice)} title={item.title} on:click={() => choose(item.choice)}>{item.label}</button>
                        {/each}
                    </div>
                {:else}
                    <div class="no-match">{$t('gamepad.no_match')}</div>
                {/each}
            </div>
        </aside>
    </div>
    <svelte:fragment slot="foot">{$t('gamepad.numbering_hint')}</svelte:fragment>
</PickerSheet>

<style lang="scss">
    .pad-sheet {
        display: grid;
        grid-template-columns: minmax(0, 1.55fr) minmax(280px, 1fr);
        gap: 24px;
        align-items: stretch;
    }

    /* The picture sits in the middle of the height the list beside it takes */
    .pad-stage {
        display: flex;
        align-items: center;
        padding: 4px;
    }

    .pad {
        width: 100%;
        height: auto;
        display: block;
        overflow: visible;
        user-select: none;
        font-family: var(--sans);

        .body {
            fill: #1d1d22;
            stroke: rgba(255, 255, 255, 0.16);
            stroke-width: 1.5;
            stroke-linejoin: round;
        }

        .well {
            fill: #18181c;
            stroke: rgba(255, 255, 255, 0.07);
            stroke-width: 1;
        }

        .hub {
            fill: var(--chip-bg);
        }

        .outline {
            fill: none;
            stroke: var(--chip-line);
            stroke-width: 1;
            pointer-events: none;
        }

        text {
            pointer-events: none;
            text-anchor: middle;
        }

        .num {
            fill: var(--faint);
            font-family: var(--mono);
            font-size: 7px;
            font-weight: 500;
        }

        .caption {
            fill: var(--muted);
            font-size: 7.5px;
            font-weight: 500;
            letter-spacing: 0.02em;

            .num {
                font-size: 6.5px;
            }
        }

        .dpad:hover .diagonal .shape,
        .diagonal:focus-visible .shape,
        .diagonal.on .shape {
            opacity: 1;
        }

        .hot {
            cursor: pointer;
            outline: none;

            .shape {
                fill: var(--chip-bg);
                stroke: var(--chip-line);
                stroke-width: 1;
                transition: fill 0.1s, stroke 0.1s;

                &.flat {
                    stroke: none;
                }
            }

            .glyph {
                fill: var(--faint);
                pointer-events: none;
                transition: fill 0.1s, stroke 0.1s;

                &.line {
                    fill: none;
                    stroke: var(--muted);
                    stroke-width: 1.1;
                    stroke-linecap: round;
                }
            }

            .name {
                fill: var(--chip-text);
                font-size: 10px;
                font-weight: 600;

                &.small {
                    font-size: 8px;
                }
            }

            .target {
                fill: transparent;
            }

            &.diagonal .shape {
                opacity: 0;
                transition: opacity 0.12s, fill 0.1s;
            }

            &:hover .shape {
                fill: var(--chip-hover);
            }

            &:hover .glyph {
                fill: var(--muted);
            }

            &:focus-visible .shape {
                stroke: var(--chip-hit);
                stroke-width: 1.5;
            }

            &.on {
                .shape {
                    fill: var(--chip-on-bg);
                    stroke: var(--chip-on-bg);
                }

                .glyph {
                    fill: var(--chip-on-text);

                    &.line {
                        fill: none;
                        stroke: var(--chip-on-text);
                    }
                }

                .name {
                    fill: var(--chip-on-text);
                }
            }
        }
    }

    .pad-side {
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-width: 0;
    }

    .axis-panel {
        display: flex;
        flex-direction: column;
        gap: 9px;
        padding: 12px;
        border: 1px solid var(--chip-line);
        border-radius: 6px;
        background: var(--control-bg);
        animation: panel-in 0.14s ease-out;

        .segmented {
            border-color: transparent;
            background: var(--bg-2);

            button {
                height: 26px;
                font-size: 0.74rem;
                font-weight: 500;
            }
        }
    }

    @keyframes panel-in {
        from { opacity: 0; transform: translateY(-3px); }
        to { opacity: 1; transform: none; }
    }

    .axis-head {
        display: flex;
        align-items: baseline;
        gap: 8px;

        .axis-name {
            color: var(--text-strong);
            font-size: 0.84rem;
            font-weight: 600;
        }

        .axis-raw {
            color: var(--faint);
            font-family: var(--mono);
            font-size: 0.68rem;
        }
    }

    .range-line {
        display: grid;
        grid-template-columns: 4.6em 1fr 7em;
        align-items: center;
        gap: 8px;
        font-size: 0.74rem;

        .range-label {
            color: var(--muted);
        }

        input {
            width: 100%;
            min-width: 0;
        }

        .range-value {
            color: var(--text);
            font-family: var(--mono);
            font-size: 0.7rem;
            text-align: right;
            white-space: nowrap;
        }
    }

    .presets {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;

        button {
            height: 26px;
            padding: 0 10px;
            border: 1px solid var(--chip-line);
            border-radius: var(--chip-radius);
            background: var(--chip-bg);
            color: var(--chip-text);
            font-size: 0.72rem;
            font-weight: 500;

            &:hover {
                background: var(--chip-hover);
                color: var(--text-strong);
            }

            &:focus-visible {
                outline: none;
                box-shadow: var(--chip-ring);
            }
        }
    }

    .axis-done {
        display: flex;
        align-items: center;
        gap: 10px;
        padding-top: 2px;
        color: var(--muted);
        font-size: 0.72rem;

        .done {
            margin-left: auto;
            height: 30px;
            padding: 0 18px;
            border: none;
            border-radius: var(--chip-radius);
            background: var(--chip-on-bg);
            color: var(--chip-on-text);
            font-size: 0.78rem;
            font-weight: 600;
            cursor: pointer;

            &:hover {
                background: #fff;
            }

            &:focus-visible {
                outline: none;
                box-shadow: var(--chip-ring);
            }
        }
    }

    .search {
        display: flex;
        align-items: center;
        gap: 8px;
        height: var(--control-height);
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

    .groups {
        max-height: 46vh;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 5px;
        padding: 2px 2px 2px 0;
        scrollbar-width: thin;
    }

    .group-title {
        margin-top: 6px;
        color: var(--faint);
        font-size: 0.68rem;
        font-weight: 500;
    }

    .group-items {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;

        &.numbers .pad-chip {
            min-width: 30px;
            padding: 0 6px;
        }
    }

    .pad-chip {
        height: 28px;
        padding: 0 10px;
        border: 1px solid var(--chip-line);
        border-radius: var(--chip-radius);
        background: var(--chip-bg);
        color: var(--chip-text);
        font-family: var(--sans);
        font-size: 0.74rem;
        font-weight: 500;
        white-space: nowrap;
        cursor: pointer;
        transition: background-color 0.1s, color 0.1s;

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

    .no-match {
        padding: 8px 0;
        color: var(--muted);
        font-size: 0.74rem;
    }
</style>
