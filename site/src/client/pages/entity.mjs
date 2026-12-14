// An entity's own page: every component on it is data-driven (src/lib/routes.mjs composes it,
// src/lib/components.mjs renders it); this module mounts the interactive ones.
import { mountComponents } from '../components.mjs';

export function init() {
  return mountComponents();
}
