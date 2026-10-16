const PIECES = Array.from({ length: 14 }, (_, index) => index);

export function Confetti({ color }: { color: string }) {
  return (
    <span className="pointer-events-none absolute left-1/2 top-1/2 z-20 h-0 w-0">
      {PIECES.map((piece) => {
        const angle = (piece / PIECES.length) * Math.PI * 2;
        const distance = 26 + (piece % 4) * 9;
        return (
          <span
            key={piece}
            className="absolute block h-1.5 w-1.5 rounded-[1px]"
            style={
              {
                backgroundColor: piece % 3 === 0 ? color : piece % 3 === 1 ? "#ffffff" : "#ffd600",
                animation: "hap-confetti 2s ease-out forwards",
                "--hap-x": `${Math.cos(angle) * distance}px`,
                "--hap-y": `${Math.sin(angle) * distance}px`,
                "--hap-r": `${(piece % 2 ? 1 : -1) * 240}deg`,
              } as React.CSSProperties
            }
          />
        );
      })}
    </span>
  );
}
