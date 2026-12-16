export const DEFAULT_SAVE_LOCAL_PATH_TEMPLATE = "%artist%/%tags 1-5%.%ext%";

export type SaveLocalPathPreset = {
  id: string;
  label: string;
  template: string;
  description: string;
};

export const SAVE_LOCAL_PATH_PRESETS: SaveLocalPathPreset[] = [
  {
    id: "artist-tags",
    label: "Artist / tags",
    template: "%artist%/%tags 1-5%.%ext%",
    description: "Default — folder per artist, filename from first tags",
  },
  {
    id: "flat-id",
    label: "Flat by ID",
    template: "%id%.%ext%",
    description: "Single folder, post id as filename",
  },
  {
    id: "origin-artist",
    label: "Site / artist",
    template: "%origin%/%artist%/%id%.%ext%",
    description: "Federated-friendly — origin folder then artist",
  },
];

export type SaveLocalPathToken = {
  token: string;
  hint: string;
};

export const SAVE_LOCAL_PATH_TOKENS: SaveLocalPathToken[] = [
  { token: "%artist%", hint: "Artist tag or unknown_artist" },
  { token: "%tags 1-5%", hint: "Up to five general tags in the filename" },
  { token: "%ext%", hint: "File extension (adds .ext if missing)" },
  { token: "%id%", hint: "Post id on the source site" },
  { token: "%origin%", hint: "Site mode (e621, blep, federated child, …)" },
];

export const formatSaveLocalDestinationSummary = (
  pathTemplate: string,
  directoryName: string | null,
): string => {
  const template = (pathTemplate || DEFAULT_SAVE_LOCAL_PATH_TEMPLATE).trim();
  const folder = directoryName?.trim();
  if (folder) return `${folder} · ${template}`;
  return `Browser download · ${template}`;
};