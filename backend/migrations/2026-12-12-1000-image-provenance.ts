import { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    // Build provenance (SLSA) next to the signature check (signatures.ts)
    return knex.schema.alterTable("image_signature", (table) => {
        // "" none found, verified, present (no rule applies), invalid, error
        table.string("provenance_status", 16).notNullable().defaultTo("");
        // JSON: repository, workflow, ref, commit, runUrl, builder
        table.text("provenance").notNullable().defaultTo("");
        table.string("provenance_message", 1024).notNullable().defaultTo("");
    });
}

export async function down(knex: Knex): Promise<void> {
    return knex.schema.alterTable("image_signature", (table) => {
        table.dropColumn("provenance_status");
        table.dropColumn("provenance");
        table.dropColumn("provenance_message");
    });
}
