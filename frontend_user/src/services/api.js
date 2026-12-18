const configuredApiUrl =
  import.meta.env?.VITE_API_URL || "/api";

export const API_BASE_URL = configuredApiUrl.replace(/\/+$/, "");
const TOKEN_STORAGE_KEY = "smartCommunityToken";

// Short-lived client GET cache & in-flight deduplication to keep tab/page switches instant.
// Cleared automatically on any write mutation (POST/PUT/PATCH/DELETE) or auth token change.
const GET_CACHE_TTL_MS = 20_000;
const NO_CACHE_PREFIXES = [
  "/messages/conversations",
  "/notifications",
  "/course-payments/",
  "/auth/",
];
const getCache = new Map();
const inFlightGets = new Map();

export const clearApiCache = () => {
  getCache.clear();
};

const isCacheableGetPath = (path) =>
  !NO_CACHE_PREFIXES.some((prefix) => String(path || "").startsWith(prefix));

export const getAuthToken = () => {
  if (typeof window === "undefined") return null;
  try {
    return (
      window.localStorage.getItem(TOKEN_STORAGE_KEY) ||
      window.sessionStorage.getItem(TOKEN_STORAGE_KEY)
    );
  } catch {
    return null;
  }
};

export const saveAuthToken = (token, rememberMe = true) => {
  if (typeof window === "undefined") return;
  clearAuthToken();
  clearApiCache();
  try {
    const storage = rememberMe ? window.localStorage : window.sessionStorage;
    storage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    try {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } catch {
      // Ignore storage quota / privacy mode restrictions
    }
  }
};

export const clearAuthToken = () => {
  if (typeof window === "undefined") return;
  clearApiCache();
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage restrictions
  }
};

export const apiFetch = async (path, options = {}) => {
  const method = String(options.method || "GET").toUpperCase();
  const isGet = method === "GET" && !options.signal;

  if (!isGet && method !== "GET") {
    // Any mutation invalidates cached GET responses so fresh state is always rendered.
    clearApiCache();
  }

  const token = getAuthToken();
  const cacheKey = isGet ? `${token ? token.slice(-16) : "guest"}:${path}` : "";
  const canUseCache = isGet && !options.bypassCache && isCacheableGetPath(path);

  if (canUseCache) {
    const cached = getCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.data;
    }
    if (inFlightGets.has(cacheKey)) {
      return inFlightGets.get(cacheKey);
    }
  }

  const execute = async () => {
    const isFormData =
      typeof FormData !== "undefined" && options.body instanceof FormData;
    const headers = {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(options.headers || {}),
    };

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    let response;
    try {
      response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers,
      });
    } catch (cause) {
      if (cause?.name === "AbortError") {
        throw cause;
      }
      const error = new Error(
        "Cannot connect to the server. Check your internet connection and try again.",
      );
      error.code = "NETWORK_ERROR";
      error.cause = cause;
      throw error;
    }

    const isJson = response.headers
      .get("content-type")
      ?.includes("application/json");
    const data = isJson ? await response.json() : null;

    if (!response.ok) {
      const message =
        data?.error || data?.message ||
        (response.status >= 500
          ? "The server is temporarily unavailable. Please try again later."
          : response.statusText || `Request failed (${response.status}).`);
      const error = new Error(message);
      error.response = response;
      error.body = data;
      error.code = data?.code || (response.status >= 500 ? "SERVER_UNAVAILABLE" : undefined);
      throw error;
    }

    if (!isJson && response.status !== 204) {
      const error = new Error("The server returned an unexpected response. Please try again later.");
      error.code = "INVALID_API_RESPONSE";
      error.response = response;
      throw error;
    }

    if (canUseCache) {
      if (getCache.size > 120) getCache.clear();
      getCache.set(cacheKey, { data, expiresAt: Date.now() + GET_CACHE_TTL_MS });
    }

    return data;
  };

  if (canUseCache) {
    const promise = execute().finally(() => {
      inFlightGets.delete(cacheKey);
    });
    inFlightGets.set(cacheKey, promise);
    return promise;
  }

  return execute();
};
