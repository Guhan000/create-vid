import { Config } from "@remotion/cli/config";

// We deliberately do NOT remap the "@" alias here — Remotion's bundler
// reserves "@" for its own internals, and any override gets ignored. The
// files under remotion/ and the shared lib modules they import use relative
// paths instead.

Config.setVideoImageFormat("jpeg");
Config.setConcurrency(1);
