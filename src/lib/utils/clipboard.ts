// Copy and paste of one control between keys, kept in localStorage so it works across tabs.
// Anything written by an older editor (key actions and effects) is not a control and is dropped.

const STORAGE_KEY = "matrixCMEclipboard";
const CLIPBOARD_ID = "matrix-control-map-editor";
const CLIPBOARD_VERSION = 2; // 2: buttons hold one action list (no modes)

export const copyControlToClipboard = (data: any) => {
    if (data === undefined) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ id: CLIPBOARD_ID, version: CLIPBOARD_VERSION, data }));
};

export const pasteControlFromClipboard = (): any | undefined => {
    try {
        const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
        if (parsed?.id === CLIPBOARD_ID && parsed?.version === CLIPBOARD_VERSION) return parsed.data;
    } catch {
        // Not ours, or not JSON
    }
    localStorage.removeItem(STORAGE_KEY);
    return undefined;
};
