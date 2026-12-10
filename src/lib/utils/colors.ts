export function hsl_to_rgb(hue: number, saturation: number, lightness: number): [number, number, number] {
    saturation /= 100;
    lightness /= 100;

    let chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
    let hue_prime = hue / 60;
    let x = chroma * (1 - Math.abs(hue_prime % 2 - 1));
    let r, g, b;

    if (hue_prime >= 0 && hue_prime <= 1) {
        r = chroma;
        g = x;
        b = 0;
    } else if (hue_prime > 1 && hue_prime <= 2) {
        r = x;
        g = chroma;
        b = 0;
    } else if (hue_prime > 2 && hue_prime <= 3) {
        r = 0;
        g = chroma;
        b = x;
    } else if (hue_prime > 3 && hue_prime <= 4) {
        r = 0;
        g = x;
        b = chroma;
    } else if (hue_prime > 4 && hue_prime <= 5) {
        r = x;
        g = 0;
        b = chroma;
    } else if (hue_prime > 5 && hue_prime <= 6) {
        r = chroma;
        g = 0;
        b = x;
    } else {
        r = 0;
        g = 0;
        b = 0;
    }

    let m = lightness - chroma / 2;

    return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

export function rgb_to_hsl(red: number, green: number, blue: number): [number, number, number] {
    const r = red / 255;
    const g = green / 255;
    const b = blue / 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);

    const lightness = (max + min) / 2;

    if (max === min) {
        return [0, 0, lightness * 100];
    }

    let saturation;
    if (lightness < 0.5) {
        saturation = (max - min) / (max + min);
    } else {
        saturation = (max - min) / (2 - max - min);
    }
    saturation *= 100;

    let hue;
    if (max === r) {
        hue = (g - b) / (max - min);
    } else if (max === g) {
        hue = 2 + (b - r) / (max - min);
    } else {
        hue = 4 + (r - g) / (max - min);
    }
    hue *= 60;
    if (hue < 0) {
        hue += 360;
    }

    return [hue, saturation, lightness * 100];
}

// "#rrggbb" from what someone typed or pasted: "f80", "#FF8800", "ff8800". Undefined if it is not a color.
export function normalizeHex(text: string): string | undefined {
    let hex = text.trim().replace(/^#/, "").toLowerCase();
    if (/^[0-9a-f]{3}$/.test(hex)) hex = hex.split("").map((c) => c + c).join("");
    return /^[0-9a-f]{6}$/.test(hex) ? `#${hex}` : undefined;
}

// Hue in degrees (0-360), saturation and value 0-1.
export function hexToHsv(hex: string): [number, number, number] {
    const value = parseInt((normalizeHex(hex) ?? "#000000").slice(1), 16);
    const r = ((value >> 16) & 0xff) / 255;
    const g = ((value >> 8) & 0xff) / 255;
    const b = (value & 0xff) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    let hue = 0;
    if (delta > 0) {
        if (max === r) hue = 60 * (((g - b) / delta) % 6);
        else if (max === g) hue = 60 * ((b - r) / delta + 2);
        else hue = 60 * ((r - g) / delta + 4);
    }
    if (hue < 0) hue += 360;
    return [hue, max === 0 ? 0 : delta / max, max];
}

export function hsvToHex(hue: number, saturation: number, value: number): string {
    const h = ((hue % 360) + 360) % 360;
    const c = value * saturation;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = value - c;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    const byte = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, "0");
    return `#${byte(r)}${byte(g)}${byte(b)}`;
}
