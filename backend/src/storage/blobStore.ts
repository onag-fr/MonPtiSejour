/**
 * Accès au conteneur Blob des fichiers de l'application (V0.3.5.0, DATA_MODEL.md : conteneur privé
 * `assets`, logo). Deux implémentations de comportement identique (contrat commun) : mémoire
 * (tests unitaires) et Azure Blob Storage (Azurite en local, identité managée en production).
 */
import { ManagedIdentityCredential } from '@azure/identity';
import { BlobServiceClient, type ContainerClient } from '@azure/storage-blob';
import type { StorageConfig } from '../config';

export type StoredBlob = { data: Buffer; contentType: string };

export interface BlobStore {
  /** Crée le conteneur privé s'il n'existe pas (idempotent). */
  ensureContainer(): Promise<void>;
  /** Écrit ou remplace un blob. */
  put(name: string, data: Buffer, contentType: string): Promise<void>;
  /** Blob et son type ; null s'il n'existe pas. */
  get(name: string): Promise<StoredBlob | null>;
  /** Supprime un blob ; sans effet s'il n'existe pas. */
  delete(name: string): Promise<void>;
}

export const ASSETS_CONTAINER = 'assets';

/** Nom du conteneur (préfixe d'isolation des tests et du développement, minuscules). */
export const containerName = (storage: Exclude<StorageConfig, { kind: 'memory' }>) =>
  (storage.tablePrefix + ASSETS_CONTAINER).toLowerCase();

export class MemoryBlobStore implements BlobStore {
  private readonly blobs = new Map<string, StoredBlob>();

  async ensureContainer() {}

  async put(name: string, data: Buffer, contentType: string) {
    this.blobs.set(name, { data: Buffer.from(data), contentType });
  }

  async get(name: string) {
    const b = this.blobs.get(name);
    return b ? { data: Buffer.from(b.data), contentType: b.contentType } : null;
  }

  async delete(name: string) {
    this.blobs.delete(name);
  }

  /** Noms des blobs (tests). */
  names() {
    return [...this.blobs.keys()].sort();
  }
}

/** Conteneur Azure : Azurite en local, identité managée en production (aucune clé). */
export function createContainerClient(
  storage: Exclude<StorageConfig, { kind: 'memory' }>,
): ContainerClient {
  const service =
    storage.kind === 'azurite'
      ? BlobServiceClient.fromConnectionString('UseDevelopmentStorage=true')
      : new BlobServiceClient(
          `https://${storage.dataAccount}.blob.core.windows.net`,
          new ManagedIdentityCredential({ clientId: storage.managedIdentityClientId }),
        );
  return service.getContainerClient(containerName(storage));
}

const statusOf = (err: unknown) =>
  typeof err === 'object' && err !== null && 'statusCode' in err
    ? (err as { statusCode?: number }).statusCode
    : undefined;

export class AzureBlobStore implements BlobStore {
  constructor(private readonly container: ContainerClient) {}

  async ensureContainer() {
    // Conteneur privé : aucun accès anonyme (DATA_MODEL.md).
    await this.container.createIfNotExists();
  }

  async put(name: string, data: Buffer, contentType: string) {
    await this.container
      .getBlockBlobClient(name)
      .uploadData(data, { blobHTTPHeaders: { blobContentType: contentType } });
  }

  async get(name: string) {
    const blob = this.container.getBlockBlobClient(name);
    try {
      const [properties, data] = await Promise.all([blob.getProperties(), blob.downloadToBuffer()]);
      return { data, contentType: properties.contentType ?? 'application/octet-stream' };
    } catch (err) {
      if (statusOf(err) === 404) return null;
      throw err;
    }
  }

  async delete(name: string) {
    await this.container.getBlockBlobClient(name).deleteIfExists();
  }
}
