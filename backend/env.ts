/**
 * A setting from the environment: KONTAMA_<name>
 * @param name The setting without its prefix, e.g. "PORT"
 * @returns The value, or undefined when not set
 */
export function envSetting(name: string): string | undefined {
    return process.env["KONTAMA_" + name];
}
