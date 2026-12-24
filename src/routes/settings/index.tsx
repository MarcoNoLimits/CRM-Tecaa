import { LanguageSwitch } from '../../components/settings/language-switch';
import { LeadStages } from '../../components/settings/lead-stages';
import { Team } from '../../components/settings/team';
import { ShopSettings } from '../../components/shop/shop-settings';
import { Page, PageHeader, Section } from '../../components/ui';
import { t } from '../../lib/i18n';

export default function SettingsPage() {
  return (
    <Page className="max-w-[848px] gap-10 sm:gap-10">
      <PageHeader title={t('Settings')} />
      <Section title={t('Shop')}>
        <ShopSettings />
      </Section>
      <Section title={t('Pipeline Stages')}>
        <LeadStages />
      </Section>
      <Section title={t('Team')}>
        <Team />
      </Section>
      <Section title={t('Language')}>
        <LanguageSwitch />
      </Section>
    </Page>
  );
}
