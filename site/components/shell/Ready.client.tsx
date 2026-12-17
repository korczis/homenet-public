'use client';
// Marks the page as hydrated (body[data-ready="true"]) once every client component above it
// has mounted, and every chart and graph among them has loaded its library and drawn
// (settled() in components/viz/layer.client.ts); the browser tests wait for it. It is the last
// child of <body>, so its effect runs after theirs.
import { useEffect } from 'react';
import { settled } from '../viz/layer.client';

export function Ready() {
  useEffect(() => { settled().then(() => { document.body.dataset.ready = 'true'; }); }, []);
  return null;
}
