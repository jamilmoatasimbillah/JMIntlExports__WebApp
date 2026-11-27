// @ts-check

/** @type {import("next").NextConfig} */
const nextConfig = {
  output: "standalone",
  // Login Server Action arguments include passwords; never print them in development.
  logging: { serverFunctions: false },
};

export default nextConfig;
