import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';

export interface TableFilterProps {
  readonly placeholder?: string;
  readonly label?: string;
}

/**
 * Lightweight client-side row filter for static section-grouped Markdown tables.
 * Preserves native Starlight H2/H3 headings and "On this page" navigation while
 * filtering table rows across all sections on the current page.
 */
export function TableFilter({
  placeholder = 'Filter table rows...',
  label = 'Filter table rows',
}: TableFilterProps) {
  const [query, setQuery] = useState('');
  const [counts, setCounts] = useState<{ visible: number; total: number } | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container =
      rootRef.current?.closest('.sl-markdown-content') ??
      document.querySelector('.sl-markdown-content');
    if (!container) return;

    const q = query.trim().toLowerCase();
    const tables = Array.from(container.querySelectorAll('table'));
    let visibleTotal = 0;
    let rowTotal = 0;

    for (const table of tables) {
      const rows = Array.from(table.querySelectorAll('tbody tr'));
      let tableVisible = 0;

      for (const row of rows) {
        rowTotal += 1;
        const text = (row.textContent ?? '').toLowerCase();
        const match = !q || text.includes(q);
        (row as HTMLElement).style.display = match ? '' : 'none';
        if (match) {
          tableVisible += 1;
          visibleTotal += 1;
        }
      }

      const hideSection = Boolean(q) && tableVisible === 0;
      (table as HTMLElement).style.display = hideSection ? 'none' : '';

      const prev = table.previousElementSibling as HTMLElement | null;
      if (prev && prev.classList.contains('sl-heading-wrapper')) {
        prev.style.display = hideSection ? 'none' : '';
      }
    }

    setCounts(q ? { visible: visibleTotal, total: rowTotal } : null);

    return () => {
      for (const table of tables) {
        (table as HTMLElement).style.display = '';
        const prev = table.previousElementSibling as HTMLElement | null;
        if (prev && prev.classList.contains('sl-heading-wrapper')) {
          prev.style.display = '';
        }
        for (const row of Array.from(table.querySelectorAll('tbody tr'))) {
          (row as HTMLElement).style.display = '';
        }
      }
    };
  }, [query]);

  return (
    <div ref={rootRef} className="cp-table-filter not-content">
      <div className="cp-search-wrap cp-table-filter-input">
        <Search size={14} className="cp-search-icon" aria-hidden="true" />
        <input
          type="text"
          className="cp-search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          aria-label={label}
        />
        {query && (
          <button
            type="button"
            className="cp-search-clear"
            onClick={() => setQuery('')}
            aria-label="Clear filter"
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>
      {counts && (
        <span className="cp-table-filter-status" role="status" aria-live="polite">
          {counts.visible === 0
            ? 'No matching rows.'
            : `${counts.visible} of ${counts.total} shown`}
        </span>
      )}
    </div>
  );
}
