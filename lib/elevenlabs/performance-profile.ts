/** Conservative single-narrator performance presets. Never change speaker identity. */
export function performanceProfile(description: string) {
  const value = description.toLowerCase();
  if (/horror|suspense|mystery/.test(value))
    return {
      name: "restrained intimate suspense",
      speed: 0.94,
      stability: 0.5,
      style: 0.15,
    };
  if (/children|kids/.test(value))
    return {
      name: "warm animated clear",
      speed: 0.94,
      stability: 0.5,
      style: 0.3,
    };
  if (/finance|news|factual/.test(value))
    return {
      name: "calm authoritative precise numbers",
      speed: 1,
      stability: 0.5,
      style: 0.05,
    };
  if (/history|documentary/.test(value))
    return { name: "warm measured", speed: 0.97, stability: 0.5, style: 0.15 };
  if (/comedy|humor/.test(value))
    return {
      name: "conversational playful",
      speed: 1.05,
      stability: 0.5,
      style: 0.25,
    };
  if (/motivat|inspir/.test(value))
    return {
      name: "confident rising energy",
      speed: 1.02,
      stability: 0.5,
      style: 0.25,
    };
  return {
    name: "natural restrained storytelling",
    speed: 1,
    stability: 0.5,
    style: 0.1,
  };
}
