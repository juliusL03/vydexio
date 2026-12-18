import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button/Button";
import { buttonClasses } from "@/components/ui/button/button.variants";
import { Icon, type IconName } from "@/components/ui/icon/Icon";
import { Tooltip } from "@/components/ui/tooltip/Tooltip";
import { ComingSoonBadge } from "@/routes/account-license/ComingSoonBadge";

type ActionBase = {
  readonly label: string;
  readonly icon?: IconName;
  readonly comingSoon?: boolean;
};

type DisabledAction = ActionBase & {
  readonly disabled: true;
  /** Required so no disabled control is ever unexplained. */
  readonly reason: string;
};

type EnabledAction = ActionBase & {
  readonly disabled?: false;
  readonly reason?: string;
  readonly href?: string;
  readonly onClick?: () => void;
};

export type LicenseAction = DisabledAction | EnabledAction;

type LicenseRowProps = {
  readonly label: string;
  readonly value?: string;
  readonly description?: string;
  readonly action?: LicenseAction;
  readonly children?: ReactNode;
};

/**
 * One factual row in an account panel. Disabled actions carry a tooltip reason,
 * sit outside the tab order, and never masquerade as a working control.
 */
export function LicenseRow({ label, value, description, action, children }: LicenseRowProps) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border py-3 last:border-b-0 last:pb-0">
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-text">{label}</p>
        {description ? (
          <p className="mt-0.5 text-[12px] text-text-secondary">{description}</p>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {value ? (
          <span className="text-[12px] text-text-secondary whitespace-nowrap">{value}</span>
        ) : null}
        {children}
        {action ? <ActionControl action={action} /> : null}
      </div>
    </div>
  );
}

function ActionControl({ action }: { readonly action: LicenseAction }) {
  if (action.disabled) {
    return (
      <span className="inline-flex" title={action.reason}>
        {action.comingSoon ? <ComingSoonBadge /> : null}
        <Tooltip label={action.reason}>
          <Button
            className="min-w-24"
            disabled
            {...(action.icon ? { iconLeft: action.icon } : {})}
            tabIndex={-1}
            variant="secondary"
          >
            {action.label}
          </Button>
        </Tooltip>
      </span>
    );
  }

  const control = action.href ? (
    <Link className={buttonClasses("secondary", false)} onClick={action.onClick} to={action.href}>
      {action.label}
    </Link>
  ) : (
    <Button
      {...(action.icon ? { iconLeft: action.icon } : {})}
      {...(action.onClick ? { onClick: action.onClick } : {})}
      variant="secondary"
    >
      {action.label}
    </Button>
  );

  return (
    <>
      {action.comingSoon ? <ComingSoonBadge /> : null}
      {control}
    </>
  );
}

export function CheckRow({ label }: { readonly label: string }) {
  return (
    <li className="flex items-start gap-[10px] text-[13px] text-text">
      <Icon className="mt-0.5 text-success" name="check" size={16} />
      <span>{label}</span>
    </li>
  );
}
