import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    // Serve both /page and /page/ without redirecting, so static page
    // generation (used for Netlify) does not loop on trailing slashes.
    trailingSlash: "preserve",
  });

  return router;
};
