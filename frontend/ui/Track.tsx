import type { ReactNode } from 'react';

/** Controls joined side by side with no surface of their own: round at the two ends, slightly curved where they meet. */
export default function Track({ children }: { children: ReactNode }) {
	return <div className="track flex flex-none items-center gap-[2px]">{children}</div>;
}
