/**
 * Command registry for the command palette.
 *
 * Pages contribute commands for what is on screen, e.g. the stack page adds
 * "Restart stack". They register a provider when mounted and remove it when
 * unmounted:
 *
 *     const unregister = registerCommands(() => [
 *         { id: "stack:restart", section: "actions", label: "Restart stack", run: () => restart() },
 *     ]);
 *
 * Providers are called each time the palette opens or the query changes, so
 * they can return different commands for the current state.
 */
import { shallowReactive } from "vue";

export type CommandSection = "actions" | "stacks" | "goto";

export interface PaletteCommand {
    /** Unique id, also used as the DOM id of the option */
    id: string;
    section: CommandSection;
    label: string;
    /** Secondary text, e.g. the stack name or the agent */
    hint?: string;
    /** Font Awesome icon name */
    icon?: string;
    /** Extra words to match, not shown */
    keywords?: string;
    /** Shown as a badge (stacks only): the stack object for <Uptime> */
    stack?: object;
    run(): void;
}

export type CommandProvider = () => PaletteCommand[];

const OPEN_EVENT = "dk:open-palette";

/**
 * Open the palette from anywhere, e.g. a search button
 * @returns {void}
 */
export function openPalette() {
    window.dispatchEvent(new Event(OPEN_EVENT));
}

/**
 * Listen for openPalette() calls; used by CommandPalette
 * @param handler Called on each request
 * @returns Function that removes the listener
 */
export function onOpenPalette(handler: () => void) {
    window.addEventListener(OPEN_EVENT, handler);
    return () => window.removeEventListener(OPEN_EVENT, handler);
}

const providers = shallowReactive(new Map<symbol, CommandProvider>());

/**
 * Add commands to the palette
 * @param provider Returns the commands for the current state
 * @returns A function that removes them again
 */
export function registerCommands(provider: CommandProvider): () => void {
    const key = Symbol("commands");
    providers.set(key, provider);
    return () => {
        providers.delete(key);
    };
}

/**
 * Commands contributed by pages
 * @returns All registered commands
 */
export function contributedCommands(): PaletteCommand[] {
    return [ ...providers.values() ].flatMap(provider => provider());
}

/**
 * How well a query matches a text. Every word of the query has to occur,
 * either as a substring (best, earlier is better) or as a subsequence of
 * letters ("rst" matches "restart").
 * @param query What the user typed
 * @param text Text to match against
 * @returns A score, higher is better, or null if it doesn't match
 */
export function matchScore(query: string, text: string): number | null {
    const haystack = text.toLowerCase();
    let total = 0;

    for (const word of query.toLowerCase().split(/\s+/).filter(Boolean)) {
        const index = haystack.indexOf(word);
        if (index !== -1) {
            // Prefer matches at the start of the text or of a word
            const atWordStart = index === 0 || /[\s\-_/.›]/.test(haystack[index - 1]);
            total += 100 - Math.min(index, 50) + (atWordStart ? 20 : 0);
            continue;
        }

        // Subsequence: letters in order, with gaps
        let position = -1;
        let gaps = 0;
        for (const char of word) {
            const next = haystack.indexOf(char, position + 1);
            if (next === -1) {
                return null;
            }
            if (position !== -1) {
                gaps += next - position - 1;
            }
            position = next;
        }
        total += Math.max(1, 40 - gaps);
    }

    return total;
}
