import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface AssetStorageProvider {
  saveBase64Asset(params: {
    mimeType: string;
    base64Data: string;
    originalName: string;
    ownerId: string;
  }): Promise<{ id: string; url: string; mimeType: string; sizeBytes: number }>;
  resolveAssetPath(filename: string): string | null;
}

const ALLOWED_IMAGE_MIMES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

const MAX_ASSET_BYTES = 4 * 1024 * 1024; // 4MB

const isVercel = Boolean(process.env.VERCEL);
const DEFAULT_UPLOADS_DIR = isVercel
  ? path.resolve('/tmp', '.uploads')
  : path.resolve(process.cwd(), '.uploads');

export class LocalDiskAssetStorage implements AssetStorageProvider {
  private readonly baseDir: string;

  constructor(baseDir = DEFAULT_UPLOADS_DIR) {
    this.baseDir = baseDir;
    try {
      if (!fs.existsSync(this.baseDir)) {
        fs.mkdirSync(this.baseDir, { recursive: true });
      }
    } catch {
      // Allow lazy creation in serverless environment
    }
  }

  async saveBase64Asset(params: {
    mimeType: string;
    base64Data: string;
    originalName: string;
    ownerId: string;
  }) {
    const ext = ALLOWED_IMAGE_MIMES[params.mimeType];
    if (!ext) {
      throw new Error('Unsupported file type. Allowed: PNG, JPEG, WEBP.');
    }

    const cleanBase64 = params.base64Data.replace(/^data:[^;]+;base64,/, '');
    const buf = Buffer.from(cleanBase64, 'base64');
    if (buf.length === 0 || buf.length > MAX_ASSET_BYTES) {
      throw new Error('File size must be between 1 byte and 4 MB.');
    }

    const id = `${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
    const safeFilename = `${id}.${ext}`;
    const targetPath = path.resolve(this.baseDir, safeFilename);
    if (!targetPath.startsWith(this.baseDir + path.sep)) {
      throw new Error('Invalid asset path.');
    }

    await fs.promises.writeFile(targetPath, buf);
    return {
      id,
      url: `/api/v1/assets/${safeFilename}`,
      mimeType: params.mimeType,
      sizeBytes: buf.length,
    };
  }

  resolveAssetPath(filename: string): string | null {
    if (!/^[a-zA-Z0-9_.-]+\.(png|jpg|webp)$/.test(filename)) {
      return null;
    }
    const resolved = path.resolve(this.baseDir, filename);
    if (!resolved.startsWith(this.baseDir + path.sep)) {
      return null;
    }
    if (!fs.existsSync(resolved)) {
      return null;
    }
    return resolved;
  }
}

export const assetStorage = new LocalDiskAssetStorage();
