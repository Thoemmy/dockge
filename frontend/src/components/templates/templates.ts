/** App templates as the server gives them (backend/templates.ts) */
export type TemplateGroup = "media" | "home" | "network" | "dev" | "other";

export interface TemplateSummary {
    id: number;
    title: string;
    name: string;
    description: string;
    categories: string[];
    groups: TemplateGroup[];
    logo: string;
    kind: "compose" | "container";
}

export interface TemplateField {
    name: string;
    label: string;
    description: string;
    default: string;
    select?: { text: string; value: string }[];
    preset: boolean;
}

export interface TemplateDetail extends TemplateSummary {
    note: string;
    fields: TemplateField[];
    ports: string[];
    image: string;
    source: string;
    warnings: ("build" | "repoFiles")[];
}

export const GROUPS: TemplateGroup[] = [ "media", "home", "network", "dev", "other" ];

/**
 * Whether a variable holds a secret: it gets a generated value when the template leaves it empty
 * @param name Variable
 * @returns Secret
 */
export function isSecret(name: string): boolean {
    return /pass(word)?|secret|token|salt|(^|_)key$|app_key|api_key|private/i.test(name) && !/^(PUID|PGID)$/.test(name);
}

/**
 * A random secret: 32 hex characters (fits "exactly 32 characters" keys too)
 * @returns Secret
 */
export function randomSecret(): string {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return [ ...bytes ].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * A stack name from a template's name
 * @param value Name or title
 * @returns Lowercase letters, digits, - and _
 */
export function slug(value: string): string {
    return value.toLowerCase().replace(/\(.*?\)|\{.*?\}/g, "").trim()
        .replace(/[^a-z0-9_-]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 50) || "app";
}
