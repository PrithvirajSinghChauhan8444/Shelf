import { ChevronRight } from "lucide-react";

export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
  mono?: boolean;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  ariaLabel?: string;
}

export function Breadcrumbs({ items, ariaLabel = "Breadcrumb" }: BreadcrumbsProps) {
  if (items.length === 0) return null;
  return (
    <nav className="breadcrumbs" aria-label={ariaLabel}>
      <ol>
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`}>
              {isLast || !item.onClick ? (
                <span
                  className={`breadcrumb-current${item.mono ? " mono" : ""}`}
                  aria-current={isLast ? "page" : undefined}
                >
                  {item.label}
                </span>
              ) : (
                <button
                  type="button"
                  className={`breadcrumb-link pressable${item.mono ? " mono" : ""}`}
                  onClick={item.onClick}
                >
                  {item.label}
                </button>
              )}
              {!isLast && <ChevronRight size={12} className="breadcrumb-separator" aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
