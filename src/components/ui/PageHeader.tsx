export default function PageHeader({ title, description, actions }: { title: string; description?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end gap-4">
      <div className="min-w-0 flex-1 basis-80">
        <h1 className="font-wide text-3xl font-extrabold leading-tight tracking-tight text-ink md:text-[38px]">{title}</h1>
        {description ? <p className="mt-2 text-base text-ink-2">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2.5">{actions}</div> : null}
    </div>
  );
}
