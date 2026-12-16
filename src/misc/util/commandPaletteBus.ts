import mitt from "mitt";

export type CommandPaletteEvents = {
  open: void;
};

export const commandPaletteBus = mitt<CommandPaletteEvents>();