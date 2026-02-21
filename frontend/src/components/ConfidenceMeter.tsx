interface Props {
  confidence: number;
  color: string;
}

export default function ConfidenceMeter({ confidence, color }: Props) {
  return (
    <div className="w-full">
      <div className="flex justify-between mb-1.5 text-xs">
        <span className="text-slate-400 font-semibold">Confidence Level</span>
        <span className="font-bold" style={{ color }}>{confidence}%</span>
      </div>
      <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-1000 ease-out"
          style={{ width: `${confidence}%`, background: `linear-gradient(90deg, ${color}aa, ${color})` }}
        />
      </div>
    </div>
  );
}
