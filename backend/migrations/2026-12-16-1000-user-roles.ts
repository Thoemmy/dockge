import { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    // Several users with a role each (backend/permissions.ts). Accounts that
    // exist already keep full access.
    await knex.schema.alterTable("user", (table) => {
        table.string("role", 16).notNullable().defaultTo("admin");
        table.datetime("created_date");
        table.datetime("last_login");
    });
    await knex("user").update({ role: "admin" });
}

export async function down(knex: Knex): Promise<void> {
    return knex.schema.alterTable("user", (table) => {
        table.dropColumn("role");
        table.dropColumn("created_date");
        table.dropColumn("last_login");
    });
}
