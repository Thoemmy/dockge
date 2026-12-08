import { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    await knex.schema.alterTable("git_repo", (table) => {
        // How often Kontama checks the repository for new commits, in minutes
        table.integer("fetch_minutes").notNullable().defaultTo(5);
    });
}

export async function down(knex: Knex): Promise<void> {
    await knex.schema.alterTable("git_repo", (table) => {
        table.dropColumn("fetch_minutes");
    });
}
