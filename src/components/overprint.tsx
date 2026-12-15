type OverprintProps = {
  text: string;
  className?: string;
  /** Animate the plates into register once, on mount. */
  settle?: boolean;
};

/**
 * Display text printed as two offset ink plates, pink and blue, like a riso print.
 * Screen readers get the text once; the plates are decorative.
 */
export function Overprint({ text, className = "", settle = false }: OverprintProps) {
  return (
    <span className={`overprint relative block ${settle ? "overprint-settle" : ""} ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="invisible">
        {text}
      </span>
      <span aria-hidden="true" className="ink-plate ink-plate-pink">
        {text}
      </span>
      <span aria-hidden="true" className="ink-plate ink-plate-blue">
        {text}
      </span>
    </span>
  );
}
