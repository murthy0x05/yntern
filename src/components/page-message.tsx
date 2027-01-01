import Link from "next/link";

const BUTTON = "px-6 py-2 bg-black text-white rounded-full";

export function PageMessage({
  text,
  link,
  onRetry,
}: {
  text: string;
  link?: { href: string; label: string };
  onRetry?: () => void;
}) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center h-[calc(100vh-56px)] bg-[#fafafa]">
      <h2 className="text-xl font-semibold mb-4">{text}</h2>
      {link && (
        <Link href={link.href} className={BUTTON}>
          {link.label}
        </Link>
      )}
      {onRetry && (
        <button
          className={`${BUTTON} cursor-pointer`}
          onClick={onRetry}
          type="button"
        >
          Try again
        </button>
      )}
    </div>
  );
}
