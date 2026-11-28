export interface ConnectionProbe {
  service: string;
  guidance: string;
  check: () => Promise<unknown>;
}

interface DiagnosticLogger {
  info: (message: string) => void;
  error: (message: string) => void;
}

export async function logConnectionChecks(
  probes: ConnectionProbe[],
  logger: DiagnosticLogger = console,
): Promise<void> {
  await Promise.all(probes.map(async ({ service, guidance, check }) => {
    try {
      await check();
    } catch {
      // Errors may contain database credentials or authenticated request objects.
      logger.error(`[startup] ${service}: connection check failed. ${guidance}`);

      return;
    }

    logger.info(`[startup] ${service}: connected.`);
  }));
}
