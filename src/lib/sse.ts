export interface SseEvent {
  type: string;
  [key: string]: unknown;
}

/** Split a Server-Sent Events buffer into complete `data:` events and the unfinished rest. */
export function parseSseEvents(buffer: string): { events: SseEvent[]; rest: string } {
  const blocks = buffer.split("\n\n");
  const rest = blocks.pop() ?? "";
  const events: SseEvent[] = [];
  for (const block of blocks) {
    const data = block
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart())
      .join("\n");
    if (!data) continue;
    try {
      events.push(JSON.parse(data));
    } catch {
      // Skip a malformed event rather than ending the stream.
    }
  }
  return { events, rest };
}
