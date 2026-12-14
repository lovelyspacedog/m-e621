import type { SiteMode } from "@/services/types";
import { unifiedChildLabel } from "@/misc/util/postOrigin";

/** Human label for a federated saved post key (`origin:id`). */
export const savedPostKeySubtitle = (postKey: string): string => {
  const colon = postKey.indexOf(":");
  if (colon <= 0) return postKey;
  const origin = postKey.slice(0, colon);
  const id = postKey.slice(colon + 1);
  const label = unifiedChildLabel(origin as SiteMode);
  return `${label} · #${id}`;
};