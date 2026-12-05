import type { Db } from '../db/client';
import { getProjectIcon } from '../projects/icons';

/** 배너에 보이는 크기(최대 44px)의 두 배가 넘는 한 변 길이. */
const ICON_SIZE = 96;
/** 줄이지 못한 원본을 배너에 그대로 넣을 수 있는 최대 크기. */
const MAX_RAW_BYTES = 131_072;
const CACHE_LIMIT = 50;

/** 삽입 순서를 사용 순서로 쓴다. 맨 앞이 가장 오래 쓰지 않은 항목이다. */
const cache = new Map<string, BannerIcon | null>();

export interface BannerIcon {
  /** 배너에 넣을 data: 주소. */
  href: string;
  /**
   * sharp가 기본 검사를 통과해 줄였는지 여부. false면 관용 모드로 줄인 JPEG이거나 원본을 그대로 담은 것이라
   * 비어 보이거나 그려지지 않을 수 있다.
   */
  verified: boolean;
}

function dataUri(mime: string, bytes: Buffer): string {
  return `data:${mime};base64,${bytes.toString('base64')}`;
}

async function shrink(data: Buffer, options?: { failOn: 'none' }): Promise<string> {
  // sharp를 불러오지 못하는 환경에서도 배너와 다른 API는 동작해야 하므로 여기에서 불러온다.
  const { default: sharp } = await import('sharp');
  const png = await sharp(data, options)
    .rotate() // 사이트의 <img>처럼 EXIF 방향을 따른다.
    .resize(ICON_SIZE, ICON_SIZE, { fit: 'cover' })
    .png()
    .toBuffer();
  return dataUri('image/png', png);
}

async function buildIcon(db: Db, slug: string): Promise<BannerIcon | null> {
  const icon = getProjectIcon(db, slug);
  if (!icon) return null;
  try {
    return { href: await shrink(icon.data), verified: true };
  } catch (error) {
    console.error(`[tokenstats] 배너용 대표 이미지를 기본 검사로 줄이지 못했습니다 (${slug})`, error);
  }
  // 사이트의 <img>에는 보이는 조금 깨진 JPEG(끝이 잘린 파일 등)는 관용 모드로 다시 줄인다. 다른 형식은
  // 심하게 깨져도 오류 없이 투명하거나 검은 그림이 나와 원본보다 못하므로 쓰지 않는다.
  if (icon.mime === 'image/jpeg') {
    try {
      return { href: await shrink(icon.data, { failOn: 'none' }), verified: false };
    } catch (error) {
      console.error(`[tokenstats] 배너용 대표 이미지를 관용 모드로도 줄이지 못했습니다 (${slug})`, error);
    }
  }
  return icon.data.length <= MAX_RAW_BYTES ? { href: dataUri(icon.mime, icon.data), verified: false } : null;
}

/** 배너 SVG에 넣을 대표 이미지. 이미지가 없거나 쓸 수 없으면 null. */
export async function bannerIconDataUri(db: Db, slug: string, iconUpdatedAt: string | null): Promise<BannerIcon | null> {
  if (!iconUpdatedAt) return null;
  const key = `${slug}\0${iconUpdatedAt}`;
  const cached = cache.get(key);
  const icon = cached !== undefined ? cached : await buildIcon(db, slug);
  cache.delete(key);
  cache.set(key, icon);
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!);
  return icon;
}
