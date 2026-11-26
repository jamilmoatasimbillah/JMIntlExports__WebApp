import axios, { type AxiosInstance } from "axios";

export class ApiConnectionError extends Error {
  constructor(readonly status: number | undefined) {
    super(status ? `Hostinger returned HTTP ${status}.` : "Hostinger request failed.");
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
        ...(typeof window === "undefined" ? { "User-Agent": "JMIntlExports-Integration/1.0" } : {}),
      },
    });
  }

  protected async get(path: string, params?: Record<string, string | number>): Promise<unknown> {
    try {
      const response = await this.client.get<unknown>(path, { params });

      return response.data;
    } catch (error) {
      // Axios errors retain request headers, including the bearer token.
      throw new ApiConnectionError(axios.isAxiosError(error) ? error.response?.status : undefined);
    }
  }

  protected async post(path: string, data: unknown): Promise<unknown> {
    try {
      const response = await this.client.post<unknown>(path, data);

      return response.data;
    } catch (error) {
      throw new ApiConnectionError(axios.isAxiosError(error) ? error.response?.status : undefined);
    }
  }

}
