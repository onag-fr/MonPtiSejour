// Types de azurite-process.mjs, importé par les tests d'intégration TypeScript (V0.3.3.0).
import type { ChildProcess, StdioOptions } from 'node:child_process';

export declare const AZURITE_HOST: string;
export declare const AZURITE_TABLE_PORT: number;
export declare const AZURITE_BLOB_PORT: number;
export declare function azuriteListening(timeoutMs?: number): Promise<boolean>;
export declare function rejectPartialAzurite(timeoutMs?: number): Promise<void>;
export declare function startAzurite(options?: {
  location?: string;
  stdio?: StdioOptions;
}): ChildProcess;
export declare function ensureAzurite(): Promise<() => Promise<void>>;
