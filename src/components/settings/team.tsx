import { useTeam } from '../../hooks/use-membership';
import { t } from '../../lib/i18n';
import { PersonBadge, Skeleton } from '../ui';
import { LoadError } from './load-error';

export function Team() {
  const { data: team, isError, refetch } = useTeam();
  if (!team) {
    if (!isError) return <Skeleton className="h-32 w-full" />;
    return <LoadError onRetry={refetch} />;
  }
  if (team.length === 0) return <p className="text-text-tertiary">{t('Nobody else uses this space yet.')}</p>;
  return (
    <ul className="border">
      {team.map((person) => (
        <li key={person.id} className="flex items-center gap-3 border-b px-4 py-3 last:border-b-0">
          <PersonBadge name={person.full_name ?? ''} />
          <span className="type-label min-w-0 flex-1 break-words">{person.full_name || t('No name')}</span>
          <span className="type-small shrink-0 text-text-tertiary">{t(person.role)}</span>
        </li>
      ))}
    </ul>
  );
}
