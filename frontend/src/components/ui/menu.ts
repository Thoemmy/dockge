import type { InjectionKey } from "vue";

export interface DkMenuContext {
    close: (returnFocus?: boolean) => void;
}

/** Provided by DkMenu so that DkMenuItem can close it after a selection */
export const DK_MENU_KEY: InjectionKey<DkMenuContext> = Symbol("dk-menu");
