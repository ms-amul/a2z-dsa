import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/app/context/AuthContext';
import VisitTracker from '@/app/components/VisitTracker';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'A2Z DSA Sheet - Striver\'s Complete DSA Course Tracker',
  description: 'Track your progress through Striver\'s A2Z DSA Sheet with all platform links (YouTube, LeetCode, GFG, Coding Ninjas, Articles, Editorials, TUF+).',
  keywords: ['DSA', 'Striver', 'A2Z', 'LeetCode', 'GeeksforGeeks', 'Coding Ninjas', 'Data Structures', 'Algorithms'],
  authors: [{ name: 'A2ZSheet Team' }],
  icons: {
    icon: '/icon.png',
  },
  openGraph: {
    title: 'A2Z DSA Sheet',
    description: 'Track your progress through Striver\'s A2Z DSA Sheet',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${inter.className} dark-site`}>
        <AuthProvider>
          {children}
          <VisitTracker />
        </AuthProvider>
      </body>
    </html>
  );
}
