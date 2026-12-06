import type { Db } from '../db/client';
import { MAX_ICON_BYTES, type IconMime } from '@/shared/projectIcon';
import type { ProjectGroupInfo } from '@/shared/types';
import { RepositoryError, getProjectGroup } from './repository';

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];
const RIFF_SIGNATURE = [0x52, 0x49, 0x46, 0x46];
const WEBP_SIGNATURE = [0x57, 0x45, 0x42, 0x50];

function matches(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  return signature.every((value, index) => bytes[offset + index] === value);
}

/** 파일 앞부분 바이트(매직 넘버)로 이미지 형식을 판별한다. 받지 않는 형식이면 null. */
export function detectImageMime(bytes: Uint8Array): IconMime | null {
  if (matches(bytes, PNG_SIGNATURE)) return 'image/png';
  if (matches(bytes, JPEG_SIGNATURE)) return 'image/jpeg';
  if (matches(bytes, RIFF_SIGNATURE) && matches(bytes, WEBP_SIGNATURE, 8)) return 'image/webp';
  return null;
}

function requireGroup(db: Db, slug: string): ProjectGroupInfo {
  const group = getProjectGroup(db, slug);
  if (!group) throw new RepositoryError('not_found', '프로젝트를 찾을 수 없습니다');
  return group;
}

export function setProjectIcon(db: Db, slug: string, bytes: Uint8Array, now = new Date().toISOString()): ProjectGroupInfo {
  const group = requireGroup(db, slug);
  if (bytes.byteLength > MAX_ICON_BYTES) {
    throw new RepositoryError('image_too_large', '이미지는 512KB 이하여야 합니다');
  }
  const mime = detectImageMime(bytes);
  if (!mime) throw new RepositoryError('unsupported_image', 'PNG, JPEG, WebP 이미지만 올릴 수 있습니다');
  db.prepare(
    `INSERT INTO project_group_icons (group_id, mime, data, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(group_id) DO UPDATE SET mime = excluded.mime, data = excluded.data, updated_at = excluded.updated_at`
  ).run(group.id, mime, Buffer.from(bytes), now);
  return requireGroup(db, slug);
}

export function deleteProjectIcon(db: Db, slug: string): ProjectGroupInfo {
  const group = requireGroup(db, slug);
  db.prepare('DELETE FROM project_group_icons WHERE group_id = ?').run(group.id);
  return requireGroup(db, slug);
}

export function getProjectIcon(db: Db, slug: string): { mime: IconMime; data: Buffer; updatedAt: string } | null {
  const row = db
    .prepare(
      `SELECT i.mime, i.data, i.updated_at AS updatedAt FROM project_group_icons i
       JOIN project_groups g ON g.id = i.group_id WHERE g.slug = ?`
    )
    .get(slug) as { mime: IconMime; data: Buffer; updatedAt: string } | undefined;
  return row ?? null;
}
