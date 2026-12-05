import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bannerIconDataUri } from '@/server/banner/iconDataUri';
import { createDb, type Db } from '@/server/db/client';
import { setProjectIcon } from '@/server/projects/icons';
import { createProjectGroup } from '@/server/projects/repository';

const PNG_HEAD = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);

/** PNG 머리만 있고 내용이 없는 깨진 이미지. */
function brokenPng(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  bytes.set(PNG_HEAD);
  return bytes;
}

async function realPng(width: number, height: number): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: '#2f7bff' } })
    .png()
    .toBuffer();
}

/** 머리는 정상이지만 IDAT에서 `kept`바이트만 남기고 잘린 PNG. */
async function truncatedPng(channels: 3 | 4, side = 120, kept = 200): Promise<Buffer> {
  const png = await sharp(randomBytes(side * side * channels), { raw: { width: side, height: side, channels } })
    .png()
    .toBuffer();
  return png.subarray(0, png.indexOf('IDAT') + 4 + kept);
}

function decode(uri: string): Buffer {
  return Buffer.from(uri.split(',')[1], 'base64');
}

describe('배너 대표 이미지', () => {
  let db: Db;

  beforeEach(() => {
    db = createDb(':memory:');
  });

  // 캐시는 모듈 전체에서 공유하므로 테스트마다 다른 슬러그를 쓴다.
  function upload(slug: string, bytes: Uint8Array): string {
    createProjectGroup(db, { name: slug, slug, folders: [slug] });
    return setProjectIcon(db, slug, bytes).iconUpdatedAt!;
  }

  it('대표 이미지를 96px PNG data 주소로 줄인다', async () => {
    const updatedAt = upload('resize', await realPng(300, 200));
    const icon = await bannerIconDataUri(db, 'resize', updatedAt);
    expect(icon!.verified).toBe(true);
    const uri = icon!.href;
    expect(uri).toMatch(/^data:image\/png;base64,/);
    const meta = await sharp(decode(uri)).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(['png', 96, 96]);
  });

  it('JPEG의 EXIF 방향을 반영해 자른다', async () => {
    // 왼쪽이 빨강, 오른쪽이 파랑인 그림에 "시계 방향 90도" 표시를 붙이면 위가 빨강이 된다.
    const blue = await sharp({ create: { width: 100, height: 100, channels: 3, background: '#0000ff' } }).png().toBuffer();
    const jpeg = await sharp({ create: { width: 200, height: 100, channels: 3, background: '#ff0000' } })
      .composite([{ input: blue, left: 100, top: 0 }])
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const icon = await bannerIconDataUri(db, 'rotated', upload('rotated', jpeg));
    const { data, info } = await sharp(decode(icon!.href)).raw().toBuffer({ resolveWithObject: true });
    const pixel = (x: number, y: number) => Array.from(data.subarray((y * info.width + x) * info.channels).subarray(0, 3));
    expect(pixel(48, 8)[0]).toBeGreaterThan(200);
    expect(pixel(48, 88)[2]).toBeGreaterThan(200);
  });

  it('이미지가 없으면 null이다', async () => {
    createProjectGroup(db, { name: 'none', slug: 'none', folders: ['none'] });
    expect(await bannerIconDataUri(db, 'none', null)).toBeNull();
    expect(await bannerIconDataUri(db, 'none', '2026-12-05T00:00:00.000Z')).toBeNull();
    expect(await bannerIconDataUri(db, 'missing', '2026-12-05T00:00:00.000Z')).toBeNull();
  });

  it('처리할 수 없는 큰 이미지는 null, 작은 이미지는 확인되지 않은 원본을 쓴다', async () => {
    expect(await bannerIconDataUri(db, 'huge', upload('huge', brokenPng(200 * 1024)))).toBeNull();
    const small = brokenPng(1024);
    const icon = await bannerIconDataUri(db, 'small', upload('small', small));
    expect(icon!.verified).toBe(false);
    expect(icon!.href).toMatch(/^data:image\/png;base64,/);
    expect(new Uint8Array(decode(icon!.href))).toEqual(small);
  });

  it('끝이 조금 잘린 큰 JPEG도 줄이지만 확인되지 않은 이미지로 돌려준다', async () => {
    const jpeg = await sharp({
      create: { width: 500, height: 500, channels: 3, background: '#000000', noise: { type: 'gaussian', mean: 128, sigma: 60 } }
    })
      .jpeg({ quality: 90 })
      .toBuffer();
    const cut = jpeg.subarray(0, jpeg.length - 2_000);
    expect(cut.length).toBeGreaterThan(131_072);
    expect(jpeg.length).toBeLessThanOrEqual(512 * 1024);
    const icon = await bannerIconDataUri(db, 'truncated', upload('truncated', cut));
    expect(icon!.verified).toBe(false);
    expect(icon!.href).toMatch(/^data:image\/png;base64,/);
    const meta = await sharp(decode(icon!.href)).metadata();
    expect([meta.width, meta.height]).toEqual([96, 96]);
  });

  it.each([
    ['RGB', 3],
    ['RGBA', 4]
  ] as const)('IDAT에서 잘린 %s PNG는 관용 모드로 줄이지 않고 확인되지 않은 원본을 쓴다', async (label, channels) => {
    const cut = await truncatedPng(channels);
    const slug = `cut-${label.toLowerCase()}`;
    const icon = await bannerIconDataUri(db, slug, upload(slug, cut));
    expect(icon!.verified).toBe(false);
    expect(decode(icon!.href).equals(cut)).toBe(true);
  });

  it('IDAT에서 잘렸고 원본 한도를 넘는 PNG는 null이다', async () => {
    const cut = await truncatedPng(3, 300, 150_000);
    expect(cut.length).toBeGreaterThan(131_072);
    expect(await bannerIconDataUri(db, 'cut-big', upload('cut-big', cut))).toBeNull();
  });

  it('원본을 그대로 쓰는 한도는 131,072바이트다', async () => {
    expect(await bannerIconDataUri(db, 'limit', upload('limit', brokenPng(131_072)))).not.toBeNull();
    expect(await bannerIconDataUri(db, 'over', upload('over', brokenPng(131_073)))).toBeNull();
  });

  it('같은 이미지는 캐시에서 돌려준다', async () => {
    const good = upload('cached', await realPng(10, 10));
    const bad = upload('cached-null', brokenPng(200 * 1024));
    const first = await bannerIconDataUri(db, 'cached', good);
    await bannerIconDataUri(db, 'cached-null', bad);
    const prepare = vi.spyOn(db, 'prepare');
    expect(await bannerIconDataUri(db, 'cached', good)).toBe(first);
    expect(await bannerIconDataUri(db, 'cached-null', bad)).toBeNull();
    expect(prepare).not.toHaveBeenCalled();
    // 이미지가 바뀌면 키가 달라져 다시 읽는다.
    await bannerIconDataUri(db, 'cached', `${good}-next`);
    expect(prepare).toHaveBeenCalled();
  });

  it('캐시는 50개까지이고 가장 오래 쓰지 않은 것부터 버린다', async () => {
    const read = (key: number) => bannerIconDataUri(db, 'lru', `v${key}`);
    for (let key = 0; key < 50; key += 1) await read(key);
    await read(0); // 0을 다시 써서 가장 오래된 것은 1이 된다.
    await read(50);
    const prepare = vi.spyOn(db, 'prepare');
    await read(0);
    expect(prepare).not.toHaveBeenCalled();
    await read(1);
    expect(prepare).toHaveBeenCalled();
  });
});
