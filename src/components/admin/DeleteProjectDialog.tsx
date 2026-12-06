'use client';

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
import type { ProjectGroupInfo } from '@/shared/types';

/** 프로젝트 삭제 확인 대화상자. `project`가 있으면 열린다. */
export function DeleteProjectDialog({
  project,
  onOpenChange,
  onConfirm
}: {
  project: ProjectGroupInfo | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: (project: ProjectGroupInfo) => void;
}) {
  return (
    <Dialog open={project !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>프로젝트 삭제</DialogTitle>
          <DialogDescription>
            {project &&
              `"${project.name}" 프로젝트를 삭제할까요? 사용량 데이터는 유지되고, 폴더는 미지정 상태가 됩니다.`}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              취소
            </Button>
          </DialogClose>
          <Button type="button" variant="destructive" onClick={() => project && onConfirm(project)}>
            삭제
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
