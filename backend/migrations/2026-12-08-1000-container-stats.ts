import { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    // CPU and memory per container in 5-minute blocks, kept 7 days, for the
    // stack page's 24 h and 7 d charts (stack-details.ts)
    return knex.schema.createTable("container_stats", (table) => {
        table.string("container", 255).notNullable();
        // Start of the block, ms since 1970
        table.bigInteger("bucket").notNullable();
        table.float("cpu").notNullable();
        table.float("cpu_max").notNullable();
        table.bigInteger("memory").notNullable();
        table.bigInteger("memory_max").notNullable();
        table.integer("samples").notNullable();
        table.primary([ "container", "bucket" ]);
        table.index("bucket");
    });
}

export async function down(knex: Knex): Promise<void> {
    return knex.schema.dropTable("container_stats");
}
