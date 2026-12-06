/**
 * Downloading and uploading volume backups over HTTP.
 *
 * The browser asks for a ticket over its logged-in socket (the agent that
 * holds the backups makes it), then downloads or uploads with that ticket:
 *
 *   GET /api/volume-backups/download/<ticket>?endpoint=<agent>
 *   PUT /api/volume-backups/upload/<ticket>?endpoint=<agent>   (the file as the body)
 *
 * A ticket names one volume (and backup, for a download), lasts a few
 * minutes, and an upload ticket works once. With an endpoint, the Dockge the
 * browser talks to relays the request to that agent, so the browser never
 * needs to reach an agent itself.
 */
import crypto from "crypto";
import fs from "fs";
import fsAsync from "fs/promises";
import path from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import express, { Express, Request, Response, Router as ExpressRouter } from "express";
import { Router } from "./router";
import { DockgeServer } from "./dockge-server";
import { log } from "./log";
import { Agent } from "./models/agent";
import { backupFileFor, checkVolumeName, keepUploadedBackup, uploadTarget } from "./volume-backups";

const TICKET_MS = 5 * 60 * 1000;

interface Ticket {
    kind: "download" | "upload";
    volume: string;
    /** Backup, for a download */
    id?: string;
    expires: number;
}

const tickets = new Map<string, Ticket>();

/**
 * A ticket for one download or upload
 * @param kind download or upload
 * @param volume Volume
 * @param id Backup, for a download
 * @returns Ticket
 */
export function createTicket(kind: Ticket["kind"], volume: string, id?: string): string {
    checkVolumeName(volume);
    const now = Date.now();
    for (const [ key, ticket ] of tickets) {
        if (ticket.expires < now) {
            tickets.delete(key);
        }
    }
    const key = crypto.randomBytes(24).toString("base64url");
    tickets.set(key, { kind,
        volume,
        id,
        expires: now + TICKET_MS });
    return key;
}

/**
 * A valid ticket of that kind; an upload ticket is used up
 * @param key Ticket
 * @param kind Kind
 * @returns Ticket, or undefined
 */
function useTicket(key: string, kind: Ticket["kind"]): Ticket | undefined {
    const ticket = tickets.get(key);
    if (!ticket || ticket.kind !== kind || ticket.expires < Date.now()) {
        return undefined;
    }
    if (kind === "upload") {
        tickets.delete(key);
    }
    return ticket;
}

/**
 * The agent an endpoint names, from this Dockge's agent list
 * @param endpoint Endpoint (host:port)
 * @returns Agent URL, or undefined
 */
async function agentURL(endpoint: string): Promise<string | undefined> {
    const agents = await Agent.getAgentList();
    return agents[endpoint]?.url;
}

/**
 * Answer with an error the frontend can show
 * @param res Response
 * @param status HTTP status
 * @param msg Message
 */
function fail(res: Response, status: number, msg: string) {
    if (!res.headersSent) {
        res.status(status).json({ ok: false,
            msg });
    }
}

export class BackupTransferRouter extends Router {
    create(_app: Express, server: DockgeServer): ExpressRouter {
        const router = express.Router();

        router.get("/api/volume-backups/download/:ticket", async (req: Request, res: Response) => {
            const endpoint = typeof req.query.endpoint === "string" ? req.query.endpoint : "";
            try {
                if (endpoint) {
                    await relayDownload(endpoint, req.params.ticket, res);
                    return;
                }
                const ticket = useTicket(req.params.ticket, "download");
                if (!ticket || !ticket.id) {
                    fail(res, 403, "The download link has expired, please try again");
                    return;
                }
                const file = backupFileFor(server, ticket.volume, ticket.id);
                const stat = await fsAsync.stat(file);
                res.setHeader("Content-Type", "application/gzip");
                res.setHeader("Content-Length", String(stat.size));
                res.setHeader("Content-Disposition", `attachment; filename="${ticket.volume}-${ticket.id}.tar.gz"`);
                await pipeline(fs.createReadStream(file), res);
            } catch (e) {
                log.warn("backupTransfer", "Download failed: " + (e instanceof Error ? e.message : e));
                fail(res, 500, e instanceof Error ? e.message : String(e));
            }
        });

        router.put("/api/volume-backups/upload/:ticket", async (req: Request, res: Response) => {
            const endpoint = typeof req.query.endpoint === "string" ? req.query.endpoint : "";
            const fileName = typeof req.query.name === "string" ? path.basename(req.query.name) : "backup.tar.gz";
            let partial = "";
            try {
                if (endpoint) {
                    await relayUpload(endpoint, req.params.ticket, fileName, req, res);
                    return;
                }
                const ticket = useTicket(req.params.ticket, "upload");
                if (!ticket) {
                    fail(res, 403, "The upload link has expired, please try again");
                    return;
                }
                partial = await uploadTarget(server, ticket.volume);
                await pipeline(req, fs.createWriteStream(partial));
                const backup = await keepUploadedBackup(server, ticket.volume, partial, fileName);
                res.json({ ok: true,
                    backup });
            } catch (e) {
                if (partial) {
                    await fsAsync.rm(partial, { force: true }).catch(() => {});
                }
                log.warn("backupTransfer", "Upload failed: " + (e instanceof Error ? e.message : e));
                fail(res, 400, e instanceof Error ? e.message : String(e));
            }
        });

        return router;
    }
}

/**
 * Pass a download on to the agent that holds the backup
 * @param endpoint Agent
 * @param ticket Ticket the agent made
 * @param res Response to the browser
 */
async function relayDownload(endpoint: string, ticket: string, res: Response) {
    const base = await agentURL(endpoint);
    if (!base) {
        fail(res, 404, "Unknown agent");
        return;
    }
    const upstream = await fetch(new URL(`/api/volume-backups/download/${encodeURIComponent(ticket)}`, base));
    res.status(upstream.status);
    for (const header of [ "content-type", "content-length", "content-disposition" ]) {
        const value = upstream.headers.get(header);
        if (value) {
            res.setHeader(header, value);
        }
    }
    if (upstream.body) {
        await pipeline(Readable.fromWeb(upstream.body as import("stream/web").ReadableStream), res);
    } else {
        res.end();
    }
}

/**
 * Pass an upload on to the agent that keeps the backup
 * @param endpoint Agent
 * @param ticket Ticket the agent made
 * @param fileName Name of the uploaded file
 * @param req Request from the browser, with the file as the body
 * @param res Response to the browser
 */
async function relayUpload(endpoint: string, ticket: string, fileName: string, req: Request, res: Response) {
    const base = await agentURL(endpoint);
    if (!base) {
        fail(res, 404, "Unknown agent");
        return;
    }
    const url = new URL(`/api/volume-backups/upload/${encodeURIComponent(ticket)}`, base);
    url.searchParams.set("name", fileName);
    const headers: Record<string, string> = { "content-type": "application/octet-stream" };
    if (req.headers["content-length"]) {
        headers["content-length"] = req.headers["content-length"];
    }
    const upstream = await fetch(url, {
        method: "PUT",
        headers,
        body: Readable.toWeb(req) as unknown as BodyInit,
        duplex: "half",
    } as RequestInit);
    res.status(upstream.status).type("application/json").send(await upstream.text());
}
