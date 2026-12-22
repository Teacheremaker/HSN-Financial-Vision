import type { Metadata } from 'next';
import { Poppins } from 'next/font/google';
import './globals.css';
import { cn } from '@/lib/utils';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarProvider,
} from '@/components/ui/sidebar';
import { SidebarNav } from '@/components/layout/sidebar-nav';
import { CommandPalette } from '@/components/layout/command-palette';
import { ThemeProvider } from '@/components/layout/theme-provider';
import { ThemeSwitcher } from '@/components/layout/theme-switcher';
import { Toaster } from '@/components/ui/toaster';

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-poppins',
});

export const metadata: Metadata = {
  title: 'Vision Financière HSN',
  description: 'Projections financières interactives et planification de scénarios',
};

const themeInitScript = `
(function() {
  try {
    var raw = localStorage.getItem('hsn-theme-v1');
    var parsed = raw ? JSON.parse(raw) : null;
    var state = parsed && parsed.state ? parsed.state : {};
    var mode = state.mode || 'light';
    var accent = state.accent || 'blue';
    var isDark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.setAttribute('data-accent', accent);
  } catch (e) {}
})();
`;

const HsnLogo = () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="text-primary"
  >
    <path
      d="M12 2L2 7V17L12 22L22 17V7L12 2Z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M2 7L12 12L22 7"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M12 12V22"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className={poppins.variable} data-accent="blue" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className={cn('font-body antialiased min-h-screen w-full bg-background text-foreground flex')}>
        <ThemeProvider />
        <CommandPalette />
        <SidebarProvider defaultOpen>
          <Sidebar variant="inset" side="left" collapsible="icon" className="border-r print:hidden">
            <SidebarHeader className="p-4">
              <div className="flex items-center gap-2">
                <HsnLogo />
                <span className="font-semibold text-lg group-data-[collapsible=icon]:hidden">
                  Vision HSN
                </span>
              </div>
            </SidebarHeader>
            <SidebarContent className="p-2">
              <SidebarNav />
            </SidebarContent>
            <SidebarFooter className="p-2 border-t">
              <ThemeSwitcher />
            </SidebarFooter>
          </Sidebar>
          <SidebarInset className="min-w-0 overflow-x-hidden">
            {children}
          </SidebarInset>
        </SidebarProvider>
        <Toaster />
      </body>
    </html>
  );
}
