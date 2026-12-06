import type { ClientMsg, ServerMsg } from "@/net/protocol";

export type Connection = { send(msg: ClientMsg): void; close(): void };

const RETRY_MIN_MS = 1000;
const RETRY_MAX_MS = 30_000;

/**
 * WebSocket em /ws que reconecta sozinho, esperando cada vez mais (até 30 s) se o servidor
 * recusar; `hello` (o join) é reenviado a cada conexão.
 */
export function connect(opts: {
  hello: () => ClientMsg;
  onMessage: (msg: ServerMsg) => void;
  onOpenChange: (open: boolean) => void;
}): Connection {
  let ws: WebSocket | null = null;
  let closed = false;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let wait = RETRY_MIN_MS;

  const open = () => {
    const proto = location.protocol === "https:" ? "wss" : "ws";
    const socket = new WebSocket(`${proto}://${location.host}/ws`);
    ws = socket;
    socket.onopen = () => {
      wait = RETRY_MIN_MS;
      opts.onOpenChange(true);
      socket.send(JSON.stringify(opts.hello()));
    };
    socket.onmessage = (e) => opts.onMessage(JSON.parse(String(e.data)) as ServerMsg);
    socket.onclose = () => {
      opts.onOpenChange(false);
      if (closed) return;
      retry = setTimeout(open, wait);
      wait = Math.min(wait * 2, RETRY_MAX_MS);
    };
  };
  open();

  return {
    send(msg) {
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
    },
    close() {
      closed = true;
      clearTimeout(retry);
      ws?.close();
    },
  };
}
