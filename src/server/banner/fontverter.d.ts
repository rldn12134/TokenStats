// 패키지에 들어 있는 타입 선언은 모듈로 내보내지 않아 가져올 수 없으므로 쓰는 부분만 다시 선언한다.
declare module 'fontverter' {
  type Format = 'truetype' | 'sfnt' | 'woff' | 'woff2';

  const fontverter: {
    convert(buf: Buffer, toFormat: Format, fromFormat?: Format): Promise<Buffer>;
  };
  export default fontverter;
}
