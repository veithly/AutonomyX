import Link from "next/link";

type AgentLayoutProps = { children: React.ReactNode; params: Promise<{ id: string }> };

export default async function AgentLayout({ children, params }: AgentLayoutProps) {
  const { id } = await params;
  const base = `/agents/${id}`;
  return (
    <div className="w-full">
      <div className="section-max px-4 pt-4 flex gap-4 text-sm">
        <Link href={base} className="link">
          Invoke
        </Link>
        <Link href={`${base}/chat`} className="link">
          Chat
        </Link>
        <Link href="/invocations" className="link">
          Recent Invocations
        </Link>
      </div>
      {children}
    </div>
  );
}
