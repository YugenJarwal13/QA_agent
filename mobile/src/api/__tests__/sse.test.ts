import { openEventStream, type SSEMessage, type StreamEnd } from '../sse';

/** Minimal XMLHttpRequest stand-in that lets a test push response chunks. */
class FakeXHR {
  static last: FakeXHR | null = null;
  readyState = 0;
  status = 0;
  responseText = '';
  headers: Record<string, string> = {};
  aborted = false;
  url = '';
  onreadystatechange: (() => void) | null = null;
  onprogress: (() => void) | null = null;
  constructor() {
    FakeXHR.last = this;
  }
  open(_method: string, url: string) {
    this.url = url;
    this.readyState = 1;
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  send() {}
  abort() {
    this.aborted = true;
  }
  respond(status: number) {
    this.status = status;
    this.readyState = 2;
    this.onreadystatechange?.();
  }
  push(chunk: string) {
    this.responseText += chunk;
    this.readyState = 3;
    this.onreadystatechange?.();
    this.onprogress?.();
  }
  finish() {
    this.readyState = 4;
    this.onreadystatechange?.();
  }
}

const realXHR = globalThis.XMLHttpRequest;
beforeEach(() => {
  (globalThis as unknown as { XMLHttpRequest: unknown }).XMLHttpRequest = FakeXHR;
});
afterAll(() => {
  globalThis.XMLHttpRequest = realXHR;
});

function open() {
  const messages: SSEMessage[] = [];
  const ends: StreamEnd[] = [];
  const onOpen = jest.fn();
  const close = openEventStream('http://server.test/api/stream/abc', {
    onOpen,
    onMessage: (m) => messages.push(m),
    onEnd: (e) => ends.push(e),
  });
  return { messages, ends, onOpen, close, xhr: FakeXHR.last! };
}

describe('openEventStream', () => {
  it('sends SSE headers and parses events split across chunks', () => {
    const { messages, onOpen, xhr } = open();
    expect(xhr.url).toBe('http://server.test/api/stream/abc');
    expect(xhr.headers.Accept).toBe('text/event-stream');

    xhr.respond(200);
    expect(onOpen).toHaveBeenCalledTimes(1);

    xhr.push('event: log\ndata: {"message":"hel');
    expect(messages).toHaveLength(0);
    xhr.push('lo"}\n\n: keep-alive\n\nevent: progress\ndata: {"url":"u"}\n\n');
    expect(messages).toEqual([
      { event: 'log', data: '{"message":"hello"}' },
      { event: 'progress', data: '{"url":"u"}' },
    ]);
  });

  it('joins multi-line data, defaults the event name and accepts CRLF framing', () => {
    const { messages, xhr } = open();
    xhr.respond(200);
    xhr.push('data: a\r\ndata: b\r\n\r\nevent:x\r\ndata:c\r\n\r\n');
    expect(messages).toEqual([
      { event: 'message', data: 'a\nb' },
      { event: 'x', data: 'c' },
    ]);
  });

  it('reports how the stream ended', () => {
    const ok = open();
    ok.xhr.respond(200);
    ok.xhr.finish();
    expect(ok.ends).toEqual([{ reason: 'closed', status: 200 }]);

    const missing = open();
    missing.xhr.respond(404);
    missing.xhr.finish();
    expect(missing.onOpen).not.toHaveBeenCalled();
    expect(missing.ends).toEqual([{ reason: 'http', status: 404 }]);

    const dropped = open();
    dropped.xhr.finish();
    expect(dropped.ends).toEqual([{ reason: 'network', status: 0 }]);
  });

  it('aborts on close and stops dispatching', () => {
    const { messages, ends, close, xhr } = open();
    xhr.respond(200);
    close();
    expect(xhr.aborted).toBe(true);
    xhr.push('data: late\n\n');
    xhr.finish();
    expect(messages).toHaveLength(0);
    expect(ends).toHaveLength(0);
  });
});
