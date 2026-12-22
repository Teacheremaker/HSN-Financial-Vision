
import { SidebarTrigger } from "@/components/ui/sidebar";

type HeaderProps = {
  title: string;
  actions?: React.ReactNode;
};

export function Header({ title, actions }: HeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 p-4 pt-6 md:p-8 md:pt-6">
        <div className="flex items-center gap-2 min-w-0">
            <SidebarTrigger className="md:hidden" />
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight truncate">{title}</h2>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
