import type {
  AccessTokenResponseDto,
  ApiResponse,
  LoginRequestDto,
  ProblemDetailsDto,
} from '@dentcore/contracts';
import { QueryClient } from '@tanstack/react-query';
import axios from 'axios';

export const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
export const publicApi = axios.create({ baseURL: '/api/v1' });
export const api = axios.create({ baseURL: '/api/v1' });
export const profileKey = ['profile'] as const;
export const catalogueKey = ['catalogue'] as const;

let accessToken: string | null | undefined;
let pendingRefresh: Promise<void> | undefined;
let sessionVersion = 0;

function switchAccount(token: string | null | undefined) {
  sessionVersion++;
  accessToken = token;
  void queryClient.cancelQueries({ predicate: (query) => query.queryKey[0] !== catalogueKey[0] });
  queryClient.removeQueries({
    predicate: (query) =>
      query.queryKey[0] !== profileKey[0] && query.queryKey[0] !== catalogueKey[0],
  });
  if (token === null) queryClient.setQueryData(profileKey, null);
  else void queryClient.resetQueries({ queryKey: profileKey });
}

// Tabs share the cookie, but each tab keeps its own access token in memory.
function withCookieLock<T>(action: () => Promise<T>) {
  return navigator.locks ? navigator.locks.request('dentcore-session', action) : action();
}

const changes = new BroadcastChannel('dentcore-session');
changes.onmessage = (event) => {
  void switchAccount(event.data === 'logout' ? null : undefined);
};

function refresh() {
  pendingRefresh ??= withCookieLock(async () => {
    try {
      const { data } = await publicApi.post<ApiResponse<AccessTokenResponseDto>>('/auth/refresh');
      accessToken = data.data.accessToken;
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        switchAccount(null);
      }
      throw error;
    }
  }).finally(() => {
    pendingRefresh = undefined;
  });
  return pendingRefresh;
}

export async function login(input: LoginRequestDto) {
  await withCookieLock(async () => {
    const { data } = await publicApi.post<ApiResponse<AccessTokenResponseDto>>(
      '/auth/login',
      input,
    );
    switchAccount(data.data.accessToken);
    changes.postMessage('login');
  });
}

export async function logout() {
  await withCookieLock(async () => {
    await publicApi.post<void>('/auth/logout');
    switchAccount(null);
    changes.postMessage('logout');
  });
}

api.interceptors.request.use(async (config) => {
  if (accessToken === undefined) await refresh();
  if (accessToken) config.headers.set('Authorization', `Bearer ${accessToken}`);
  return Object.assign(config, { sessionVersion });
});

api.interceptors.response.use(undefined, async (error: unknown) => {
  if (
    !axios.isAxiosError(error) ||
    error.response?.status !== 401 ||
    !error.config ||
    !accessToken
  ) {
    throw error;
  }
  const { config } = error;
  // Never replay an earlier account's request after a different sign-in.
  if (!('sessionVersion' in config) || config.sessionVersion !== sessionVersion) throw error;
  if (config.headers.get('Authorization') === `Bearer ${accessToken}`) await refresh();
  if (config.sessionVersion !== sessionVersion) throw error;
  config.headers.set('Authorization', `Bearer ${accessToken}`);
  // Replay through the plain client so a second 401 cannot loop.
  return publicApi.request(config);
});

export function errorKey(error: unknown): string {
  return axios.isAxiosError<ProblemDetailsDto>(error)
    ? (error.response?.data?.code ?? 'FAILED')
    : 'FAILED';
}
