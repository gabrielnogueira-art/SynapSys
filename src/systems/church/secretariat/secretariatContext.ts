import { createContext } from "react";
import type { ChurchSecretariatContextValue } from "./useChurchSecretariatStore";

/**
 * Fica em módulo próprio, sem dependências de execução: assim uma atualização a quente
 * do store não cria um contexto novo, o que separaria o Provider já montado das telas.
 */
export const ChurchSecretariatContext = createContext<ChurchSecretariatContextValue | null>(null);
