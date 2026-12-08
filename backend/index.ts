import { KontamaServer } from "./kontama-server";
import { log } from "./log";

log.info("server", "Welcome to Kontama!");
const server = new KontamaServer();
await server.serve();
