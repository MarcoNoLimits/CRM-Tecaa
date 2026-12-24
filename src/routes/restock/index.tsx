import { Page, PageHeader } from '../../components/ui';
import { t } from '../../lib/i18n';

export default function RestockPage() {
  return (
    <Page>
      <PageHeader title={t('Stock arrived')} />
    </Page>
  );
}
