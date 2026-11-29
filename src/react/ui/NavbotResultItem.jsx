/** Neo-Brutalism + shadcn-style result item (Phase 4). role=option. @module react/ui/NavbotResultItem */
import { cn } from "../../core/navbot-variant.js";

/**
 * @param {Object} props
 * @param {boolean} [props.selected=false]
 * @param {string} [props.className]
 * @param {React.ReactNode} [props.icon]
 * @param {React.ReactNode} [props.meta]
 * @param {React.ReactNode} [props.children]
 * plus native `<li>` props (`id`, `data-*`, `onMouseDown`, `aria-*`, ...).
 */
export function NavbotResultItem({ selected = false, className, icon, meta, children, ...rest }) {
  return (
    <li
      role="option"
      aria-selected={selected}
      className={cn(
        "navbot-result-item",
        "navbot-palette__item",
        "navbot__palette-item",
        selected && "navbot-result-item--selected",
        className,
      )}
      {...rest}
    >
      <span className="navbot-result-item__main navbot-palette__item-main">
        {icon ? (
          <span className="navbot-result-item__icon navbot-palette__item-icon" aria-hidden="true">
            {icon}
          </span>
        ) : null}
        {children}
      </span>
      {meta ? (
        <span className="navbot-result-item__meta navbot-palette__item-meta">{meta}</span>
      ) : null}
    </li>
  );
}
