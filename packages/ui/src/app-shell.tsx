import type { ReactNode } from 'react';

export interface AppShellProps {
  title: string;
  children?: ReactNode;
}

/** Placeholder page frame. The real shell, tokens and components arrive with T027 to T029. */
export function AppShell({ title, children }: AppShellProps) {
  return (
    <main>
      <h1>{title}</h1>
      {children}
    </main>
  );
}
