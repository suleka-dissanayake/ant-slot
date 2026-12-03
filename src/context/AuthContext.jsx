import { createContext, useContext, useState } from "react";
import { api } from "../services/api.js";
const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const login = async (e, p) => setUser(await api.login(e, p));
  const logout = () => { api.logout(); setUser(null); };
  return <Ctx.Provider value={{ user, login, logout }}>{children}</Ctx.Provider>;
}
