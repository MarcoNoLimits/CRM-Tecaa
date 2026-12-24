import { Page, PageHeader } from '../../components/ui';
import { t } from '../../lib/i18n';

export default function ProductPage() {
  return (
    <Page>
      <PageHeader title={t('Product')} />
    </Page>
  );
}
