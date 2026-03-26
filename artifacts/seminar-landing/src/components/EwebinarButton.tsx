const EWEBINAR_URL = "https://ictaorg.ewebinar.com/webinar/23759";

interface EwebinarButtonProps {
  className?: string;
  children?: React.ReactNode;
}

export function EwebinarButton({ className, children }: EwebinarButtonProps) {
  if (children) {
    return (
      <a
        href={EWEBINAR_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
        style={{ display: "inline-block", cursor: "pointer", textDecoration: "none" }}
      >
        {children}
      </a>
    );
  }

  return (
    <a
      href={EWEBINAR_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      style={{ cursor: "pointer", textDecoration: "none" }}
    >
      免費報名
    </a>
  );
}
