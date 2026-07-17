import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  clearTokens,
  getAccessToken,
  getCurrentUser,
  login as apiLogin,
  logoutRequest,
  signup as apiSignup,
  storeTokens,
} from "../api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setTokenState] = useState(() => getAccessToken());
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadUser = useCallback(async () => {
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await getCurrentUser();
      setUser(me);
    } catch (err) {
      clearTokens();
      setTokenState(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  useEffect(() => {
    function handleExpired() {
      setTokenState(null);
      setUser(null);
    }
    window.addEventListener("auth-expired", handleExpired);
    return () => window.removeEventListener("auth-expired", handleExpired);
  }, []);

  async function login(email, password) {
    const data = await apiLogin({ email, password });
    storeTokens(data);
    setTokenState(data.access_token);
  }

  async function signup(fullName, email, password) {
    await apiSignup({ fullName, email, password });
    await login(email, password);
  }

  async function logout() {
    await logoutRequest(); 
    clearTokens();
    setTokenState(null);
    setUser(null);
  }

  const value = { user, token, loading, login, signup, logout };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
