import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-400 py-12 px-6">
      <div className="max-w-5xl mx-auto grid md:grid-cols-3 gap-8 mb-8">
        <div>
          <div className="font-extrabold text-lg text-white mb-2">FACTCHECK<span className="text-blue-400">.COM</span></div>
          <p className="text-sm leading-relaxed">Fight misinformation. Verify before you share.</p>
        </div>
        <div>
          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">Platform</h4>
          <div className="flex flex-col gap-1">
            <Link href="/check" className="text-sm hover:text-white transition">Verify a claim</Link>
            <Link href="/submit" className="text-sm hover:text-white transition">Submit a claim</Link>
            <Link href="/about" className="text-sm hover:text-white transition">Methodology</Link>
          </div>
        </div>
        <div>
          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">Legal</h4>
          <p className="text-xs leading-relaxed">
            This platform is a heuristic-based verification aid. Verdicts are not legal or professional advice.
          </p>
        </div>
      </div>
      <div className="border-t border-slate-800 pt-6 text-center text-xs">
        © {new Date().getFullYear()} FACTCHECK.COM — All rights reserved
      </div>
    </footer>
  );
}
