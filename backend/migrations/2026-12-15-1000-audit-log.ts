import { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    // Who changed what in Kontama itself: sign-ins, settings, hosts, trust
    // rules, jobs, data removed (backend/audit.ts)
    return knex.schema.createTable("audit", (table) => {
        table.increments("id");
        table.datetime("created_date").notNullable().defaultTo(knex.fn.now());
        table.string("action", 64).notNullable();
        // ok, failed; null when there was no answer to wait for
        table.string("result", 16);
        table.string("username", 255);
        table.string("ip", 64);
        table.string("user_agent", 255);
        // The host it was done on, "" for this one
        table.string("endpoint", 255).notNullable().defaultTo("");
        // What it was done to: a setting, a host, a registry, a volume, ...
        table.string("target", 255);
        // The values sent (secrets masked), or before → after for a setting
        table.text("detail");
        table.index("created_date");
        table.index("action");
    });
}

export async function down(knex: Knex): Promise<void> {
    return knex.schema.dropTable("audit");
}
