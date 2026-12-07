import { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    // The packages Trivy found in each image at its latest scan (sbom.ts),
    // to search across images; replaced with every scan
    return knex.schema.createTable("image_package", (table) => {
        table.increments("id");
        table.string("image_id", 128).notNullable().index();
        table.string("name", 512).notNullable().index();
        table.string("version", 256).notNullable().defaultTo("");
        // OS (alpine, debian, ...) or language ecosystem (npm, gobinary, ...)
        table.string("type", 64).notNullable().defaultTo("");
        table.string("purl", 1024).notNullable().defaultTo("");
        // Comma separated
        table.string("licenses", 512).notNullable().defaultTo("");
        // Where Trivy found it: the OS, or a file in the image
        table.string("target", 512).notNullable().defaultTo("");
    });
}

export async function down(knex: Knex): Promise<void> {
    return knex.schema.dropTable("image_package");
}
