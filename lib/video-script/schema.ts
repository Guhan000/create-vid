/** `productBeats`: UGC product videos ask for a per-scene product beat (absent otherwise, unchanged). */
export function scriptResponseFormat(stock: boolean, productBeats = false) {
  const properties = {
    index: { type: "integer" },
    voiceover: { type: "string" },
    imagePrompt: { type: "string" },
    ...(stock ? { stockSearchQuery: { type: "string" } } : {}),
    ...(productBeats ? { productBeat: { type: "string", enum: ["hero", "detail", "in_use", "lifestyle", "none"] } } : {}),
  };
  return {
    type: "json_schema" as const,
    json_schema: {
      name: "video_script", strict: true,
      schema: {
        type: "object", additionalProperties: false,
        required: ["title", "fullVoiceoverScript", "scenes"],
        properties: {
          title: { type: "string" }, fullVoiceoverScript: { type: "string" },
          scenes: { type: "array", items: { type: "object", additionalProperties: false,
            required: Object.keys(properties), properties } },
        },
      },
    },
  };
}
