'use client';
// WebMCP: when the browser offers navigator.modelContext (the WebMCP proposal), every page
// registers the site's tools with it, so an AI agent in the browser can call them: one per
// entity kind, query, shortest_path, what_if and the rest of src/lib/registry.mjs TOOLS. Where the
// API is absent nothing is loaded. body[data-webmcp] says how many tools were registered.
import { useEffect } from 'react';
import type { ModelContext } from './runtime.client';

declare global {
  interface Navigator { modelContext?: ModelContext }
}

let registered = false;

export function WebMcp() {
  useEffect(() => {
    const mc = navigator.modelContext;
    if (!mc || registered) return;
    registered = true;
    import('./runtime.client').then((r) => { document.body.dataset.webmcp = String(r.register(mc)); });
  }, []);
  return null;
}
