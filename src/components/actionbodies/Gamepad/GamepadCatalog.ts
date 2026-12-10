import { GamepadDpadDirection as D, GamepadKeycode as G } from "./GamepadActionData";

// A Mystrix is the gamepad, so its button numbers mean only what the game makes of them. The picture
// follows the usual numbering of a standard gamepad (W3C Gamepad, counted from 1); the stick and
// trigger axes follow how the firmware reports them: X/Y and Z/RX are the two sticks, RY and RZ the
// two triggers.

export const BUTTON_NAMES: { [button: number]: string } = {
    1: "A", 2: "B", 3: "X", 4: "Y", 5: "LB", 6: "RB", 7: "LT", 8: "RT",
    9: "View", 10: "Menu", 11: "LS", 12: "RS", 17: "Guide",
};

// Other names the same buttons go by, for the search.
export const BUTTON_ALIASES: { [button: number]: string } = {
    9: "select back", 10: "start", 11: "l3 left stick", 12: "r3 right stick", 17: "home",
};

export const isAxis = (key: number) => key >= G.GAMEPAD_X_AXIS && key <= G.GAMEPAD_RZ_AXIS;
export const isButton = (key: number) => key >= G.GAMEPAD_1 && key <= G.GAMEPAD_32;

// What each axis is on the picture, and what its ends are called.
export const AXES: { [key: number]: { name: string, minus: string, plus: string, raw: string } } = {
    [G.GAMEPAD_X_AXIS]: { name: "gamepad.axis.left_x", minus: "gamepad.dir.left", plus: "gamepad.dir.right", raw: "X" },
    [G.GAMEPAD_Y_AXIS]: { name: "gamepad.axis.left_y", minus: "gamepad.dir.up", plus: "gamepad.dir.down", raw: "Y" },
    [G.GAMEPAD_Z_AXIS]: { name: "gamepad.axis.right_x", minus: "gamepad.dir.left", plus: "gamepad.dir.right", raw: "Z" },
    [G.GAMEPAD_RX_AXIS]: { name: "gamepad.axis.right_y", minus: "gamepad.dir.up", plus: "gamepad.dir.down", raw: "RX" },
    [G.GAMEPAD_RY_AXIS]: { name: "gamepad.axis.lt", minus: "gamepad.dir.released", plus: "gamepad.dir.pressed", raw: "RY" },
    [G.GAMEPAD_RZ_AXIS]: { name: "gamepad.axis.rt", minus: "gamepad.dir.released", plus: "gamepad.dir.pressed", raw: "RZ" },
};

export const DPAD_NAMES: { [direction: number]: string } = {
    [D.GAMEPAD_DPAD_CENTERED]: "gamepad.dpad.centered",
    [D.GAMEPAD_DPAD_UP]: "gamepad.dpad.up",
    [D.GAMEPAD_DPAD_UP_RIGHT]: "gamepad.dpad.up_right",
    [D.GAMEPAD_DPAD_RIGHT]: "gamepad.dpad.right",
    [D.GAMEPAD_DPAD_DOWN_RIGHT]: "gamepad.dpad.down_right",
    [D.GAMEPAD_DPAD_DOWN]: "gamepad.dpad.down",
    [D.GAMEPAD_DPAD_DOWN_LEFT]: "gamepad.dpad.down_left",
    [D.GAMEPAD_DPAD_LEFT]: "gamepad.dpad.left",
    [D.GAMEPAD_DPAD_UP_LEFT]: "gamepad.dpad.up_left",
};

// A choice on the picture or in the list. Picking it sets these fields of the action's data; a stick
// direction or a trigger also sets the range, an axis from the list keeps the range it had.
export type PadChoice = { key: number, dpad?: number, begin?: number, end?: number };

export function sameChoice(data: any, choice: PadChoice): boolean {
    if (Number(data.key) !== choice.key) return false;
    if (choice.dpad !== undefined) return Number(data.dpad) === choice.dpad;
    if (choice.end !== undefined && isAxis(choice.key)) {
        // A stick direction is lit for a range that moves that way from the middle; a trigger for any range.
        if (choice.begin === -1) return true;
        const toward = Number(data.end) - Number(data.begin);
        return Math.sign(toward) === Math.sign(choice.end - (choice.begin ?? 0)) && Math.abs(toward) > 0;
    }
    return true;
}

// The picture: a modern gamepad seen from the front, in a 480 wide box, with the bumpers and the
// triggers behind them drawn above its top edge.
export const PAD_VIEWBOX = "18 40 444 328";

// The body: rounded top, wide shoulders, two grips tapering down. Symmetric about x = 240.
export const BODY_PATH =
    "M 240 84 C 196 84 150 86 112 93 C 80 99 60 108 50 124 C 38 144 32 176 30 212 C 28 252 36 300 54 334 " +
    "C 64 352 80 362 98 360 C 116 358 126 346 134 330 C 146 306 160 286 184 278 C 202 273 222 272 240 272 " +
    "C 258 272 278 273 296 278 C 320 286 334 306 346 330 C 354 346 364 358 382 360 C 400 362 416 352 426 334 " +
    "C 444 300 452 252 450 212 C 448 176 442 144 430 124 C 420 108 400 99 368 93 C 330 86 284 84 240 84 Z";

// The left bumper, a bar along the top edge, and the left trigger behind it; the right ones mirror them.
export const BUMPER_PATH = "M 60 107 C 74 98 90 93 112 89 C 140 84 170 82 198 81 A 5 5 0 0 0 198 71 " +
    "C 168 72 138 74 110 79 C 86 83 66 90 52 99 A 5.7 5.7 0 0 0 60 107 Z";
export const TRIGGER_PATH = "M 72 96 C 70 74 78 58 100 53 C 114 50 126 48 136 48 C 150 48 158 58 160 74 L 162 88 Z";
export const MIRROR = "matrix(-1 0 0 1 480 0)";

export const BUMPERS = [
    { button: 5, x: 118, y: 87.5, turn: -9, nx: 206, ny: 79, anchor: "start" },
    { button: 6, x: 362, y: 87.5, turn: 9, nx: 274, ny: 79, anchor: "end" },
];
export const TRIGGERS = [
    { axis: G.GAMEPAD_RY_AXIS, name: "LT", x: 118, y: 68, mirror: false },
    { axis: G.GAMEPAD_RZ_AXIS, name: "RT", x: 362, y: 68, mirror: true },
];

export const STICKS = [
    { x: 138, y: 160, click: 11, h: G.GAMEPAD_X_AXIS, v: G.GAMEPAD_Y_AXIS },
    { x: 290, y: 226, click: 12, h: G.GAMEPAD_Z_AXIS, v: G.GAMEPAD_RX_AXIS },
];

// A, B, X, Y in a diamond; each button's number sits outside it, away from the middle.
export const FACE = { x: 342, y: 160, buttons: [
    { button: 1, dx: 0, dy: 25, nx: 0, ny: 49, anchor: "middle" },
    { button: 2, dx: 25, dy: 0, nx: 42, ny: 2.5, anchor: "start" },
    { button: 3, dx: -25, dy: 0, nx: -42, ny: 2.5, anchor: "end" },
    { button: 4, dx: 0, dy: -25, nx: 0, ny: -44, anchor: "middle" },
] };

export const DPAD = { x: 190, y: 226, arm: 28, half: 11 };

// View and Menu either side of the middle, the guide button above them.
export const MIDDLE = [{ button: 9, x: 214, y: 152 }, { button: 10, x: 266, y: 152 }];
export const GUIDE = { button: 17, x: 240, y: 114 };

// Wedge between two angles (degrees, 0 to the right, clockwise) of a ring around (cx, cy).
export function wedge(cx: number, cy: number, inner: number, outer: number, from: number, to: number): string {
    const point = (radius: number, angle: number) => {
        const a = angle * Math.PI / 180;
        return `${(cx + radius * Math.cos(a)).toFixed(2)} ${(cy + radius * Math.sin(a)).toFixed(2)}`;
    };
    return `M ${point(inner, from)} L ${point(outer, from)} A ${outer} ${outer} 0 0 1 ${point(outer, to)} ` +
        `L ${point(inner, to)} A ${inner} ${inner} 0 0 0 ${point(inner, from)} Z`;
}

// Which way each D-pad direction points: x right, y down.
export const DPAD_VECTORS: { [direction: number]: [number, number] } = {
    [D.GAMEPAD_DPAD_UP]: [0, -1],
    [D.GAMEPAD_DPAD_UP_RIGHT]: [1, -1],
    [D.GAMEPAD_DPAD_RIGHT]: [1, 0],
    [D.GAMEPAD_DPAD_DOWN_RIGHT]: [1, 1],
    [D.GAMEPAD_DPAD_DOWN]: [0, 1],
    [D.GAMEPAD_DPAD_DOWN_LEFT]: [-1, 1],
    [D.GAMEPAD_DPAD_LEFT]: [-1, 0],
    [D.GAMEPAD_DPAD_UP_LEFT]: [-1, -1],
};

// The stick axes that run across (the others run up and down).
export const ACROSS_AXES = new Set([G.GAMEPAD_X_AXIS, G.GAMEPAD_Z_AXIS]);
export const TRIGGER_AXES = new Set([G.GAMEPAD_RY_AXIS, G.GAMEPAD_RZ_AXIS]);

// How an axis value (-1 to 1) reads: a trigger from 0% released to 100% fully pressed, a stick from
// -100% to +100% around the middle. What is sent stays the value.
export const axisPercent = (axis: number, value: number) => {
    const v = Math.max(-1, Math.min(1, Number(value) || 0));
    return TRIGGER_AXES.has(axis) ? Math.round((v + 1) * 50) : Math.round(v * 100);
};
export const axisValue = (axis: number, percent: number) => TRIGGER_AXES.has(axis) ? percent / 50 - 1 : percent / 100;

// A value of an axis in words: a trigger as how far in it is, a stick as how far and which way.
export function sayAxisValue(translate: (key: string) => string, axisKey: number, value: number): string {
    const p = axisPercent(axisKey, value);
    if (TRIGGER_AXES.has(axisKey)) return `${p}%`;
    const axis = AXES[axisKey];
    if (!axis || p === 0) return `0% · ${translate('gamepad.dir.center')}`;
    return `${p > 0 ? "+" : ""}${p}% · ${translate(p > 0 ? axis.plus : axis.minus)}`;
}
