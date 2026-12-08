import { KontamaServer } from "./kontama-server";
import { AgentSocket } from "../common/agent-socket";
import { KontamaSocket } from "./util-server";

export abstract class AgentSocketHandler {
    abstract create(socket : KontamaSocket, server : KontamaServer, agentSocket : AgentSocket): void;
}
