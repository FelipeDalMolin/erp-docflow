export function createWorkspace(root: HTMLElement, initial: Record<string, unknown>, callbacks: {
  navigate: (path: string) => void;
  notify: (message: string) => void;
  open: (kind: string, id?: string | string[]) => void;
  html: (detail: any) => void;
}): {
  update(next: Record<string, unknown>): void;
  closeDialog(): void;
  dispose(): void;
};
