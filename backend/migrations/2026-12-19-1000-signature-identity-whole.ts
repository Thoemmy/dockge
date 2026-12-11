import { Knex } from "knex";

// Signature identity patterns now have to match the whole certificate
// identity (signatures.ts wholeIdentity). A pattern that was anchored only
// at the start (^https://github.com/myorg/) meant "starts with": keep that
// meaning by adding ".*". Patterns without ^ matched anywhere in the
// identity, which let other signers through; they now match exactly.
const widen = (identity: unknown) =>
    typeof identity === "string" && identity.startsWith("^") && !identity.endsWith("$") && !identity.endsWith(".*") ? identity + ".*" : identity;

export async function up(knex: Knex): Promise<void> {
    const row = await knex("setting").where({ key: "sigRules" }).first();
    if (!row || typeof row.value !== "string") {
        return;
    }
    try {
        const outer = JSON.parse(row.value);
        const rules = typeof outer === "string" ? JSON.parse(outer) : outer;
        if (!Array.isArray(rules)) {
            return;
        }
        for (const rule of rules) {
            if (rule && typeof rule === "object") {
                rule.identity = widen(rule.identity);
                rule.provIdentity = widen(rule.provIdentity);
            }
        }
        const value = typeof outer === "string" ? JSON.stringify(JSON.stringify(rules)) : JSON.stringify(rules);
        await knex("setting").where({ key: "sigRules" }).update({ value });
    } catch (e) {
        // Rules that can't be read are left as they are
    }
}

export async function down(): Promise<void> {
    // Nothing to undo: ".*" at the end means the same as before
}
