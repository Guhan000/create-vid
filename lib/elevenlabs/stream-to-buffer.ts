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
      const { done, value } = await reader.read();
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
