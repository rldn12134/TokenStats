import type { Db } from '../db/client';
import { getProjectIcon } from '../projects/icons';

/** 배너에 보이는 크기(최대 44px)의 두 배가 넘는 한 변 길이. */
const ICON_SIZE = 96;
/** 줄이지 못한 원본을 배너에 그대로 넣을 수 있는 최대 크기. */
const MAX_RAW_BYTES = 131_072;
const CACHE_LIMIT = 50;

/** 삽입 순서를 사용 순서로 쓴다. 맨 앞이 가장 오래 쓰지 않은 항목이다. */
const cache = new Map<string, string | null>();

function dataUri(mime: string, bytes: Buffer): string {
  return `data:${mime};base64,${bytes.toString('base64')}`;
}

async function buildDataUri(db: Db, slug: string): Promise<string | null> {
  const icon = getProjectIcon(db, slug);
  if (!icon) return null;
  try {
    // sharp를 불러오지 못하는 환경에서도 배너와 다른 API는 동작해야 하므로 여기에서 불러온다.
    const { default: sharp } = await import('sharp');
    // 사이트의 <img>에는 보이는 조금 깨진 이미지(끝이 잘린 JPEG 등)도 줄인다.
    const png = await sharp(icon.data, { failOn: 'none' })
      .rotate() // 사이트의 <img>처럼 EXIF 방향을 따른다.
      .resize(ICON_SIZE, ICON_SIZE, { fit: 'cover' })
      .png()
      .toBuffer();
    return dataUri('image/png', png);
  } catch (error) {
    console.error(`[tokenstats] 배너용 대표 이미지를 줄이지 못했습니다 (${slug})`, error);
    return icon.data.length <= MAX_RAW_BYTES ? dataUri(icon.mime, icon.data) : null;
  }
}

/** 배너 SVG에 넣을 대표 이미지의 data: 주소. 이미지가 없거나 쓸 수 없으면 null. */
export async function bannerIconDataUri(db: Db, slug: string, iconUpdatedAt: string | null): Promise<string | null> {
  if (!iconUpdatedAt) return null;
  const key = `${slug}\0${iconUpdatedAt}`;
  const cached = cache.get(key);
  const uri = cached !== undefined ? cached : await buildDataUri(db, slug);
  cache.delete(key);
  cache.set(key, uri);
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!);
  return uri;
}
