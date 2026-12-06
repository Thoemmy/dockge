import { HoutamaServer } from "./houtama-server";
import { log } from "./log";

log.info("server", "Welcome to Houtama!");
const server = new HoutamaServer();
await server.serve();
