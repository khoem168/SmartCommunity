import { useCallback, useEffect, useState, createContext, useContext } from "react";
import {
  fetchCurrentUser,
  googleLoginRequest,
  loginRequest,
  verifyTwoFactorRequest,
  pollTelegramApprovalRequest,
  passkeyLoginRequest,
  logoutRequest,
  registerRequest,
  updateProfileRequest,
} from "../services/authService";
import { disconnectSocket, getSocket } from "../services/realtimeService";
import { getAuthToken } from "../services/api";

const context = createContext();
// eslint-disable-next-line react-refresh/only-export-components
export const useGlobleContext = () => useContext(context);

const GlobleContext = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadUser = async () => {
      if (!getAuthToken()) {
        if (active) {
          setUser(null);
          setIsLoading(false);
        }
        return;
      }
      try {
        let response;
        try {
          response = await fetchCurrentUser();
        } catch (firstErr) {
          const status = firstErr?.response?.status;
          const isTransient =
            firstErr?.code === "NETWORK_ERROR" || [502, 503, 504].includes(status);
          if (!isTransient) throw firstErr;
          await new Promise((r) => window.setTimeout(r, 900));
          response = await fetchCurrentUser();
        }
        if (active) setUser(response.user);
      } catch (err) {
        const status = err?.response?.status;
        // Only clear saved auth token when the server explicitly rejects it (401/403).
        // Never wipe a user's session on a brief offline hiccup, 429, or cold-start 5xx.
        if (status === 401) {
          logoutRequest();
          if (active) setUser(null);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    loadUser();

    const handleStorage = (event) => {
      if (event.key !== "smartCommunityToken") return;
      if (!event.newValue) {
        disconnectSocket();
        if (active) setUser(null);
      } else {
        loadUser();
      }
    };
    window.addEventListener("storage", handleStorage);

    return () => {
      active = false;
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    const socket = getSocket();
    socket.emit("join:user", user.id);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const savedTheme =
      typeof window !== "undefined"
        ? window.localStorage.getItem("smartCommunityTheme")
        : null;
    if (savedTheme === "light" || savedTheme === "dark") {
      document.documentElement.dataset.theme = savedTheme;
      return;
    }
    document.documentElement.dataset.theme = user.darkMode ? "dark" : "light";
  }, [user]);

  // Returns the user, or { twoFactorRequired, challengeToken } when the
  // account needs its authenticator code (see completeTwoFactor).
  const loginUser = useCallback(async (credentials) => {
    const response = await loginRequest(credentials);
    if (response.twoFactorRequired || response.telegramApprovalRequired) return response;
    setUser(response.user);
    return response.user;
  }, []);

  const loginWithPasskey = useCallback(async (options) => {
    const response = await passkeyLoginRequest(options);
    setUser(response.user);
    return response.user;
  }, []);

  const completeTwoFactor = useCallback(async (details) => {
    const response = await verifyTwoFactorRequest(details);
    if (response?.telegramApprovalRequired) return response;
    if (response?.user) setUser(response.user);
    return response;
  }, []);

  const pollTelegramApproval = useCallback(async (details) => {
    const response = await pollTelegramApprovalRequest(details);
    if (response?.status === "approved" && response.user) {
      setUser(response.user);
    }
    return response;
  }, []);

  const refreshUser = useCallback(async () => {
    const response = await fetchCurrentUser();
    setUser(response.user);
    return response.user;
  }, []);

  const googleLogin = useCallback(async (credentials) => {
    const response = await googleLoginRequest(credentials);
    if (response.twoFactorRequired || response.telegramApprovalRequired) return response;
    setUser(response.user);
    return response.user;
  }, []);

  const registerUser = useCallback(async (userData) => {
    const response = await registerRequest(userData);
    setUser(response.token ? response.user : null);
    return response;
  }, []);

  const updateUser = useCallback(async (updates) => {
    const response = await updateProfileRequest(updates);
    setUser(response.user);
    return response.user;
  }, []);

  const deleteAccount = useCallback(() => {
    disconnectSocket();
    logoutRequest();
    setUser(null);
  }, []);

  const logout = useCallback(() => {
    disconnectSocket();
    logoutRequest();
    setUser(null);
  }, []);

  return (
    <context.Provider
      value={{
        user,
        isLoading,
        loginUser,
        completeTwoFactor,
        pollTelegramApproval,
        loginWithPasskey,
        googleLogin,
        refreshUser,
        registerUser,
        updateUser,
        deleteAccount,
        logout,
      }}
    >
      {children}
    </context.Provider>
  );
};

export default GlobleContext;
