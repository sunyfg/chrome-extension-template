import axios, {
  type AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type AxiosResponse,
} from 'axios';

/** 常见的后端统一响应结构，可按实际接口调整 */
export interface ApiResponse<T = unknown> {
  code: number;
  message: string;
  data: T;
}

/** 统一的请求错误 */
export class RequestError extends Error {
  readonly status?: number;
  readonly code?: string;
  readonly data?: unknown;
  readonly canceled: boolean;

  constructor(
    message: string,
    options: {
      status?: number;
      code?: string;
      data?: unknown;
      canceled?: boolean;
      cause?: unknown;
    } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = 'RequestError';
    this.status = options.status;
    this.code = options.code;
    this.data = options.data;
    this.canceled = options.canceled ?? false;
  }
}

type TokenGetter = () => string | null | undefined | Promise<string | null | undefined>;

let tokenGetter: TokenGetter | null = null;

/**
 * 注入获取 token 的方法，返回的 token 会自动以 `Authorization: Bearer <token>` 附加到请求头。
 * 传入 null 可清除。
 */
export function setTokenGetter(getter: TokenGetter | null): void {
  tokenGetter = getter;
}

const DEFAULT_TIMEOUT = 15_000;

export const instance: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '',
  timeout: DEFAULT_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
  },
});

instance.interceptors.request.use(async (config) => {
  if (!tokenGetter) return config;

  const token = await tokenGetter();
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

instance.interceptors.response.use(
  (response) => response,
  (error: unknown) => Promise.reject(normalizeError(error)),
);

function getErrorMessage(error: AxiosError<unknown>): string {
  const data = error.response?.data;
  if (data && typeof data === 'object') {
    const message = (data as { message?: unknown }).message;
    if (typeof message === 'string' && message) return message;
  }

  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return '请求超时，请稍后重试';
  }
  if (error.response) {
    return `请求失败（${error.response.status}）`;
  }
  if (error.request) {
    return '网络异常，请检查网络连接';
  }
  return error.message || '请求失败';
}

function normalizeError(error: unknown): RequestError {
  if (error instanceof RequestError) return error;

  if (axios.isAxiosError(error)) {
    const canceled = axios.isCancel(error);
    return new RequestError(canceled ? '请求已取消' : getErrorMessage(error), {
      status: error.response?.status,
      code: error.code,
      data: error.response?.data,
      canceled,
      cause: error,
    });
  }

  if (error instanceof Error) {
    return new RequestError(error.message, { cause: error });
  }

  return new RequestError('请求失败', { cause: error });
}

export type RequestConfig<D = unknown> = AxiosRequestConfig<D>;

/** 通用请求方法，返回响应体数据 */
export async function request<T = unknown, D = unknown>(config: RequestConfig<D>): Promise<T> {
  const response: AxiosResponse<T> = await instance.request<T, AxiosResponse<T>, D>(config);
  return response.data;
}

export function get<T = unknown>(url: string, config?: RequestConfig): Promise<T> {
  return request<T>({ ...config, url, method: 'GET' });
}

export function post<T = unknown, D = unknown>(
  url: string,
  data?: D,
  config?: RequestConfig<D>,
): Promise<T> {
  return request<T, D>({ ...config, url, method: 'POST', data });
}

export function put<T = unknown, D = unknown>(
  url: string,
  data?: D,
  config?: RequestConfig<D>,
): Promise<T> {
  return request<T, D>({ ...config, url, method: 'PUT', data });
}

export function patch<T = unknown, D = unknown>(
  url: string,
  data?: D,
  config?: RequestConfig<D>,
): Promise<T> {
  return request<T, D>({ ...config, url, method: 'PATCH', data });
}

/** DELETE 请求（delete 为保留字，故命名为 del） */
export function del<T = unknown, D = unknown>(
  url: string,
  config?: RequestConfig<D>,
): Promise<T> {
  return request<T, D>({ ...config, url, method: 'DELETE' });
}

export const http = { get, post, put, patch, del };

export default http;
