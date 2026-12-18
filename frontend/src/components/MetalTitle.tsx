interface MetalTitleProps {
  name: string;
}

/**
 * Renders bullion titles in royal serif while locking numbers/karats (24K, 995, 22K, 999)
 * in matching editorial serif lining figures (Lora) so they align cleanly on baseline.
 */
export function MetalTitle({ name }: MetalTitleProps) {
  const tokens = name.split(/(\d+K|\(\d+\)|\d+)/g);

  return (
    <>
      {tokens.map((tok, i) =>
        /\d/.test(tok) ? (
          <span
            key={i}
            className="font-numerals text-[0.92em] font-bold tracking-normal"
          >
            {tok}
          </span>
        ) : (
          <span key={i}>{tok}</span>
        )
      )}
    </>
  );
}
