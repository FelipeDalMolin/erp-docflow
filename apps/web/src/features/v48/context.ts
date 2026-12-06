import { createContext, useContext } from "react";
import type { Session, State } from "./api";
export type Context = {
  company: string;
  state: State;
  session: Session;
  reload: () => Promise<void>;
  notify: (message: string) => void;
  navigate: (path: string) => void;
};
export const AppContext = createContext<Context | null>(null);
export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error("Contexto indisponível");
  return value;
}
