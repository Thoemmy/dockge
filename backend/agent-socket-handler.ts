import { HoutamaServer } from "./houtama-server";
import { AgentSocket } from "../common/agent-socket";
import { HoutamaSocket } from "./util-server";

export abstract class AgentSocketHandler {
    abstract create(socket : HoutamaSocket, server : HoutamaServer, agentSocket : AgentSocket): void;
}
