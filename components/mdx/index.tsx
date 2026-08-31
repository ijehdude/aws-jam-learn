import type { MDXComponents } from 'mdx/types';
import { Callout } from './callout';
import { Compare } from './compare';
import { Decision } from './decision';
import { Diagram } from './diagram';
import { Snippet } from './snippet';

/** The component registry available to every lesson MDX file (PRD §F2). */
export const mdxComponents = {
  Diagram,
  Compare,
  Callout,
  Decision,
  Snippet,
} satisfies MDXComponents;

export { Callout, Compare, Decision, Diagram, Snippet };
