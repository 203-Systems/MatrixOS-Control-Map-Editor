// A number for an object, the same for as long as the object lives.
//
// Svelte treats every object as changed whenever it is invalidated, so `{#key object}` would remount
// its content on each edit, and a body bound to the object's data invalidates it as soon as it
// mounts: that loops forever. `{#key identity(object)}` remounts only for another object.
const ids = new WeakMap<object, number>();
let next = 1;

export function identity(object: object | null | undefined): number {
    if (!object) return 0;
    let id = ids.get(object);
    if (id === undefined) {
        id = next++;
        ids.set(object, id);
    }
    return id;
}
