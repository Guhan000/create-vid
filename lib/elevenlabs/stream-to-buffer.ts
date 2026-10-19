const STREAM_IDLE_TIMEOUT_MS = 60_000;

/** SDK timeouts stop once headers arrive; guard against a body that stalls. */
async function readWithIdleTimeout(
  reader: ReadableStreamDefaultReader<Uint8Array>,
): Promise<ReadableStreamReadResult<Uint8Array>> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const idle = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error("Audio stream stalled before completing.")),
      STREAM_IDLE_TIMEOUT_MS,
    );
  });
  try {
    return await Promise.race([reader.read(), idle]);
  } finally {
    clearTimeout(timer);
  }
}

/** Collect ElevenLabs `textToSpeech.convert` stream into a single buffer. */
export async function readableStreamToBuffer(
  stream: ReadableStream<Uint8Array>,
  maxBytes = 32 * 1024 * 1024,
): Promise<Buffer> {
  const reader = stream.getReader();
  const chunks: Buffer[] = [];
  let size = 0;
  try {
    for (;;) {
      let result: ReadableStreamReadResult<Uint8Array>;
      try {
        result = await readWithIdleTimeout(reader);
      } catch (error) {
        await reader.cancel().catch(() => undefined);
        throw error;
      }
      const { done, value } = result;
      if (done) {
        break;
      }
      if (value?.byteLength) {
        size += value.byteLength;
        if (size > maxBytes) {
          await reader.cancel();
          throw new Error("Audio response exceeds size limit.");
        }
        chunks.push(Buffer.from(value));
      }
    }
  } finally {
    reader.releaseLock();
  }
  if (!size) throw new Error("Audio provider returned an empty response.");
  return Buffer.concat(chunks);
}
