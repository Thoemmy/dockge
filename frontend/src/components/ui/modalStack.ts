/**
 * Keeps track of open DkModal instances so that nested dialogs stack
 * correctly: each new modal sits above the previous one, only the top-most
 * reacts to Escape, and page scrolling is locked while any modal is open.
 */

const BASE_Z_INDEX = 1050;
const Z_STEP = 20;

const stack: symbol[] = [];
let savedOverflow = "";

/**
 * Register a modal as open
 * @param id Unique id of the modal instance
 * @returns The z-index the modal should use
 */
export function pushModal(id: symbol): number {
    if (stack.length === 0) {
        savedOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
    }
    stack.push(id);
    return BASE_Z_INDEX + (stack.length - 1) * Z_STEP;
}

/**
 * Unregister a modal
 * @param id Unique id of the modal instance
 * @returns {void}
 */
export function removeModal(id: symbol): void {
    const index = stack.indexOf(id);
    if (index !== -1) {
        stack.splice(index, 1);
    }
    if (stack.length === 0) {
        document.body.style.overflow = savedOverflow;
    }
}

/**
 * Whether the given modal is the top-most open modal
 * @param id Unique id of the modal instance
 * @returns True if top-most
 */
export function isTopModal(id: symbol): boolean {
    return stack[stack.length - 1] === id;
}
