/**
 * A setting from the environment: HOUTAMA_<name>, or DOCKGE_<name>, the
 * name it had before the rename, so existing compose files keep working.
 * @param name The setting without its prefix, e.g. "PORT"
 * @returns The value, or undefined when neither is set
 */
export function envSetting(name: string): string | undefined {
    return process.env["HOUTAMA_" + name] ?? process.env["DOCKGE_" + name];
}
