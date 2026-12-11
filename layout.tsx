import './globals.css';
import Link from 'next/link';

export const metadata = {
  title: 'DeluluMumu — AI Literary Translation & Reading Sanctuary',
  description: 'Soft Pastel Literary Translation & Reading Platform powered by Gemini 3.1',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="my">
      <body className="min-h-screen bg-[#FAF7F5] text-[#473E44]">
        <nav className="sticky top-0 z-50 bg-white/85 backdrop-blur-md border-b border-[#EFE3E8]">
          <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between">
            <Link href="/" className="text-xl font-bold text-[#9D657B] tracking-tight">
              DeluluMumu ✨
            </Link>
            <div className="flex items-center gap-4 text-sm font-medium">
              <Link href="/" className="text-[#6E5A63] hover:text-[#9D657B]">
                Public Novels
              </Link>
              <Link href="/dashboard" className="text-[#6E5A63] hover:text-[#9D657B]">
                My Library & Studio
              </Link>
              <Link
                href="/admin"
                className="px-3 py-1.5 rounded-xl bg-[#F4E7EE] text-[#8B4D67] hover:bg-[#EAD4E0]"
              >
                Admin Panel
              </Link>
              <Link
                href="/login"
                className="px-4 py-1.5 rounded-xl bg-[#D8B4E2] text-[#3B2342] hover:bg-[#C99ED6]"
              >
                Login
              </Link>
            </div>
          </div>
        </nav>
        <main>{children}</main>
      </body>
    </html>
  );
}
