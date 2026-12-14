'use client';
// Marks the page as hydrated (body[data-ready="true"]) once every client component above it
// has mounted; the browser tests wait for it. It is the last child of <body>.
import { useEffect } from 'react';

export function Ready() {
  useEffect(() => { document.body.dataset.ready = 'true'; }, []);
  return null;
}
