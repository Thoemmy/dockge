import { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    // The latest vulnerability scan (Trivy) of each image, by image ID;
    // a new scan replaces the row, rows of removed images are dropped (scans.ts)
    return knex.schema.createTable("image_scan", (table) => {
        table.string("image_id", 128).primary();
        table.string("image_ref", 512).notNullable();
        table.string("scanned_at", 32).notNullable();
        table.string("trivy_version", 64);
        table.integer("critical").notNullable().defaultTo(0);
        table.integer("high").notNullable().defaultTo(0);
        table.integer("medium").notNullable().defaultTo(0);
        table.integer("low").notNullable().defaultTo(0);
        table.integer("unknown").notNullable().defaultTo(0);
        table.integer("fixable").notNullable().defaultTo(0);
        // JSON list of findings
        table.text("findings").notNullable();
    });
}

export async function down(knex: Knex): Promise<void> {
    return knex.schema.dropTable("image_scan");
}
