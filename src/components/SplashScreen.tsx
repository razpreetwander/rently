import { useEffect, useState } from 'react';

interface SplashScreenProps {
  onDone: () => void;
}

export function SplashScreen({ onDone }: SplashScreenProps) {
  const [phase, setPhase] = useState<'orange' | 'white' | 'exit'>('orange');

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('white'), 750);
    const t2 = setTimeout(() => setPhase('exit'), 1350);
    const t3 = setTimeout(onDone, 1680);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [onDone]);

  return (
    <div className={`splash splash-${phase}`}>
      <div className="splash-logo-wrap">
        <div className="splash-wordmark">
          rental<span>.</span>
        </div>
        <div className="splash-tag">Rent &amp; Lend Anything Nearby</div>
      </div>
    </div>
  );
}
