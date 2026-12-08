import { AgentSocketHandler } from "../agent-socket-handler";
import { KontamaServer } from "../kontama-server";
import { callbackError, callbackResult, checkLogin, KontamaSocket, ValidationError } from "../util-server";
import { AgentSocket } from "../../common/agent-socket";
import { imageDetails, listImages, pruneImages, pullImage, removeImage } from "../images";
import { log } from "../log";
import { VulnScanner } from "../scans";
import { SignatureChecker } from "../signatures";

/** The Images page, per host (each agent answers for its own) */
export class ImageSocketHandler extends AgentSocketHandler {
    create(socket : KontamaSocket, server : KontamaServer, agentSocket : AgentSocket) {

        // All images with size, age, users and update state
        agentSocket.on("imageList", async (callback) => {
            try {
                checkLogin(socket);
                const scanner = VulnScanner.instance;
                callbackResult({
                    ok: true,
                    ...(await listImages()),
                    // Latest vulnerability scan of each image, and the scan queue
                    scans: scanner ? Object.fromEntries(await scanner.summaries()) : {},
                    scanStatus: scanner ? await scanner.status() : null,
                    // Latest signature check of each image, and the check queue
                    signatures: SignatureChecker.instance ? Object.fromEntries(await SignatureChecker.instance.summaries()) : {},
                    signatureStatus: SignatureChecker.instance ? await SignatureChecker.instance.status() : null,
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // One image: config, layers, containers, its latest scan
        agentSocket.on("imageDetails", async (id : unknown, callback) => {
            try {
                checkLogin(socket);
                if (typeof id !== "string" || id === "") {
                    throw new ValidationError("Image must be a string");
                }
                const image = await imageDetails(id);
                const scanner = VulnScanner.instance;
                callbackResult({
                    ok: true,
                    image,
                    scan: scanner ? (await scanner.summaries()).get(image.id) ?? null : null,
                    scanStatus: scanner ? await scanner.status() : null,
                    signature: SignatureChecker.instance ? await SignatureChecker.instance.imageSignature(image.id) : null,
                    signatureStatus: SignatureChecker.instance ? await SignatureChecker.instance.status() : null,
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // Remove one image; docker refuses one a container still uses
        agentSocket.on("removeImage", async (ref : unknown, callback) => {
            try {
                checkLogin(socket);
                if (typeof ref !== "string" || ref === "") {
                    throw new ValidationError("Image must be a string");
                }
                await removeImage(ref);
                log.info("images", `Removed image ${ref}`);
                callbackResult({
                    ok: true,
                    msg: "imageRemoved",
                    msgi18n: true,
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // Pull an image: a new image for its tag, or a newer version
        agentSocket.on("pullImage", async (ref : unknown, callback) => {
            try {
                checkLogin(socket);
                if (typeof ref !== "string" || ref === "") {
                    throw new ValidationError("Image must be a string");
                }
                await pullImage(ref);
                log.info("images", `Pulled image ${ref}`);
                callbackResult({
                    ok: true,
                    msg: "imagePulled",
                    msgi18n: true,
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // Remove unused images: only dangling ones, or all unused
        agentSocket.on("pruneImages", async (all : unknown, callback) => {
            try {
                checkLogin(socket);
                const freed = await pruneImages(all === true);
                log.info("images", `Pruned ${all === true ? "unused" : "dangling"} images, freed ${freed} bytes`);
                callbackResult({
                    ok: true,
                    freedBytes: freed,
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });
    }
}
