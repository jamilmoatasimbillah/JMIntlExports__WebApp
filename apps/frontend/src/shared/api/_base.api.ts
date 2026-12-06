import axios, { type AxiosInstance } from "axios";

export class ApiConnectionError extends Error {
  constructor(
    readonly status: number | undefined,
    readonly retryAfter?: number,
    readonly code?: string,
  ) {
    super(
      status
        ? `Hostinger returned HTTP ${status}.`
        : "Hostinger request failed.",
    );
    this.name = "ApiConnectionError";
  }
}

export abstract class BaseApi {
  private readonly client: AxiosInstance;

  protected constructor(baseURL: string, token?: string) {
    this.client = axios.create({
      baseURL,
      timeout: 15_000,
      maxRedirects: 0,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(typeof window === "undefined"
          ? { "User-Agent": "JMIntlExports-Integration/1.0" }
          : {}),
      },
    });
  }

  protected async get(
    path: string,
    params?: Record<string, string | number>,
  ): Promise<unknown> {
    try {
      const response = await this.client.get<unknown>(path, { params });

      return response.data;
    } catch (error) {
      // Axios errors retain request headers, including the bearer token.
      throw new ApiConnectionError(
        axios.isAxiosError(error) ? error.response?.status : undefined,
        axios.isAxiosError(error)
          ? Number(error.response?.headers["retry-after"]) || undefined
          : undefined,
        axios.isAxiosError(error) && ["ECONNRESET", "ECONNABORTED", "ETIMEDOUT", "ENOTFOUND", "EAI_AGAIN", "ERR_NETWORK", "ERR_BAD_REQUEST", "ERR_BAD_RESPONSE"].includes(error.code ?? "") ? error.code : undefined,
      );
    }
  }

  protected async post(path: string, data: unknown, headers?: Record<string, string>): Promise<unknown> {
    try {
      const response = await this.client.post<unknown>(path, data, { headers });

      return response.data;
    } catch (error) {
      throw new ApiConnectionError(
        axios.isAxiosError(error) ? error.response?.status : undefined,
        axios.isAxiosError(error)
          ? Number(error.response?.headers["retry-after"]) || undefined
          : undefined,
        axios.isAxiosError(error) && ["ECONNRESET", "ECONNABORTED", "ETIMEDOUT", "ENOTFOUND", "EAI_AGAIN", "ERR_NETWORK", "ERR_BAD_REQUEST", "ERR_BAD_RESPONSE"].includes(error.code ?? "") ? error.code : undefined,
      );
    }
  }

  protected async patch(path: string, data: unknown): Promise<unknown> {
    try {
      const response = await this.client.patch<unknown>(path, data);

      return response.data;
    } catch (error) {
      throw new ApiConnectionError(
        axios.isAxiosError(error) ? error.response?.status : undefined,
        axios.isAxiosError(error)
          ? Number(error.response?.headers["retry-after"]) || undefined
          : undefined,
        axios.isAxiosError(error) && ["ECONNRESET", "ECONNABORTED", "ETIMEDOUT", "ENOTFOUND", "EAI_AGAIN", "ERR_NETWORK", "ERR_BAD_REQUEST", "ERR_BAD_RESPONSE"].includes(error.code ?? "") ? error.code : undefined,
      );
    }
  }
  protected async postMultipart(path: string, data: FormData): Promise<void> {
    try {
      await this.client.post(path, data, {
        headers: { "Content-Type": undefined },
        timeout: 60_000,
        maxBodyLength: 17 * 1024 * 1024,
      });
    } catch (error) {
      throw new ApiConnectionError(
        axios.isAxiosError(error) ? error.response?.status : undefined,
      );
    }
  }
}
