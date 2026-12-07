import { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    // The latest signature check of each image (signatures.ts)
    return knex.schema.createTable("image_signature", (table) => {
        table.string("image_id", 128).primary();
        table.string("image_ref", 512).notNullable().defaultTo("");
        // repo@sha256:... the check was made for, "" for local images
        table.string("digest", 600).notNullable().defaultTo("");
        // verified, signed, invalid, unsigned, local, error
        table.string("status", 16).notNullable();
        // Certificate identity of a keyless signature, or "key" for a key
        table.string("signer", 512).notNullable().defaultTo("");
        table.string("issuer", 512).notNullable().defaultTo("");
        // Pattern of the trust rule that applied, "" when none did
        table.string("rule", 256).notNullable().defaultTo("");
        // sig (a cosign .sig tag) or bundle (an OCI referrer)
        table.string("format", 16).notNullable().defaultTo("");
        table.string("message", 1024).notNullable().defaultTo("");
        table.string("checked_at", 32).notNullable();
    });
}

export async function down(knex: Knex): Promise<void> {
    return knex.schema.dropTable("image_signature");
}
