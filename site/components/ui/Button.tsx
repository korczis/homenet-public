// The Flowbite Pro button, the one place its class lists live: a variant (primary, alternative,
// icon, danger) and a size. `Button` renders a <button>, `ButtonLink` an <a> that looks like one.
// A component outside components/ui/ never writes a button's classes (tests/unit/ui-layer).
import type { ComponentProps } from 'react';

export type Variant = 'primary' | 'alternative' | 'icon' | 'danger';
export type Size = 'xs' | 'sm' | 'md' | 'lg' | 'icon';

const BASE = 'inline-flex cursor-pointer items-center justify-center rounded-lg text-center font-medium focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:opacity-50';
const VARIANT: Record<Variant, string> = {
  primary: 'bg-primary-700 text-white hover:bg-primary-800 focus:ring-primary-300 dark:bg-primary-600 dark:hover:bg-primary-700 dark:focus:ring-primary-800',
  alternative: 'border border-gray-300 bg-white text-gray-900 hover:bg-gray-100 hover:text-primary-700 focus:ring-gray-100 dark:border-gray-600 dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700 dark:focus:ring-gray-700',
  icon: 'text-gray-500 hover:bg-gray-100 hover:text-gray-900 focus:ring-gray-200 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-white dark:focus:ring-gray-700',
  danger: 'gap-1 bg-red-100 text-red-800 hover:bg-red-200 focus:ring-red-300 dark:bg-red-900 dark:text-red-300 dark:hover:bg-red-800 dark:focus:ring-red-800',
};
const SIZE: Record<Size, string> = {
  xs: 'px-3 py-1.5 text-xs', sm: 'px-3 py-2 text-sm', md: 'px-5 py-2.5 text-sm', lg: 'px-5 py-3 text-base', icon: 'p-2 text-sm',
};

type Look = { variant?: Variant; size?: Size };
export const buttonClass = ({ variant = 'primary', size = 'sm' }: Look, extra = '') => [BASE, VARIANT[variant], SIZE[size], extra].filter(Boolean).join(' ');

export function Button({ variant, size, className, type = 'button', ...rest }: ComponentProps<'button'> & Look) {
  return <button type={type} className={buttonClass({ variant, size }, className)} {...rest} />;
}

export function ButtonLink({ variant, size, className, ...rest }: ComponentProps<'a'> & Look) {
  return <a className={buttonClass({ variant, size }, className)} {...rest} />;
}
