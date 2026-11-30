import { appendFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { serialize } from './Serializer.js';

export async function openAuditLog(directory) {
  await mkdir(directory, { recursive: true });
  const path = join(directory, 'audit.jsonl');
  return entry => appendFile(path, serialize(entry) + '\n', 'utf8');
}
