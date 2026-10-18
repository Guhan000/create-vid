export function scriptResponseFormat(stock: boolean) {
  const properties = {
    index: { type: "integer" },
    voiceover: { type: "string" },
    imagePrompt: { type: "string" },
    ...(stock ? { stockSearchQuery: { type: "string" } } : {}),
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
