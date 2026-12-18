'use client';
// The Flowbite Pro button group: one choice of several, the chosen one in the primary tone and
// pressed (aria-pressed). Each item carries its own data-* attributes, so a view keeps its hooks.
const ITEM = 'border border-gray-200 min-h-11 px-3 py-2 text-base font-medium sm:min-h-0 sm:text-sm focus:z-10 focus:ring-2 focus:ring-primary-700 first:rounded-s-lg last:rounded-e-lg dark:border-gray-600';
const ON = 'bg-primary-700 text-white dark:bg-primary-600';
const OFF = 'bg-white text-gray-900 hover:bg-gray-100 hover:text-primary-700 dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700';

export function ButtonGroup({ id, label, items, value, onChange }: {
  id: string; label: string; value: string; onChange: (value: string) => void;
  items: { value: string; text: string; attrs?: Record<string, string> }[];
}) {
  return (
    <div id={id} role="group" aria-label={label} className="inline-flex rounded-md shadow-xs">
      {items.map((x) => (
        <button key={x.value} type="button" {...x.attrs} aria-pressed={value === x.value} onClick={() => onChange(x.value)}
          className={`${ITEM} ${value === x.value ? ON : OFF}`}>
          {x.text}
        </button>
      ))}
    </div>
  );
}
