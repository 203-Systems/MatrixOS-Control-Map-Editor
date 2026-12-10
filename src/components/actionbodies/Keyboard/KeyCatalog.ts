import { KeyboardScanCode as K } from "./ScanCode";

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);

// What a browser calls a key (KeyboardEvent.code, the key's place, not its letter) to its HID usage.
export const CODE_TO_KEY: { [code: string]: number } = {
    Enter: K.KEY_ENTER, Escape: K.KEY_ESC, Backspace: K.KEY_BACKSPACE, Tab: K.KEY_TAB, Space: K.KEY_SPACE,
    Minus: K.KEY_MINUS, Equal: K.KEY_EQUAL, BracketLeft: K.KEY_LEFT_BRACE, BracketRight: K.KEY_RIGHT_BRACE,
    Backslash: K.KEY_BACKSLASH, IntlHash: K.KEY_NON_US_NUM, Semicolon: K.KEY_SEMICOLON, Quote: K.KEY_QUOTE,
    Backquote: K.KEY_TILDE, Comma: K.KEY_COMMA, Period: K.KEY_PERIOD, Slash: K.KEY_SLASH, CapsLock: K.KEY_CAPS_LOCK,
    PrintScreen: K.KEY_PRINT, ScrollLock: K.KEY_SCROLL_LOCK, Pause: K.KEY_PAUSE, Insert: K.KEY_INSERT,
    Home: K.KEY_HOME, PageUp: K.KEY_PAGE_UP, Delete: K.KEY_DELETE, End: K.KEY_END, PageDown: K.KEY_PAGE_DOWN,
    ArrowRight: K.KEY_RIGHT_ARROW, ArrowLeft: K.KEY_LEFT_ARROW, ArrowDown: K.KEY_DOWN_ARROW, ArrowUp: K.KEY_UP_ARROW,
    NumLock: K.KEY_NUM_LOCK, NumpadDivide: K.KEYPAD_DIVIDE, NumpadMultiply: K.KEYPAD_MULTIPLY,
    NumpadSubtract: K.KEYPAD_SUBTRACT, NumpadAdd: K.KEYPAD_ADD, NumpadEnter: K.KEYPAD_ENTER, NumpadDecimal: K.KEYPAD_DOT,
    IntlBackslash: K.KEY_NON_US, ContextMenu: K.KEY_APPLICATION,
    ControlLeft: K.KEY_LEFT_CTRL, ShiftLeft: K.KEY_LEFT_SHIFT, AltLeft: K.KEY_LEFT_ALT, MetaLeft: K.KEY_LEFT_GUI,
    ControlRight: K.KEY_RIGHT_CTRL, ShiftRight: K.KEY_RIGHT_SHIFT, AltRight: K.KEY_RIGHT_ALT, MetaRight: K.KEY_RIGHT_GUI,
    OSLeft: K.KEY_LEFT_GUI, OSRight: K.KEY_RIGHT_GUI,
};
for (let i = 0; i < 26; i++) CODE_TO_KEY[`Key${String.fromCharCode(65 + i)}`] = K.KEY_A + i;
for (let i = 1; i <= 9; i++) CODE_TO_KEY[`Digit${i}`] = K.KEY_1 + i - 1;
CODE_TO_KEY.Digit0 = K.KEY_0;
for (let i = 1; i <= 12; i++) CODE_TO_KEY[`F${i}`] = K.KEY_F1 + i - 1;
for (let i = 1; i <= 9; i++) CODE_TO_KEY[`Numpad${i}`] = K.KEYPAD_1 + i - 1;
CODE_TO_KEY.Numpad0 = K.KEYPAD_0;

// Keys a browser sees that are not in the list: sent as a custom key code (HID keyboard page).
export const CODE_TO_CUSTOM: { [code: string]: number } = {
    NumpadEqual: 0x67, NumpadComma: 0x85, IntlRo: 0x87, KanaMode: 0x88, IntlYen: 0x89, Convert: 0x8A,
    NonConvert: 0x8B, Lang1: 0x90, Lang2: 0x91, Help: 0x75, AudioVolumeMute: 0x7F, AudioVolumeUp: 0x80,
    AudioVolumeDown: 0x81, VolumeMute: 0x7F, VolumeUp: 0x80, VolumeDown: 0x81, Power: 0x66,
    Open: 0x74, Select: 0x77, Again: 0x79, Undo: 0x7A, Cut: 0x7B, Copy: 0x7C, Paste: 0x7D, Find: 0x7E,
};
for (let i = 13; i <= 24; i++) CODE_TO_CUSTOM[`F${i}`] = 0x68 + i - 13;

export const MODIFIER_KEYS = new Set([
    K.KEY_LEFT_CTRL, K.KEY_LEFT_SHIFT, K.KEY_LEFT_ALT, K.KEY_LEFT_GUI,
    K.KEY_RIGHT_CTRL, K.KEY_RIGHT_SHIFT, K.KEY_RIGHT_ALT, K.KEY_RIGHT_GUI,
]);

// Other words people search with, beside a key's own names.
export const KEY_ALIASES: { [key: number]: string } = {
    [K.KEY_ESC]: "escape",
    [K.KEY_ENTER]: "return",
    [K.KEY_BACKSPACE]: "back delete",
    [K.KEY_DELETE]: "del",
    [K.KEY_SPACE]: "spacebar",
    [K.KEY_PAGE_UP]: "pgup",
    [K.KEY_PAGE_DOWN]: "pgdn",
    [K.KEY_UP_ARROW]: "arrow",
    [K.KEY_DOWN_ARROW]: "arrow",
    [K.KEY_LEFT_ARROW]: "arrow",
    [K.KEY_RIGHT_ARROW]: "arrow",
    [K.KEY_LEFT_CTRL]: "control",
    [K.KEY_RIGHT_CTRL]: "control",
    [K.KEY_LEFT_GUI]: "windows win cmd command meta super",
    [K.KEY_RIGHT_GUI]: "windows win cmd command meta super",
    [K.KEY_LEFT_ALT]: "option",
    [K.KEY_RIGHT_ALT]: "option altgr",
    [K.KEY_TILDE]: "` grave backquote",
    [K.KEY_QUOTE]: "' apostrophe",
    [K.KEY_PRINT]: "printscreen prtsc",
    [K.KEY_APPLICATION]: "menu context",
    [K.KEY_NON_US]: "intl \\ <",
    [K.KEY_NON_US_NUM]: "intl #",
};

// ---- The keyboard in the key picker ----

// A key on the picture, in key widths from its top left: x, y, then w and h (1 when left out), and the
// legend printed on it when the key's short name is not what keyboards print.
export type LayoutKey = { key: number, x: number, y: number, w?: number, h?: number, legend?: string };

// A full size keyboard: the main block, the function row, the navigation keys and arrows, the numpad.
// Clusters (the function row, the main block, navigation, the numpad) sit a quarter key apart.
const GAP = 0.25;
const NAV = 15 + GAP, PAD = NAV + 3 + GAP;
export const LAYOUT_SIZE = { w: PAD + 4, h: 1 + GAP + 5 };

const row = (keys: number[], x: number, y: number): LayoutKey[] => keys.map((key, i) => ({ key, x: x + i, y }));
const R1 = 1 + GAP, R2 = R1 + 1, R3 = R2 + 1, R4 = R3 + 1, R5 = R4 + 1;

export const KEYBOARD_LAYOUT: LayoutKey[] = [
    // Function row: F12 ends over Backspace, the groups of four a quarter key apart
    { key: K.KEY_ESC, x: 0, y: 0, legend: "Esc" },
    ...row(range(K.KEY_F1, K.KEY_F4), 15 - 12 - 2 * GAP, 0),
    ...row(range(K.KEY_F5, K.KEY_F8), 15 - 8 - GAP, 0),
    ...row(range(K.KEY_F9, K.KEY_F12), 11, 0),
    { key: K.KEY_PRINT, x: NAV, y: 0, legend: "PrtSc" },
    { key: K.KEY_SCROLL_LOCK, x: NAV + 1, y: 0, legend: "ScrLk" },
    { key: K.KEY_PAUSE, x: NAV + 2, y: 0, legend: "Pause" },

    // Main block
    { key: K.KEY_TILDE, x: 0, y: R1, legend: "`" },
    ...row([...range(K.KEY_1, K.KEY_9), K.KEY_0, K.KEY_MINUS, K.KEY_EQUAL], 1, R1),
    { key: K.KEY_BACKSPACE, x: 13, y: R1, w: 2, legend: "Backspace" },
    { key: K.KEY_TAB, x: 0, y: R2, w: 1.5, legend: "Tab" },
    ...row([K.KEY_Q, K.KEY_W, K.KEY_E, K.KEY_R, K.KEY_T, K.KEY_Y, K.KEY_U, K.KEY_I, K.KEY_O, K.KEY_P, K.KEY_LEFT_BRACE, K.KEY_RIGHT_BRACE], 1.5, R2),
    { key: K.KEY_BACKSLASH, x: 13.5, y: R2, w: 1.5 },
    { key: K.KEY_CAPS_LOCK, x: 0, y: R3, w: 1.75, legend: "Caps" },
    ...row([K.KEY_A, K.KEY_S, K.KEY_D, K.KEY_F, K.KEY_G, K.KEY_H, K.KEY_J, K.KEY_K, K.KEY_L, K.KEY_SEMICOLON], 1.75, R3),
    { key: K.KEY_QUOTE, x: 11.75, y: R3, legend: "'" },
    { key: K.KEY_ENTER, x: 12.75, y: R3, w: 2.25, legend: "Enter" },
    { key: K.KEY_LEFT_SHIFT, x: 0, y: R4, w: 2.25, legend: "Shift" },
    ...row([K.KEY_Z, K.KEY_X, K.KEY_C, K.KEY_V, K.KEY_B, K.KEY_N, K.KEY_M, K.KEY_COMMA, K.KEY_PERIOD, K.KEY_SLASH], 2.25, R4),
    { key: K.KEY_RIGHT_SHIFT, x: 12.25, y: R4, w: 2.75, legend: "Shift" },
    { key: K.KEY_LEFT_CTRL, x: 0, y: R5, w: 1.25, legend: "Ctrl" },
    { key: K.KEY_LEFT_GUI, x: 1.25, y: R5, w: 1.25, legend: "Win" },
    { key: K.KEY_LEFT_ALT, x: 2.5, y: R5, w: 1.25, legend: "Alt" },
    { key: K.KEY_SPACE, x: 3.75, y: R5, w: 6.25, legend: "Space" },
    { key: K.KEY_RIGHT_ALT, x: 10, y: R5, w: 1.25, legend: "Alt" },
    { key: K.KEY_RIGHT_GUI, x: 11.25, y: R5, w: 1.25, legend: "Win" },
    { key: K.KEY_APPLICATION, x: 12.5, y: R5, w: 1.25, legend: "Menu" },
    { key: K.KEY_RIGHT_CTRL, x: 13.75, y: R5, w: 1.25, legend: "Ctrl" },

    // Navigation and arrows
    { key: K.KEY_INSERT, x: NAV, y: R1, legend: "Ins" },
    { key: K.KEY_HOME, x: NAV + 1, y: R1, legend: "Home" },
    { key: K.KEY_PAGE_UP, x: NAV + 2, y: R1, legend: "PgUp" },
    { key: K.KEY_DELETE, x: NAV, y: R2, legend: "Del" },
    { key: K.KEY_END, x: NAV + 1, y: R2, legend: "End" },
    { key: K.KEY_PAGE_DOWN, x: NAV + 2, y: R2, legend: "PgDn" },
    { key: K.KEY_UP_ARROW, x: NAV + 1, y: R4, legend: "↑" },
    { key: K.KEY_LEFT_ARROW, x: NAV, y: R5, legend: "←" },
    { key: K.KEY_DOWN_ARROW, x: NAV + 1, y: R5, legend: "↓" },
    { key: K.KEY_RIGHT_ARROW, x: NAV + 2, y: R5, legend: "→" },

    // Numpad
    { key: K.KEY_NUM_LOCK, x: PAD, y: R1, legend: "Num" },
    { key: K.KEYPAD_DIVIDE, x: PAD + 1, y: R1, legend: "/" },
    { key: K.KEYPAD_MULTIPLY, x: PAD + 2, y: R1, legend: "*" },
    { key: K.KEYPAD_SUBTRACT, x: PAD + 3, y: R1, legend: "−" },
    { key: K.KEYPAD_7, x: PAD, y: R2, legend: "7" },
    { key: K.KEYPAD_8, x: PAD + 1, y: R2, legend: "8" },
    { key: K.KEYPAD_9, x: PAD + 2, y: R2, legend: "9" },
    { key: K.KEYPAD_ADD, x: PAD + 3, y: R2, h: 2, legend: "+" },
    { key: K.KEYPAD_4, x: PAD, y: R3, legend: "4" },
    { key: K.KEYPAD_5, x: PAD + 1, y: R3, legend: "5" },
    { key: K.KEYPAD_6, x: PAD + 2, y: R3, legend: "6" },
    { key: K.KEYPAD_1, x: PAD, y: R4, legend: "1" },
    { key: K.KEYPAD_2, x: PAD + 1, y: R4, legend: "2" },
    { key: K.KEYPAD_3, x: PAD + 2, y: R4, legend: "3" },
    { key: K.KEYPAD_ENTER, x: PAD + 3, y: R4, h: 2, legend: "Enter" },
    { key: K.KEYPAD_0, x: PAD, y: R5, w: 2, legend: "0" },
    { key: K.KEYPAD_DOT, x: PAD + 2, y: R5, legend: "." },
];

// Keys a keyboard sends that are not on the picture. Most are sent as a custom key code (`code`), the
// way a key the browser sees is recorded; the two ISO keys have their own key. `label` is what the
// key cap shows, `name` an i18n key for the full name (the label when left out).
export type SpecialKey = { key?: number, code?: number, label: string, name?: string };

export const SPECIAL_GROUPS: { title: string, keys: SpecialKey[] }[] = [
    { title: "keyboard.special.function", keys: range(13, 24).map((n) => ({ code: 0x68 + n - 13, label: `F${n}` })) },
    { title: "keyboard.special.media", keys: [
        { code: 0x7F, label: "Mute", name: "keyboard.special.mute" },
        { code: 0x81, label: "Vol −", name: "keyboard.special.volume_down" },
        { code: 0x80, label: "Vol +", name: "keyboard.special.volume_up" },
        { code: 0x66, label: "Power", name: "keyboard.special.power" },
    ] },
    { title: "keyboard.special.edit", keys: [
        { code: 0x7A, label: "Undo", name: "keyboard.special.undo" },
        { code: 0x79, label: "Again", name: "keyboard.special.again" },
        { code: 0x7B, label: "Cut", name: "keyboard.special.cut" },
        { code: 0x7C, label: "Copy", name: "keyboard.special.copy" },
        { code: 0x7D, label: "Paste", name: "keyboard.special.paste" },
        { code: 0x7E, label: "Find", name: "keyboard.special.find" },
        { code: 0x75, label: "Help", name: "keyboard.special.help" },
        { code: 0x78, label: "Stop", name: "keyboard.special.stop" },
        { code: 0x74, label: "Exec", name: "keyboard.special.execute" },
        { code: 0x77, label: "Select", name: "keyboard.special.select" },
        { code: 0x76, label: "Menu", name: "keyboard.special.menu" },
    ] },
    { title: "keyboard.special.intl", keys: [
        { key: K.KEY_NON_US_NUM, label: "ISO #", name: "keyboard.special.iso_hash" },
        { key: K.KEY_NON_US, label: "ISO \\", name: "keyboard.special.iso_backslash" },
        { code: 0x87, label: "Ro", name: "keyboard.special.ro" },
        { code: 0x88, label: "Kana", name: "keyboard.special.kana" },
        { code: 0x89, label: "¥", name: "keyboard.special.yen" },
        { code: 0x8A, label: "Henkan", name: "keyboard.special.convert" },
        { code: 0x8B, label: "Muhenkan", name: "keyboard.special.nonconvert" },
        { code: 0x90, label: "Lang1", name: "keyboard.special.lang1" },
        { code: 0x91, label: "Lang2", name: "keyboard.special.lang2" },
        { code: 0x67, label: "Num =", name: "keyboard.special.keypad_equal" },
        { code: 0x85, label: "Num ,", name: "keyboard.special.keypad_comma" },
    ] },
];

export const SPECIAL_BY_CODE: { [code: number]: SpecialKey } = {};
export const SPECIAL_BY_KEY: { [key: number]: SpecialKey } = {};
for (const group of SPECIAL_GROUPS) {
    for (const special of group.keys) {
        if (special.code !== undefined) SPECIAL_BY_CODE[special.code] = special;
        if (special.key !== undefined) SPECIAL_BY_KEY[special.key] = special;
    }
}

export const LEGEND_BY_KEY: { [key: number]: string } = {};
for (const layoutKey of KEYBOARD_LAYOUT) {
    if (layoutKey.legend && !(layoutKey.key in LEGEND_BY_KEY)) LEGEND_BY_KEY[layoutKey.key] = layoutKey.legend;
}
