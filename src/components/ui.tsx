import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
} from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export function PageHeader({
  eyebrow = "Master data",
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-col gap-4 border-b border-ink-950/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-3xl">
        <p className="mb-2 text-sm font-bold uppercase tracking-[0.18em] text-leaf-700">
          {eyebrow}
        </p>
        <h1 className="text-3xl font-semibold tracking-[-0.03em] text-ink-950 sm:text-4xl">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl leading-7 text-ink-600">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-ink-950/10 bg-white shadow-[0_16px_45px_rgba(16,35,29,0.06)] ${className}`}
    >
      {children}
    </section>
  );
}

export function Button({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger" | "ghost";
}) {
  const variants = {
    primary: "bg-ink-950 text-white hover:bg-leaf-700 disabled:bg-ink-400",
    secondary:
      "border border-ink-950/15 bg-white text-ink-950 hover:border-leaf-600 hover:text-leaf-700 disabled:text-ink-400",
    danger:
      "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 disabled:text-red-300",
    ghost: "text-ink-600 hover:bg-ink-950/5 hover:text-ink-950",
  };
  return (
    <button
      type={type}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string | string[];
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink-800">
        {label}
      </span>
      {children}
      {error && (Array.isArray(error) ? error.length > 0 : true) ? (
        <FieldError messages={Array.isArray(error) ? error : [error]} />
      ) : hint ? (
        <span className="mt-1.5 block text-sm leading-5 text-ink-600">
          {hint}
        </span>
      ) : null}
    </label>
  );
}

export function FieldError({ messages }: { messages: string[] }) {
  if (messages.length === 0) return null;
  return (
    <span className="mt-1.5 block space-y-1 text-sm text-red-700">
      {messages.map((message) => (
        <span key={message} className="flex items-start gap-1">
          <AlertCircle className="mt-0.5 shrink-0" size={15} /> {message}
        </span>
      ))}
    </span>
  );
}

export function Input({
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`min-h-11 min-w-0 w-full rounded-xl border border-ink-950/15 bg-white px-3.5 text-ink-950 shadow-sm transition placeholder:text-ink-400 focus:border-leaf-600 focus:ring-2 focus:ring-leaf-100 aria-[invalid=true]:border-red-400 ${className}`}
      {...props}
    />
  );
}

export function Select({
  className = "",
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative min-w-0">
      <select
        className={`min-h-11 min-w-0 w-full appearance-none rounded-xl border border-ink-950/15 bg-white px-3.5 pr-10 text-ink-950 shadow-sm transition focus:border-leaf-600 focus:ring-2 focus:ring-leaf-100 aria-[invalid=true]:border-red-400 ${className}`}
        {...props}
      >
        {children}
      </select>
      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-ink-600">
        ⌄
      </span>
    </div>
  );
}

export function ToggleChip({
  checked,
  onChange,
  children,
  disabled = false,
  ...props
}: {
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
} & Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "type" | "onChange" | "children"
>) {
  return (
    <button
      type="button"
      aria-pressed={checked}
      disabled={disabled}
      onClick={onChange}
      className={`min-h-10 rounded-full border px-3.5 text-sm font-semibold transition ${
        disabled
          ? "cursor-not-allowed border-ink-950/10 bg-ink-950/5 text-ink-400 opacity-70"
          : checked
            ? "border-leaf-600 bg-leaf-100 text-leaf-700"
            : "border-ink-950/15 bg-white text-ink-600 hover:border-ink-400"
      }`}
      {...props}
    >
      {children}
    </button>
  );
}

export function EmptyState({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-ink-950/20 bg-white/50 px-6 py-12 text-center">
      <p className="font-semibold text-ink-950">{title}</p>
      <p className="mx-auto mt-1 max-w-lg text-sm leading-6 text-ink-600">
        {children}
      </p>
    </div>
  );
}

export function Notice({
  tone = "info",
  children,
}: {
  tone?: "info" | "success" | "warning";
  children: ReactNode;
}) {
  const styles = {
    info: "border-blue-200 bg-blue-50 text-blue-900",
    success: "border-emerald-200 bg-emerald-50 text-emerald-900",
    warning: "border-amber-200 bg-amber-50 text-amber-950",
  };
  const Icon =
    tone === "success" ? CheckCircle2 : tone === "warning" ? AlertCircle : Info;
  return (
    <div
      className={`flex gap-3 rounded-xl border p-4 text-sm leading-6 ${styles[tone]}`}
    >
      <Icon className="mt-0.5 shrink-0" size={18} />
      <div>{children}</div>
    </div>
  );
}

export function Toast({
  message,
  tone,
  onClose,
}: {
  message: string;
  tone: "success" | "error";
  onClose: () => void;
}) {
  return (
    <div
      role="status"
      className={`fixed bottom-5 right-5 z-50 flex max-w-md items-center gap-3 rounded-xl border px-4 py-3 shadow-xl ${
        tone === "success"
          ? "border-emerald-200 bg-emerald-950 text-white"
          : "border-red-200 bg-red-950 text-white"
      }`}
    >
      {tone === "success" ? (
        <CheckCircle2 size={19} />
      ) : (
        <AlertCircle size={19} />
      )}
      <p className="text-sm font-medium">{message}</p>
      <button
        onClick={onClose}
        aria-label="Dismiss notification"
        className="ml-2 rounded p-1 hover:bg-white/10"
      >
        <X size={17} />
      </button>
    </div>
  );
}
