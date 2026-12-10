import { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    // Accounts from single sign-on (OIDC): where an account comes from, and
    // the provider's subject it is linked to ("<issuer>|<sub>")
    await knex.schema.alterTable("user", (table) => {
        table.string("auth_source", 16).notNullable().defaultTo("local");
        table.string("oidc_subject", 512).unique();
        table.string("email", 255);
    });
}

export async function down(knex: Knex): Promise<void> {
    return knex.schema.alterTable("user", (table) => {
        table.dropUnique([ "oidc_subject" ]);
        table.dropColumn("auth_source");
        table.dropColumn("oidc_subject");
        table.dropColumn("email");
    });
}
