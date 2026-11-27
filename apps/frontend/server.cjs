// Hosting providers may use HOSTNAME for the machine name. Bind externally,
// preserving the provider's PORT and an optional explicit APP_BIND_HOST.
process.env.HOSTNAME = process.env.APP_BIND_HOST || "0.0.0.0";

import("./.next/standalone/server.js");
