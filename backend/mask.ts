/**
 * Secrets inside text, for the audit log and the server log: passwords in
 * URLs, bearer tokens, key=value pairs, GitHub tokens and JWTs
 * @param text Text
 * @returns Text with them replaced by ***
 */
export function maskSecrets(text: string): string {
    return text
        .replace(/(\/\/[^/\s:@]+:)[^@\s/]+@/g, "$1***@")
        .replace(/(bearer\s+)[\w.\-~+/]+=*/gi, "$1***")
        .replace(/((?:password|passwd|pwd|token|secret|api[_-]?key)["']?\s*[:=]\s*["']?)[^\s"',;&]+/gi, "$1***")
        .replace(/\b(gh[pousr]_|github_pat_)[A-Za-z0-9_]{10,}/g, "$1***")
        .replace(/\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/g, "***");
}
