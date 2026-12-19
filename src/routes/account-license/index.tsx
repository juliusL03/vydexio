import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useState } from "react";
import { Badge } from "@/components/ui/badge/Badge";
import { Button } from "@/components/ui/button/Button";
import { buttonClasses } from "@/components/ui/button/button.variants";
import { Dialog } from "@/components/ui/dialog/Dialog";
import { Icon } from "@/components/ui/icon/Icon";
import { useToast } from "@/components/ui/toast/toast-context";
import { invokeCommand, normalizeError } from "@/lib/ipc";
import { AssuranceBlock } from "@/routes/account-license/AssuranceBlock";
import {
  ASSURANCE_POINTS,
  DISABLED_REASONS,
  LOCAL_ENTITLEMENT,
  diagnosticsString,
  displayOs,
} from "@/routes/account-license/account-model";
import { ComingSoonBadge } from "@/routes/account-license/ComingSoonBadge";
import { LicenseRow } from "@/routes/account-license/LicenseRow";
import { PlanCard } from "@/routes/account-license/PlanCard";
import type { AppInfo, Entitlement } from "@/types/ipc";
import legalNotices from "../../../src-tauri/licenses/THIRD_PARTY_NOTICES.md?raw";

export function AccountLicensePage() {
  const { toast } = useToast();
  const [legalOpen, setLegalOpen] = useState(false);

  const entitlementQuery = useQuery({
    queryKey: ["account-entitlement"],
    queryFn: () => invokeCommand<Entitlement>("get_entitlement"),
    staleTime: Number.POSITIVE_INFINITY,
  });
  const appInfoQuery = useQuery({
    queryKey: ["app-info"],
    queryFn: () => invokeCommand<AppInfo>("get_app_info"),
    staleTime: Number.POSITIVE_INFINITY,
  });

  // The entitlement is local and derived; a failed read cannot lock the UI.
  const entitlement = entitlementQuery.data ?? LOCAL_ENTITLEMENT;
  const appInfo = appInfoQuery.data;

  const copyDiagnostics = async () => {
    if (!appInfo) return;
    try {
      await navigator.clipboard.writeText(diagnosticsString(appInfo));
      toast({ title: "Diagnostics copied", tone: "success" });
    } catch {
      toast({ title: "Could not copy diagnostics.", tone: "danger" });
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-[28px] font-semibold leading-8 text-text">
          A workspace that belongs to you.
        </h2>
        <p className="text-[14px] text-text-secondary">
          VYDEXIO starts free. No account, subscription, or payment details required.
        </p>
      </div>

      <div className="flex flex-col gap-6 pb-4">
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            <Panel title="Local profile" scrollable>
              <div className="flex items-center gap-4">
                <div className="flex size-16 items-center justify-center rounded-full bg-elevated text-text-secondary">
                  <Icon name="user" size={32} />
                </div>
                <div>
                  <p className="text-[20px] font-semibold text-text">Local workspace</p>
                  <p className="text-[13px] text-text-secondary">
                    Guest profile · This device only
                  </p>
                </div>
              </div>
              <div className="h-px bg-border" />
              <LicenseRow label="Email address" value="No email connected" />
              <p className="text-[12px] text-text-secondary">
                Basic direct-link downloads work without registration.
              </p>
            </Panel>

            <Panel title="Device information">
              <LicenseRow label="Device" value="This device" />
              <LicenseRow
                label="Operating system"
                value={appInfo ? `${displayOs(appInfo.os)} · desktop preview` : "—"}
              />
              <LicenseRow
                label="Application version"
                value={appInfo ? `VYDEXIO ${appInfo.version} · MVP preview` : "—"}
              >
                <Button
                  aria-label="Copy diagnostics"
                  iconLeft="copy"
                  onClick={() => void copyDiagnostics()}
                  variant="secondary"
                >
                  Copy
                </Button>
              </LicenseRow>
              <LicenseRow label="Device status" value="Local installation" />
              <LicenseRow label="Storage location" value="Change in Settings">
                <Link className={buttonClasses("secondary", false)} to="/settings">
                  Storage settings
                </Link>
              </LicenseRow>
              <LicenseRow label="Telemetry" value="Off · nothing is sent" />
              <LicenseRow label="Legal information">
                <Button onClick={() => setLegalOpen(true)} variant="secondary">
                  View notices
                </Button>
              </LicenseRow>
              {appInfoQuery.isError ? (
                <p className="text-[12px] text-error" role="alert">
                  {normalizeError(appInfoQuery.error).message}
                </p>
              ) : null}
            </Panel>
          </div>

          <div className="flex flex-col gap-4">
            <PlanCard entitlement={entitlement} />

            <Panel title="A little more, in the future.">
              <div className="flex items-center justify-between gap-4">
                <ComingSoonBadge />
                <Badge label="Planned" status="coming-soon" />
              </div>
              <h3 className="text-[17px] font-semibold text-text">Future license management</h3>
              <p className="text-[13px] text-text-secondary">
                Commercial plans and license activation are planned for a future release. Nothing to
                buy or activate today.
              </p>

              <div className="flex flex-col">
                <LicenseRow
                  action={{
                    comingSoon: true,
                    disabled: true,
                    label: "Sign in",
                    reason: DISABLED_REASONS.signIn,
                  }}
                  label="Sign in"
                />
                <LicenseRow
                  action={{
                    comingSoon: true,
                    disabled: true,
                    label: "Activate license",
                    reason: DISABLED_REASONS.activate,
                  }}
                  label="Activate license"
                />
              </div>

              <Link className={buttonClasses("primary", false)} to="/pricing">
                Preview future plans
              </Link>
              <p className="text-[11px] text-text-secondary">
                Design concept only · No checkout or billing
              </p>
            </Panel>
          </div>
        </div>

        <AssuranceBlock points={ASSURANCE_POINTS} />
      </div>

      <Dialog
        actions={
          <Button onClick={() => setLegalOpen(false)} variant="secondary">
            Close
          </Button>
        }
        description="Third-party notices shipped with this local build."
        onClose={() => setLegalOpen(false)}
        open={legalOpen}
        title="Legal information"
      >
        <pre className="max-h-[320px] overflow-auto whitespace-pre-wrap rounded-md bg-elevated p-4 text-[12px] leading-5 text-text-secondary">
          {legalNotices}
        </pre>
      </Dialog>
    </div>
  );
}

function Panel({
  title,
  children,
  scrollable = false,
}: {
  readonly title: string;
  readonly children: React.ReactNode;
  readonly scrollable?: boolean;
}) {
  return (
    <section
      aria-label={title}
      className="flex flex-col rounded-lg border border-border bg-surface p-6"
    >
      <h3 className="text-[16px] font-semibold text-text">{title}</h3>
      <div
        className={[
          "mt-3 flex flex-col gap-3",
          scrollable ? "max-h-[280px] overflow-y-auto overscroll-contain pr-1" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {children}
      </div>
    </section>
  );
}
