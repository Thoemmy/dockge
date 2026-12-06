import { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    await knex.schema.alterTable("stack_git", (table) => {
        // Deploy new commits without a click; off unless the user turns it on
        table.boolean("auto_deploy").notNullable().defaultTo(false);
        // Back up the stack's volumes before an auto-deploy
        table.boolean("backup_first").notNullable().defaultTo(false);
        // The last auto-deploy, or why it waits: JSON { at, commit, result, detail }
        table.text("last_auto");
    });
}

export async function down(knex: Knex): Promise<void> {
    await knex.schema.alterTable("stack_git", (table) => {
        table.dropColumn("auto_deploy");
        table.dropColumn("backup_first");
        table.dropColumn("last_auto");
    });
}
