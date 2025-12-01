import type { VercelRequest } from '@vercel/node';
import { Readable } from 'stream';

export interface ParsedFormData {
  fields: Record<string, string>;
  files: Record<string, { buffer: Buffer; filename?: string; mimetype?: string }>;
}

/**
 * Parse multipart/form-data from Vercel request
 * This is a simplified parser - for production, consider using busboy or formidable
 */
export async function parseMultipartFormData(req: VercelRequest): Promise<ParsedFormData> {
  const contentType = req.headers['content-type'] || '';
  
  if (!contentType.includes('multipart/form-data')) {
    throw new Error('Content-Type must be multipart/form-data');
  }

  const boundary = contentType.split('boundary=')[1];
  if (!boundary) {
    throw new Error('No boundary found in Content-Type header');
  }

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const result: ParsedFormData = {
      fields: {},
      files: {},
    };

    req.on('data', (chunk: Buffer) => {
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const data = Buffer.concat(chunks);
        const parts = data.toString('binary').split(`--${boundary}`);

        for (const part of parts) {
          if (!part.trim() || part.includes('--')) continue;

          const headerMatch = part.match(/Content-Disposition: form-data; name="([^"]+)"(?:; filename="([^"]+)")?/);
          if (!headerMatch) continue;

          const fieldName = headerMatch[1];
          const filename = headerMatch[2];

          const contentMatch = part.match(/\r\n\r\n([\s\S]*)/);
          if (!contentMatch) continue;

          const content = contentMatch[1].replace(/\r\n--$/, '');

          if (filename) {
            // It's a file
            const contentTypeMatch = part.match(/Content-Type: ([^\r\n]+)/);
            result.files[fieldName] = {
              buffer: Buffer.from(content, 'binary'),
              filename,
              mimetype: contentTypeMatch ? contentTypeMatch[1].trim() : undefined,
            };
          } else {
            // It's a field
            result.fields[fieldName] = content.trim();
          }
        }

        resolve(result);
      } catch (error) {
        reject(error);
      }
    });

    req.on('error', reject);
  });
}

