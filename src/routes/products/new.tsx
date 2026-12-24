import { Page, PageHeader } from '../../components/ui';
import { t } from '../../lib/i18n';

export default function NewProductPage() {
  return (
    <Page>
      <PageHeader title={t('Add a product')} />
    </Page>
  );
}
