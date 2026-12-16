import { defaultSavedSearchWakeRules } from "@/misc/util/defaultWakeRules";
import type { ISettingsServiceState, SiteMode } from "@/services/types";

export const wakeRulesFromState = (state: ISettingsServiceState) =>
  state.discovery?.savedSearchWake?.rules ?? defaultSavedSearchWakeRules();

export const wakeCheckTasteTags = (state: ISettingsServiceState) =>
  state.favorites?.tags ?? [];

export const wakeCheckArgsFromMain = (
  state: ISettingsServiceState,
  _mode: SiteMode,
) => ({
  rules: wakeRulesFromState(state),
  favoriteTags: wakeCheckTasteTags(state),
});