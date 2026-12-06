import { HoutamaServer } from "./houtama-server";
import { HoutamaSocket } from "./util-server";

export abstract class SocketHandler {
    abstract create(socket : HoutamaSocket, server : HoutamaServer): void;
}
