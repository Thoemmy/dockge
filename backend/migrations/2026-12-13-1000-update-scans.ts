import { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    // Scans of newer images straight from the registry, to tell what an
    // update fixes (update-compare.ts): the latest one per image reference
    return knex.schema.createTable("update_scan", (table) => {
        table.string("ref", 512).primary();
        table.string("digest", 128).notNullable();
        table.string("platform", 64).notNullable().defaultTo("");
        table.string("scanned_at", 32).notNullable();
        table.string("trivy_version", 32).notNullable().defaultTo("");
        // JSON: the findings, as in image_scan
        table.text("findings").notNullable();
        // Compressed bytes to download for the update, null when unknown
        table.bigInteger("download_bytes").nullable();
        table.bigInteger("total_bytes").nullable();
    });
}

export async function down(knex: Knex): Promise<void> {
    return knex.schema.dropTable("update_scan");
}
