// docs/brand/mark-light.svg·mark-dark.svg와 같은 3×3 블록. 행 우선 순서로 [라이트, 다크] 색을 둔다.
const BLOCK_COLORS: ReadonlyArray<readonly [string, string]> = [
  ['#2f7bff', '#3b8bff'],
  ['#1a56d6', '#9cc8ff'],
  ['#2f7bff', '#3b8bff'],
  ['#cfe0ff', '#0c2650'],
  ['#2f7bff', '#3b8bff'],
  ['#cfe0ff', '#0c2650'],
  ['#cfe0ff', '#0c2650'],
  ['#5f9bff', '#1a62d4'],
  ['#cfe0ff', '#0c2650']
];

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" data-slot="brand-mark" aria-hidden="true" focusable="false" className={className}>
      {BLOCK_COLORS.map(([light, dark], index) => (
        <rect
          key={index}
          x={(index % 3) * 34}
          y={Math.floor(index / 3) * 34}
          width="28"
          height="28"
          rx="7"
          // fill 속성은 light-dark()를 받지 않으므로 style로 넣는다.
          style={{ fill: `light-dark(${light}, ${dark})` }}
        />
      ))}
    </svg>
  );
}
