// Badges and status boxes in the Flowbite tones; one primary accent (Tailwind blue, as in Pro).
import type { ReactNode } from 'react';

export type ToneName = 'gray' | 'primary' | 'green' | 'red' | 'yellow';

const BADGE: Record<ToneName, string> = {
  gray: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
  primary: 'bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-300',
  green: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
  red: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
  yellow: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
};

export function Badge({ tone = 'gray', children }: { tone?: ToneName; children: ReactNode }) {
  return <span className={`${BADGE[tone]} me-2 rounded-md px-2.5 py-0.5 text-xs font-medium`}>{children}</span>;
}

const NOTE = {
  primary: 'bg-primary-50 text-primary-800 dark:bg-gray-800 dark:text-primary-400',
  yellow: 'bg-yellow-50 text-yellow-800 dark:bg-gray-800 dark:text-yellow-300',
};

export function Note({ tone = 'primary', children }: { tone?: keyof typeof NOTE; children: ReactNode }) {
  return <div className={`rounded-lg p-4 text-base sm:text-sm ${NOTE[tone]}`} role="status">{children}</div>;
}
