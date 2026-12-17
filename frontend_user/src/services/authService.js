import { browserSupportsWebAuthn, startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { apiFetch, clearAuthToken, saveAuthToken } from "./api";

// Security hardening: never persist 30-day 2FA bypass tokens in browser storage.
// Proactively remove any legacy key left over from earlier sessions.
const LEGACY_TRUSTED_DEVICE_KEY = "smartCommunityTrustedDevice";
const clearLegacyTrustedDevice = () => {
  try {
    window.localStorage.removeItem(LEGACY_TRUSTED_DEVICE_KEY);
  } catch {
    // Ignore storage access errors.
  }
};

// A random id for this browser, so the server can email the owner when an
// account signs in from a browser it has not seen before.
const DEVICE_ID_KEY = "smartCommunityDeviceId";
const deviceId = () => {
  try {
    let id = window.localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = window.crypto.randomUUID();
      window.localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  } catch {
    return undefined;
  }
};

const saveSession = (response, rememberMe = true) => {
  if (response.token) saveAuthToken(response.token, rememberMe);
  return response;
};

const wait = (milliseconds) =>
  new Promise((resolve) => window.setTimeout(resolve, milliseconds));

export const loginRequest = async ({ email, password, rememberMe = true }) => {
  clearLegacyTrustedDevice();
  const retryDelays = [0, 1500, 3000];
  let lastError;

  for (const delay of retryDelays) {
    if (delay) await wait(delay);
    try {
      const response = await apiFetch("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password, rememberMe, deviceId: deviceId() }),
      });
      return saveSession(response, rememberMe);
    } catch (error) {
      lastError = error;
      const isTemporaryServerError = [502, 503, 504].includes(
        error.response?.status,
      );
      if (error.code !== "NETWORK_ERROR" && !isTemporaryServerError) {
        throw error;
      }
    }
  }

  throw lastError;
};

export const googleLoginRequest = async ({ credential, rememberMe = true, role }) => {
  clearLegacyTrustedDevice();
  return saveSession(
    await apiFetch("/auth/google", {
      method: "POST",
      body: JSON.stringify({
        credential,
        rememberMe,
        ...(role ? { role } : {}),
        deviceId: deviceId(),
      }),
    }),
    rememberMe,
  );
};

// Second step of a sign-in for accounts with two-factor authentication.
export const verifyTwoFactorRequest = async ({ challengeToken, code, recoveryCode, rememberMe }) => {
  clearLegacyTrustedDevice();
  const response = await apiFetch("/auth/2fa/verify", {
    method: "POST",
    body: JSON.stringify({ challengeToken, code, recoveryCode, deviceId: deviceId() }),
  });
  const persist = Boolean(response.rememberMe ?? rememberMe ?? true);
  return saveSession(response, persist);
};

// Second step for Super Admin 1-Tap Telegram approval.
export const pollTelegramApprovalRequest = async ({ approvalToken }) => {
  clearLegacyTrustedDevice();
  const response = await apiFetch("/auth/telegram-approval/poll", {
    method: "POST",
    body: JSON.stringify({ approvalToken, deviceId: deviceId() }),
  });
  if (response?.status === "approved") {
    return saveSession(response, Boolean(response.rememberMe ?? true));
  }
  return response;
};

// Passkeys: the browser and phone handle the fingerprint/face prompt.
export const passkeysSupported = () => browserSupportsWebAuthn();

export const passkeyLoginRequest = async ({ rememberMe = true } = {}) => {
  const { options, token } = await apiFetch("/auth/passkeys/login/options", {
    method: "POST",
    body: JSON.stringify({ rememberMe }),
  });
  const response = await startAuthentication({ optionsJSON: options });
  const result = await apiFetch("/auth/passkeys/login/verify", {
    method: "POST",
    body: JSON.stringify({ token, response, deviceId: deviceId() }),
  });
  return saveSession(result, result.rememberMe ?? rememberMe);
};

export const listPasskeysRequest = () => apiFetch("/auth/passkeys");
export const addPasskeyRequest = async (name) => {
  const { options, token } = await apiFetch("/auth/passkeys/register/options", { method: "POST", body: "{}" });
  const response = await startRegistration({ optionsJSON: options });
  return apiFetch("/auth/passkeys/register/verify", {
    method: "POST",
    body: JSON.stringify({ token, response, name }),
  });
};
export const removePasskeyRequest = (id) => apiFetch(`/auth/passkeys/${id}`, { method: "DELETE" });

export const twoFactorStatusRequest = () => apiFetch("/auth/2fa/status");
export const twoFactorSetupRequest = () => apiFetch("/auth/2fa/setup", { method: "POST", body: "{}" });
export const twoFactorEnableRequest = (code) =>
  apiFetch("/auth/2fa/enable", { method: "POST", body: JSON.stringify({ code }) });
export const twoFactorDisableRequest = ({ password, code, recoveryCode }) =>
  apiFetch("/auth/2fa/disable", { method: "POST", body: JSON.stringify({ password, code, recoveryCode }) });
export const twoFactorRecoveryCodesRequest = (code) =>
  apiFetch("/auth/2fa/recovery-codes", { method: "POST", body: JSON.stringify({ code }) });

export const registerRequest = async (payload) => {
  const response = await apiFetch("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return saveSession(response, true);
};

export const verifyEmailRequest = (token) =>
  apiFetch("/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ token }),
  });

export const resendVerificationRequest = (email) =>
  apiFetch("/auth/resend-verification", {
    method: "POST",
    body: JSON.stringify({ email }),
  });

export const forgotPasswordRequest = (email) =>
  apiFetch("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });

export const resetPasswordRequest = (token, password) =>
  apiFetch("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });

export const fetchCurrentUser = async () => apiFetch("/auth/me");

export const updateProfileRequest = async (updates) =>
  apiFetch("/auth/me", {
    method: "PATCH",
    body: JSON.stringify(updates),
  });

export const logoutRequest = () => {
  clearLegacyTrustedDevice();
  return clearAuthToken();
};
