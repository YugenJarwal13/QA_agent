export type SSEMessage = { event: string; data: string };

export type StreamEnd = {
  /** `closed`: server ended the stream normally; `http`: non-200; `network`: connection dropped. */
  reason: 'closed' | 'http' | 'network';
  status: number;
};

type Handlers = {
  onOpen?: () => void;
  onMessage: (message: SSEMessage) => void;
  onEnd: (end: StreamEnd) => void;
};

/**
 * Minimal Server-Sent Events client built on XMLHttpRequest incremental
 * responses, which work in React Native (where fetch bodies are not
 * streamable) and on the web. Returns a function that closes the stream.
 */
export function openEventStream(url: string, handlers: Handlers): () => void {
  const xhr = new XMLHttpRequest();
  let cursor = 0;
  let buffer = '';
  let opened = false;
  let finished = false;

  const dispatchBlock = (block: string) => {
    let event = 'message';
    const data: string[] = [];
    for (const rawLine of block.split('\n')) {
      const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;
      if (!line || line.startsWith(':')) continue;
      const colon = line.indexOf(':');
      const field = colon === -1 ? line : line.slice(0, colon);
      let value = colon === -1 ? '' : line.slice(colon + 1);
      if (value.startsWith(' ')) value = value.slice(1);
      if (field === 'event') event = value;
      else if (field === 'data') data.push(value);
    }
    if (data.length > 0) handlers.onMessage({ event, data: data.join('\n') });
  };

  const consume = () => {
    let text: string;
    try {
      text = xhr.responseText;
    } catch {
      return;
    }
    if (!text || text.length <= cursor) return;
    buffer += text.slice(cursor).replace(/\r\n?/g, '\n');
    cursor = text.length;
    let boundary = buffer.indexOf('\n\n');
    while (boundary !== -1) {
      const block = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      dispatchBlock(block);
      boundary = buffer.indexOf('\n\n');
    }
  };

  xhr.onreadystatechange = () => {
    if (finished) return;
    if (xhr.readyState >= 2 && xhr.status === 200 && !opened) {
      opened = true;
      handlers.onOpen?.();
    }
    if (xhr.readyState >= 3 && xhr.status === 200) consume();
    if (xhr.readyState === 4) {
      finished = true;
      const status = xhr.status;
      handlers.onEnd({ reason: status === 200 ? 'closed' : status === 0 ? 'network' : 'http', status });
    }
  };
  xhr.onprogress = () => {
    if (!finished && xhr.status === 200) consume();
  };

  xhr.open('GET', url);
  xhr.setRequestHeader('Accept', 'text/event-stream');
  xhr.setRequestHeader('Cache-Control', 'no-cache');
  xhr.send();

  return () => {
    if (finished) return;
    finished = true;
    xhr.abort();
  };
}
