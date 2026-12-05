import { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    // What happened to the stacks of this host, for the dashboard
    return knex.schema.createTable("activity", (table) => {
        table.increments("id");
        table.datetime("created_date").notNullable().defaultTo(knex.fn.now());
        table.string("stack_name", 255).notNullable();
        // deploy, save, start, stop, restart, update, down, delete, exited, start_service, ...
        table.string("action", 64).notNullable();
        table.string("service", 255);
        table.string("username", 255);
        table.string("detail", 255);
        table.index("created_date");
    });
}

export async function down(knex: Knex): Promise<void> {
    return knex.schema.dropTable("activity");
}
