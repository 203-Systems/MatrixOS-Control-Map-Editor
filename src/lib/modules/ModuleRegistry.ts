import type { ControlModuleClass } from "./Module";
import { ButtonModule } from "./ButtonModule";
import { FiveDModule } from "./FiveDModule";
import { NoteModule } from "./NoteModule";
import { FaderModule } from "./FaderModule";
import { KnobModule } from "./KnobModule";
import { XYPadModule } from "./XYPadModule";

// In the order the editor offers them: on a key Button, 5D key, Fader, Knob, XY pad; on a region
// Note pad, Fader, XY pad.
export const modules: { [identifier: string]: ControlModuleClass } = {
    [ButtonModule.identifier]: ButtonModule,
    [FiveDModule.identifier]: FiveDModule,
    [NoteModule.identifier]: NoteModule,
    [FaderModule.identifier]: FaderModule,
    [KnobModule.identifier]: KnobModule,
    [XYPadModule.identifier]: XYPadModule,
};
