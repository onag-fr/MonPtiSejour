/**
 * Accès aux conteneurs Blob (DATA_MODEL.md) : conteneur privé `assets` du compte métier (logo,
 * V0.3.5.0) et conteneur privé `backups` du compte de sauvegarde (V0.3.6.0, BACKUP_RESTORE.md).
 * Deux implémentations de comportement identique (contrat commun) : mémoire (tests unitaires) et
 * Azure Blob Storage (Azurite en local, identité managée en production).
 */
import { ManagedIdentityCredential } from '@azure/identity';
import { BlobServiceClient, type ContainerClient } from '@azure/storage-blob';
import type { StorageConfig } from '../config';

export type StoredBlob = { data: Buffer; contentType: string };
/** Métadonnées d'un blob (clés en minuscules, valeurs ASCII). */
export type BlobMetadata = Record<string, string>;
export type BlobInfo = { name: string; size: number; metadata: BlobMetadata };

export interface BlobStore {
  /** Crée le conteneur privé s'il n'existe pas (idempotent). */
  ensureContainer(): Promise<void>;
  /** Écrit ou remplace un blob. */
  put(name: string, data: Buffer, contentType: string): Promise<void>;
  /** Blob et son type ; null s'il n'existe pas. */
  get(name: string): Promise<StoredBlob | null>;
  /** Supprime un blob ; sans effet s'il n'existe pas. */
  delete(name: string): Promise<void>;
  /** Crée un blob seulement s'il n'existe pas (V0.3.6.0) ; false s'il existait déjà. */
  create(name: string, data: Buffer, contentType: string, metadata: BlobMetadata): Promise<boolean>;
  /** Blobs dont le nom commence par le préfixe, avec leur taille et leurs métadonnées. */
  list(prefix: string): Promise<BlobInfo[]>;
}

export const ASSETS_CONTAINER = 'assets';
export const BACKUPS_CONTAINER = 'backups';

/** Nom du conteneur (préfixe d'isolation des tests et du développement, minuscules). */
export const containerName = (
  storage: Exclude<StorageConfig, { kind: 'memory' }>,
  base: string = ASSETS_CONTAINER,
) => (storage.tablePrefix + base).toLowerCase();

type MemoryBlob = StoredBlob & { metadata: BlobMetadata };

export class MemoryBlobStore implements BlobStore {
  private readonly blobs = new Map<string, MemoryBlob>();

  async ensureContainer() {}

  async put(name: string, data: Buffer, contentType: string) {
    this.blobs.set(name, { data: Buffer.from(data), contentType, metadata: {} });
  }

  async create(name: string, data: Buffer, contentType: string, metadata: BlobMetadata) {
    if (this.blobs.has(name)) return false;
    this.blobs.set(name, { data: Buffer.from(data), contentType, metadata: { ...metadata } });
    return true;
  }

  async list(prefix: string) {
    return [...this.blobs.entries()]
      .filter(([name]) => name.startsWith(prefix))
      .map(([name, b]) => ({ name, size: b.data.length, metadata: { ...b.metadata } }))
      .sort((a, b) => a.name.localeCompare(b.name));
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

/**
 * Conteneur Azure : Azurite en local, identité managée en production (aucune clé). Le conteneur
 * des sauvegardes est dans le compte de sauvegarde (AB11) ; en local, dans le même Azurite.
 */
export function createContainerClient(
  storage: Exclude<StorageConfig, { kind: 'memory' }>,
  base: typeof ASSETS_CONTAINER | typeof BACKUPS_CONTAINER = ASSETS_CONTAINER,
): ContainerClient {
  const account =
    storage.kind === 'azure'
      ? base === BACKUPS_CONTAINER
        ? storage.backupAccount
        : storage.dataAccount
      : '';
  const service =
    storage.kind === 'azurite'
      ? BlobServiceClient.fromConnectionString('UseDevelopmentStorage=true')
      : new BlobServiceClient(
          `https://${account}.blob.core.windows.net`,
          new ManagedIdentityCredential({ clientId: storage.managedIdentityClientId }),
        );
  return service.getContainerClient(containerName(storage, base));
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

  async create(name: string, data: Buffer, contentType: string, metadata: BlobMetadata) {
    try {
      await this.container.getBlockBlobClient(name).uploadData(data, {
        blobHTTPHeaders: { blobContentType: contentType },
        metadata,
        conditions: { ifNoneMatch: '*' },
      });
      return true;
    } catch (err) {
      if (statusOf(err) === 409) return false;
      throw err;
    }
  }

  async list(prefix: string) {
    const out: BlobInfo[] = [];
    for await (const b of this.container.listBlobsFlat({ prefix, includeMetadata: true }))
      out.push({ name: b.name, size: b.properties.contentLength ?? 0, metadata: b.metadata ?? {} });
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }
}
