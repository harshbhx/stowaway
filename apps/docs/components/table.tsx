// Tables that read on a phone. Each body cell is given its column's heading (data-label), so under 640 px a table
// of three or more columns stacks into one card per row, each value under its heading (global.css, .sw-table),
// instead of squeezing every column into a third of a phone's width. Wider screens see a normal table.
import { Children, cloneElement, isValidElement, type ComponentProps, type ReactElement, type ReactNode } from 'react';

type El = ReactElement<{ children?: ReactNode }>;
const isEl = (n: ReactNode): n is El => isValidElement(n);
const tag = (n: El) => (typeof n.type === 'string' ? n.type : '');

function text(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(text).join('');
  if (isEl(node)) return text(node.props.children);
  return '';
}

function headings(children: ReactNode): string[] {
  for (const part of Children.toArray(children)) {
    if (!isEl(part) || tag(part) !== 'thead') continue;
    for (const row of Children.toArray(part.props.children)) {
      if (!isEl(row)) continue;
      return Children.toArray(row.props.children).filter(isEl).map((th) => text(th.props.children).trim());
    }
  }
  return [];
}

function label(children: ReactNode, heads: string[]): ReactNode {
  return Children.map(children, (part) => {
    if (!isEl(part) || tag(part) !== 'tbody') return part;
    return cloneElement(part, {
      children: Children.map(part.props.children, (row) => {
        if (!isEl(row)) return row;
        let i = 0;
        return cloneElement(row, {
          children: Children.map(row.props.children, (cell) => {
            if (!isEl(cell)) return cell;
            const h = heads[i++] ?? '';
            return cloneElement(cell as ReactElement<Record<string, unknown>>, { 'data-label': h });
          }),
        });
      }),
    });
  });
}

export function Table({ children, ...props }: ComponentProps<'table'>) {
  const heads = headings(children);
  const stack = heads.length >= 3;
  return (
    <div className={`sw-table relative overflow-auto prose-no-margin my-6${stack ? ' stack' : ''}`} tabIndex={0}>
      <table {...props}>{stack ? label(children, heads) : children}</table>
    </div>
  );
}
