import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The chat route reads the order CSV at request time; make sure deploys ship it.
  outputFileTracingIncludes: {
    "/api/chat": ["./data/shopify_order_history_may_oct_2025.csv"],
  },
};

export default nextConfig;
