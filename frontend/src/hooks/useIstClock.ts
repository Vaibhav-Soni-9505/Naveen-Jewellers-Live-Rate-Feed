import { useEffect, useState } from 'react';

function getIstTimeString(): string {
  return new Date().toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

export function useIstClock(): string {
  const [clock, setClock] = useState(getIstTimeString);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(getIstTimeString());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return clock;
}
