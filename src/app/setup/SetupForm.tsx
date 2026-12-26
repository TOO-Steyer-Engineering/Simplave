'use client';

import { useState } from 'react';
import { useT } from "@/i18n/useT";
import { getErrorMessage } from "@/lib/errors/message";
import { createClient } from '@/lib/database/browser';
import { useRouter } from 'next/navigation';
import { BrandWordmark } from "@/components/brand/BrandLogo";
import { buttonClasses } from "@/components/ui/button-classes";

export default function SetupForm() {
  const t = useT();
  const router = useRouter();
  const supabase = createClient();

  const [companyName, setCompanyName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [licenseKey, setLicenseKey] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
      if (sessionErr) throw sessionErr;
      if (!sessionData.session) {
        router.replace('/auth');
        return;
      }

      const { error } = await supabase.rpc('bootstrap_with_license', {
        p_company_name: companyName.trim(),
        p_display_name: displayName.trim(),
        p_license_key: licenseKey.trim(),
      });

      if (error) throw error;

      setSuccessMsg(t('setup.successMessage'));
      setTimeout(() => router.replace('/dashboard'), 400);
    } catch (err: unknown) {
      setErrorMsg(getErrorMessage(err) || "Unbekannter Fehler");
} finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg p-6">
      <div className="mb-6 flex justify-center">
        <BrandWordmark height={48} priority tone="auto" decorative />
      </div>
      <h1 className="text-3xl font-extrabold">{t('setup.title')}</h1>
      <p className="mt-2 opacity-80">{t('setup.subtitle')}</p>

      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <div>
          <label className="text-sm font-medium">{t('setup.companyNameLabel')}</label>
          <input
            className="mt-1 w-full rounded-lg border px-3 py-2"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder={t('setup.companyNamePlaceholder')}
            required
          />
        </div>

        <div>
          <label className="text-sm font-medium">{t('setup.displayNameLabel')}</label>
          <input
            className="mt-1 w-full rounded-lg border px-3 py-2"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder={t('setup.displayNamePlaceholder')}
            required
          />
        </div>

        <div>
          <label className="text-sm font-medium">{t('setup.licenseKeyLabel')}</label>
          <input
            className="mt-1 w-full rounded-lg border px-3 py-2 font-mono"
            value={licenseKey}
            onChange={(e) => setLicenseKey(e.target.value)}
            placeholder={t('setup.licenseKeyPlaceholder')}
            required
          />
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] p-3 text-sm">
            <div className="font-semibold">{t('setup.errorTitle')}</div>
            <div className="mt-1">{errorMsg}</div>
          </div>
        )}

        {successMsg && (
          <div className="rounded-lg border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] p-3 text-sm">
            <div className="font-semibold">{t('setup.successTitle')}</div>
            <div className="mt-1">{successMsg}</div>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className={buttonClasses({ variant: "primary", className: "w-full" })}
        >
          {loading ? t('setup.submitLoading') : t('setup.submit')}
        </button>
      </form>
    </div>
  );
}
