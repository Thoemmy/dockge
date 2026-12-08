import { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    // Scheduled jobs of this host (jobs.ts): volume backups, cleaning up
    // unused images, and stack updates
    await knex.schema.createTable("scheduled_job", (table) => {
        table.increments("id");
        // backup, image_cleanup or stack_update
        table.string("kind", 32).notNullable();
        // backup: stack or volume; stack_update: stack; image_cleanup: ""
        table.string("target_type", 16).notNullable().defaultTo("");
        table.string("target", 255).notNullable().defaultTo("");
        // daily or weekly, at time (HH:MM, the server's local time)
        table.string("frequency", 16).notNullable().defaultTo("daily");
        table.string("time", 5).notNullable().defaultTo("03:00");
        // weekly: 0 = Sunday … 6 = Saturday
        table.integer("weekday").notNullable().defaultTo(0);
        // backup: scheduled backups to keep per volume
        table.integer("keep").notNullable().defaultTo(7);
        // image_cleanup: only images created more than this many days ago
        table.integer("older_than_days").notNullable().defaultTo(30);
        // stack_update: back up the stack's volumes first
        table.boolean("backup").notNullable().defaultTo(true);
        table.boolean("enabled").notNullable().defaultTo(true);
        table.string("created_at", 32).notNullable();
        table.string("next_run_at", 32).nullable();
        table.string("last_run_at", 32).nullable();
        // ok, skipped or failed
        table.string("last_result", 16).nullable();
        table.text("last_detail").nullable();
    });
    // Images the cleanup never removes, by repository (any tag)
    await knex.schema.createTable("image_pin", (table) => {
        table.string("repo", 255).primary();
        table.string("created_at", 32).notNullable();
    });
}

export async function down(knex: Knex): Promise<void> {
    await knex.schema.dropTable("image_pin");
    await knex.schema.dropTable("scheduled_job");
}
