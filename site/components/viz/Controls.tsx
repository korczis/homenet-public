// The parameters of a view, in the Flowbite form style: a labelled select and a checkbox. They
// are controlled (value and onChange from the view), so a view keeps its state in the URL
// (url-state.client.ts) and renders the controls from it. Usable from client components only.
// Select is flowbite-react's Select (its chevron, border, focus ring and dark style), so every
// toolbar select of the site looks the same; scripts/flowbite-classes.mjs picks up its classes.
// Its theme's pr-10 (room for the chevron) loses to the size's p-2 when the classes are merged,
// so the wrapper gives the select its end padding back.
import type { ChangeEvent } from 'react';
import { Select as FlowbiteSelect } from 'flowbite-react';
import { BiInline, type Bilingual } from '../ui/Bi';

export type Option = string | [string, string];

const isBilingual = (x: string | Bilingual): x is Bilingual => typeof x === 'object' && x !== null && 'cs' in x && 'en' in x;

export function Select({ id, label, options, value, onChange }: {
  id: string; label: string | Bilingual; options: Option[]; value: string; onChange: (value: string) => void;
}) {
  return (
    <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 dark:text-gray-400" data-control="select">
      {isBilingual(label) ? <BiInline cs={label.cs} en={label.en} /> : label}
      <FlowbiteSelect id={id} sizing="sm" value={value} onChange={(e: ChangeEvent<HTMLSelectElement>) => onChange(e.target.value)}
        className="[&_select]:max-w-[16rem] [&_select]:py-1.5 [&_select]:pe-9 [&_select]:text-sm [&_select]:font-normal">
        {options.map((o) => {
          const [v, t] = Array.isArray(o) ? o : [o, o];
          return <option key={v} value={v}>{t}</option>;
        })}
      </FlowbiteSelect>
    </label>
  );
}

export function Checkbox({ name, value, text, checked, onChange }: {
  name: string; value: string; text: string; checked: boolean; onChange: (checked: boolean) => void;
}) {
  return (
    <label className="inline-flex items-center text-sm font-medium text-gray-900 dark:text-gray-300">
      <input type="checkbox" name={name} value={value} checked={checked} onChange={(e) => onChange(e.target.checked)}
        className="me-2 h-4 w-4 rounded-sm border-gray-300 bg-gray-100 text-primary-600 focus:ring-primary-500 dark:border-gray-600 dark:bg-gray-700 dark:ring-offset-gray-800 dark:focus:ring-primary-600" />
      {text}
    </label>
  );
}
