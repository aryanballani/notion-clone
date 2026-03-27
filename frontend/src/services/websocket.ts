import type { ClientMessage, ServerMessage } from '../types/messages';

type MessageListener = (msg: ServerMessage) => void;

function getWebSocketBase(): string {
  const configured = import.meta.env.VITE_WS_URL;
  if (configured) {
    return configured;
  }

  if (typeof window !== 'undefined') {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}`;
  }

  return 'ws://localhost:8080';
}

const WS_BASE = getWebSocketBase();
const MAX_RECONNECT_DELAY = 30_000;

class WebSocketClient {
  private ws: WebSocket | null = null;
  private messageListeners = new Set<MessageListener>();
  private sendBuffer: string[] = [];
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempt = 0;
  private currentUrl: string | null = null;
  private intentionalClose = false;

  connect(workspaceId: string, pageId: string, userId?: string) {
    this.disconnect();
    this.intentionalClose = false;
    const params = new URLSearchParams({ workspace: workspaceId, page: pageId });
    if (userId) {
      params.set('userId', userId);
    }
    this.currentUrl = `${WS_BASE}/ws?${params.toString()}`;
    this.open();
  }

  disconnect() {
    this.intentionalClose = true;
    this.clearReconnect();
    this.currentUrl = null;
    this.sendBuffer = [];
    const ws = this.ws;
    this.ws = null;
    ws?.close();
  }

  send(message: ClientMessage) {
    const data = JSON.stringify(message);
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(data);
    } else {
      this.sendBuffer.push(data);
    }
  }

  onMessage(listener: MessageListener): () => void {
    this.messageListeners.add(listener);
    return () => this.messageListeners.delete(listener);
  }

  // --- private ---

  private open() {
    if (!this.currentUrl) return;

    const ws = new WebSocket(this.currentUrl);

    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.reconnectAttempt = 0;
      this.flushBuffer();
    };

    ws.onmessage = (event) => {
      if (this.ws !== ws) return;
      try {
        const msg: ServerMessage = JSON.parse(event.data);
        for (const listener of this.messageListeners) {
          listener(msg);
        }
      } catch {
        console.warn('[ws] failed to parse message:', event.data);
      }
    };

    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (!this.intentionalClose && this.currentUrl) {
        this.scheduleReconnect();
      }
    };

    ws.onerror = () => {
      // onclose will fire after onerror, so reconnect is handled there
    };

    this.ws = ws;
  }

  private flushBuffer() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    for (const data of this.sendBuffer) {
      this.ws.send(data);
    }
    this.sendBuffer = [];
  }

  private scheduleReconnect() {
    this.clearReconnect();
    const delay = Math.min(1000 * 2 ** this.reconnectAttempt, MAX_RECONNECT_DELAY);
    this.reconnectAttempt++;
    console.log(`[ws] reconnecting in ${delay}ms (attempt ${this.reconnectAttempt})`);
    this.reconnectTimer = setTimeout(() => this.open(), delay);
  }

  private clearReconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

}

export const ws = new WebSocketClient();
