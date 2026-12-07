import { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
    // Public threat data for the CVEs found by the scans (threat-intel.ts):
    // CISA KEV (known exploited) and FIRST EPSS (likelihood of exploitation)
    return knex.schema.createTable("threat_data", (table) => {
        table.string("cve", 64).primary();
        table.boolean("kev").notNullable().defaultTo(false);
        // ISO dates from the KEV list
        table.string("kev_added", 16);
        table.string("kev_due", 16);
        table.boolean("ransomware").notNullable().defaultTo(false);
        // 0..1, null when FIRST has no score
        table.float("epss");
        table.float("epss_percentile");
        // ISO time EPSS was last asked for this CVE
        table.string("epss_checked", 32);
    });
}

export async function down(knex: Knex): Promise<void> {
    return knex.schema.dropTable("threat_data");
}
