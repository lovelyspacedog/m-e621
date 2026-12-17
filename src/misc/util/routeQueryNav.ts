import { mergeLocationQuery } from "@/misc/util/federatedShareLink";
import type { LocationQueryRaw, RouteLocationRaw, Router } from "vue-router";
import {
  isNavigationFailure,
  NavigationFailureType,
} from "vue-router";

/** Serialize all query mutations — concurrent replaces cancel each other in Vue Router. */
let routeQueryPending: Promise<void> = Promise.resolve();

export const enqueueRouteQueryMutation = (
  run: () => Promise<void>,
): Promise<void> => {
  routeQueryPending = routeQueryPending.then(run, run);
  return routeQueryPending;
};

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

const finishReplace = async (
  router: Router,
  target: RouteLocationRaw,
): Promise<void> => {
  const failure = await router.replace(target);
  if (!failure) return;
  if (isNavigationFailure(failure, NavigationFailureType.duplicated)) return;
  throw failure;
};

export const replaceCurrentRouteQuery = (
  router: Router,
  patch: LocationQueryRaw,
): Promise<void> =>
  enqueueRouteQueryMutation(async () => {
    const query = mergeLocationQuery(router.currentRoute.value.query, patch);
    await finishReplace(router, routeQueryReplaceTarget(router, query));
  });

export const replaceCurrentRouteQueryRaw = (
  router: Router,
  query: LocationQueryRaw,
): Promise<void> =>
  enqueueRouteQueryMutation(async () => {
    await finishReplace(router, routeQueryReplaceTarget(router, query));
  });

export const pushRouteQueryPatch = (
  router: Router,
  dest: { name?: string; query?: LocationQueryRaw },
): Promise<void> =>
  enqueueRouteQueryMutation(async () => {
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
  });