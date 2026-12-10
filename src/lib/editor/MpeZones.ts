import { writable } from "svelte/store";

// The map's MPE zones, the root "mpe" of a UAD 1 map: every MPE note of the map, a note pad's or a MIDI
// note's, plays in one of them, and the device hands out the member channels. Only a touch model
// (Mystrix 2) writes them.
//   lower zone: master channel 1, members up from channel 2
//   upper zone: master channel 16, members down from channel 15
export const MPE_LOWER_ZONE = 1;
export const MPE_UPPER_ZONE = 16;
export type MpeZone = typeof MPE_LOWER_ZONE | typeof MPE_UPPER_ZONE;

// Both zones on share this many member channels.
export const MPE_SHARED_MEMBERS = 14;
export const MPE_MAX_MEMBERS = 15;
export const MPE_DEFAULT_ZONE_BEND = 48;

export type MpeZones = {
    lowerMembers: number, // 0 turns the zone off
    lowerBend: number,    // Semitones, 1–96: the zone's pitch bend range on every member
    upperMembers: number,
    upperBend: number,
    announce: boolean,    // Loading the map tells the synth (the MPE configuration message, the bend ranges)
};

// [lower members, lower bend range, upper members, upper bend range, announce]
export const MPE_ZONES_DEFAULT = [15, 48, 0, 48, 1];

const whole = (value: any, fallback: number) => {
    const n = Math.round(Number(value ?? fallback));
    return Number.isFinite(n) ? n : fallback;
};
const members = (value: any, fallback: number) => Math.max(0, Math.min(MPE_MAX_MEMBERS, whole(value, fallback)));
const bend = (value: any) => {
    const n = whole(value, MPE_DEFAULT_ZONE_BEND);
    return n >= 1 && n <= 96 ? n : MPE_DEFAULT_ZONE_BEND;
};

// As the device reads them: each field optional, and with both zones on the upper one gives way to
// keep within 14 member channels.
export function zonesFromArray(value: any): MpeZones {
    const field = (index: number) => Array.isArray(value) && value[index] !== undefined && value[index] !== null ? value[index] : MPE_ZONES_DEFAULT[index];
    const lower = members(field(0), MPE_ZONES_DEFAULT[0]);
    let upper = members(field(2), MPE_ZONES_DEFAULT[2]);
    if (lower > 0 && upper > 0 && lower + upper > MPE_SHARED_MEMBERS) upper = Math.max(0, MPE_SHARED_MEMBERS - lower);
    return {
        lowerMembers: lower,
        lowerBend: bend(field(1)),
        upperMembers: upper,
        upperBend: bend(field(3)),
        announce: Number(field(4)) !== 0,
    };
}

export function zonesToArray(zones: MpeZones): number[] {
    const normal = zonesFromArray([zones.lowerMembers, zones.lowerBend, zones.upperMembers, zones.upperBend, zones.announce ? 1 : 0]);
    return [normal.lowerMembers, normal.lowerBend, normal.upperMembers, normal.upperBend, normal.announce ? 1 : 0];
}

export const mpeZones = writable<MpeZones>(zonesFromArray(undefined));

// The zones some control of the map plays in, as the device resolves them: only these are announced,
// so only their channels are taken. Kept up to date by the page as the map changes.
export const mpeZonesInUse = writable<MpeZone[]>([]);

export function asZone(value: any): MpeZone {
    return Number(value) === MPE_UPPER_ZONE ? MPE_UPPER_ZONE : MPE_LOWER_ZONE;
}

export function zoneMembers(zones: MpeZones, zone: MpeZone): number {
    return zone === MPE_UPPER_ZONE ? zones.upperMembers : zones.lowerMembers;
}

export function zoneBend(zones: MpeZones, zone: MpeZone): number {
    return zone === MPE_UPPER_ZONE ? zones.upperBend : zones.lowerBend;
}

export function bothZonesOn(zones: MpeZones): boolean {
    return zones.lowerMembers > 0 && zones.upperMembers > 0;
}

// Where a note asking for `zone` plays: there if it is on, else in the other zone, else nowhere (0).
export function playingZone(zones: MpeZones, zone: any): MpeZone | 0 {
    const wanted = asZone(zone);
    if (zoneMembers(zones, wanted) > 0) return wanted;
    const other = wanted === MPE_UPPER_ZONE ? MPE_LOWER_ZONE : MPE_UPPER_ZONE;
    return zoneMembers(zones, other) > 0 ? other : 0;
}

// The zone a control writes into the map: the one it plays in, or its own choice with both off.
export function exportedZone(zones: MpeZones | undefined, zone: any): MpeZone {
    if (zones === undefined) return asZone(zone);
    return playingZone(zones, zone) || asZone(zone);
}

// The zone a channel role belongs to; 0 for plain MIDI.
export function roleZone(role: ChannelRole): MpeZone | 0 {
    if (role === "lowerMaster" || role === "lowerMember") return MPE_LOWER_ZONE;
    if (role === "upperMaster" || role === "upperMember") return MPE_UPPER_ZONE;
    return 0;
}

// The member channels of a zone, lowest first: [2, 16] for a lower zone of 15, [9, 15] for an upper of 7.
export function memberSpan(zones: MpeZones, zone: MpeZone): [number, number] | undefined {
    const count = zoneMembers(zones, zone);
    if (count === 0) return undefined;
    return zone === MPE_UPPER_ZONE ? [MPE_UPPER_ZONE - count, MPE_UPPER_ZONE - 1] : [MPE_LOWER_ZONE + 1, MPE_LOWER_ZONE + count];
}

export function spanText(span: [number, number]): string {
    return span[0] === span[1] ? `${span[0]}` : `${span[0]}–${span[1]}`;
}

export type ChannelRole = "lowerMaster" | "lowerMember" | "upperMember" | "upperMaster" | "normal";

// What a channel (1–16) is for with these zones.
export function channelRole(zones: MpeZones, channel: number): ChannelRole {
    for (const zone of [MPE_LOWER_ZONE, MPE_UPPER_ZONE] as MpeZone[]) {
        const span = memberSpan(zones, zone);
        if (span === undefined) continue;
        const lower = zone === MPE_LOWER_ZONE;
        if (channel === zone) return lower ? "lowerMaster" : "upperMaster";
        if (channel >= span[0] && channel <= span[1]) return lower ? "lowerMember" : "upperMember";
    }
    return "normal";
}
