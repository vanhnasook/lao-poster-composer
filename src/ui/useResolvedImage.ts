import { useEffect, useState } from 'react';
import { resolveSource } from '../storage';

export function useResolvedImage(source: string) {
  const [result, setResult] = useState<{ source: string; url: string }>();

  useEffect(() => {
    if (!source) return;
    let active = true;
    async function resolve() {
      try {
        const url = await resolveSource(source);
        if (active && url && !url.startsWith('asset:')) setResult({ source, url });
      } catch {
        // Missing and unreadable artwork use the component's fallback.
      }
    }
    void resolve();
    return () => { active = false; };
  }, [source]);

  return result?.source === source ? result.url : undefined;
}

