import { KontamaServer } from "./kontama-server";
import { KontamaSocket } from "./util-server";

export abstract class SocketHandler {
    abstract create(socket : KontamaSocket, server : KontamaServer): void;
}
