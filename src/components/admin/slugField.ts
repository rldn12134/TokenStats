import { isValidSlug, slugify } from '@/shared/projectKey';

export type SlugFieldState = {
  /** 실제로 보낼 주소. 직접 입력이 없으면 이름에서 만든 값. */
  effective: string;
  /** 입력칸을 열어 둬야 하는지. 직접 입력 중이거나 이름에서 주소를 만들 수 없을 때. */
  open: boolean;
  /** 이름만으로는 주소를 만들 수 없어 직접 입력이 필요한 상태. */
  needsAddress: boolean;
  /** 주소가 올바른지. 아니면 만들기를 막는다. */
  valid: boolean;
};

/** 이름(예: 한글만)에서 주소를 만들 수 없으면 직접 입력을 요구한다. customSlug가 null이면 아직 직접 입력하지 않은 것. */
export function slugFieldState(name: string, customSlug: string | null): SlugFieldState {
  const auto = slugify(name);
  const typed = customSlug?.trim() ?? '';
  const effective = typed || auto;
  // 이름이 비어 있을 때는 아직 입력 전이므로 직접 입력을 요구하지 않는다.
  const needsAddress = typed === '' && auto === '' && name.trim() !== '';
  return { effective, open: customSlug !== null || needsAddress, needsAddress, valid: isValidSlug(effective) };
}
