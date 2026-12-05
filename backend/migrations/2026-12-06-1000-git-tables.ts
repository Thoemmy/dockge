import { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    // Git repositories that stacks of this host are loaded from
    await knex.schema.createTable("git_repo", (table) => {
        table.increments("id");
        table.string("url", 1024).notNullable();
        table.string("branch", 255).notNullable();
        // HTTPS token for a private repository; never sent to the browser
        table.string("token", 1024);
        // Commit at the tip of the branch after the last fetch
        table.string("head_commit", 64);
        table.datetime("fetched_at");
        table.string("error", 1024);
    });

    // A stack whose files come from a folder of a repository
    await knex.schema.createTable("stack_git", (table) => {
        table.string("stack_name", 255).primary();
        table.integer("repo_id").notNullable().references("id").inTable("git_repo").onDelete("CASCADE");
        // Folder in the repository, "" for its top
        table.string("path", 1024).notNullable();
        // Commit the stack folder was last synced to; null before the first sync
        table.string("synced_commit", 64);
        table.datetime("synced_at");
    });
}

export async function down(knex: Knex): Promise<void> {
    await knex.schema.dropTable("stack_git");
    await knex.schema.dropTable("git_repo");
}
