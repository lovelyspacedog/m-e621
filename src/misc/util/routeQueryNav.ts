import { mergeLocationQuery } from "@/misc/util/federatedShareLink";
import type { LocationQueryRaw, RouteLocationRaw, Router } from "vue-router";
import {
  isNavigationFailure,
  NavigationFailureType,
} from "vue-router";

/** Hash-router safe: always pass name/path from the active route. */
export const routeQueryReplaceTarget = (
  router: Router,
  query: LocationQueryRaw,
): RouteLocationRaw => {
  const r = router.currentRoute.value;
  return {
    name: r.name ?? undefined,
    path: r.path,
    params: { ...r.params },
    query,
    hash: r.hash || undefined,
  };
};

export const replaceCurrentRouteQuery = async (
  router: Router,
  patch: LocationQueryRaw,
): Promise<void> => {
  const query = mergeLocationQuery(router.currentRoute.value.query, patch);
  try {
    await router.replace(routeQueryReplaceTarget(router, query));
  } catch (err) {
    if (isNavigationFailure(err, NavigationFailureType.duplicated)) return;
    throw err;
  }
};

export const pushRouteQueryPatch = async (
  router: Router,
  dest: { name?: string; query?: LocationQueryRaw },
): Promise<void> => {
  const current = router.currentRoute.value;
  const query = mergeLocationQuery(current.query, dest.query ?? {});
  try {
    await router.push({
      name: dest.name ?? current.name ?? undefined,
      path: current.path,
      params: { ...current.params },
      query,
      hash: current.hash || undefined,
    });
  } catch (err) {
    if (isNavigationFailure(err, NavigationFailureType.duplicated)) return;
    throw err;
  }
};