import { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    // Sessions ended by logging out (sessions.ts): their tokens are refused
    // until they would have expired anyway
    await knex.schema.createTable("session_revoked", (table) => {
        table.increments("id");
        table.string("sid", 64).notNullable().unique();
        table.integer("expires_at").notNullable().index();
    });
}

export async function down(knex: Knex): Promise<void> {
    return knex.schema.dropTable("session_revoked");
}
