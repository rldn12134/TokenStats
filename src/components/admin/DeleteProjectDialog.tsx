'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { deleteConfirmMatches } from './edit/generalForm';

interface DeleteTarget {
  slug: string;
  name: string;
}

function DeleteForm({ project, onConfirm }: { project: DeleteTarget; onConfirm: (project: DeleteTarget) => void }) {
  const [input, setInput] = useState('');
  const matches = deleteConfirmMatches(input, project.name);

  return (
    <form
      data-slot="delete-project-form"
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (matches) onConfirm(project);
      }}
    >
      <DialogHeader>
        <DialogTitle>“{project.name}” 삭제</DialogTitle>
        <DialogDescription>사용 기록은 남고 폴더 연결만 사라집니다. 계속하려면 프로젝트 이름을 입력하세요.</DialogDescription>
      </DialogHeader>
      <Input
        value={input}
        onChange={(event) => setInput(event.target.value)}
        placeholder={project.name}
        aria-label="프로젝트 이름 확인"
        autoComplete="off"
      />
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            취소
          </Button>
        </DialogClose>
        <Button type="submit" variant="destructive" disabled={!matches}>
          삭제
        </Button>
      </DialogFooter>
    </form>
  );
}

/** 프로젝트 삭제 확인 대화상자. `project`가 있으면 열리고, 그 이름을 입력해야 삭제할 수 있다. */
export function DeleteProjectDialog({
  project,
  onOpenChange,
  onConfirm
}: {
  project: DeleteTarget | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: (project: DeleteTarget) => void;
}) {
  // 닫히는 동안에도 내용이 남도록 마지막으로 열었던 프로젝트를 기억한다.
  const [shown, setShown] = useState(project);
  if (project && (project.slug !== shown?.slug || project.name !== shown.name)) setShown(project);

  return (
    <Dialog open={project !== null} onOpenChange={onOpenChange}>
      <DialogContent>{shown && <DeleteForm key={shown.slug} project={shown} onConfirm={onConfirm} />}</DialogContent>
    </Dialog>
  );
}
