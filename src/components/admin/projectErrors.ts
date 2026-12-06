export type ProjectErrorField = 'name' | 'slug' | 'folders' | 'form';

/** 서버 오류 코드가 가리키는 입력칸. 어느 칸도 아니면 `form`. */
export function fieldForError(code: string | undefined): ProjectErrorField {
  switch (code) {
    case 'invalid_name':
      return 'name';
    case 'invalid_slug':
    case 'slug_taken':
      return 'slug';
    case 'no_folders':
    case 'would_empty':
      return 'folders';
    default:
      return 'form';
  }
}
