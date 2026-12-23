import { useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { ArrowDown, ArrowUp, Plus, Trash2, Settings, Store, Users } from 'lucide-react';
import { usePipelineStages, useCreateStage, useDeleteStage, useReorderStages } from '../../hooks/use-pipeline-stages';
import { useTeam } from '../../hooks/use-membership';
import { Skeleton, Button, Input } from '../../components/ui';
import { t } from '../../lib/i18n';
import { ShopSettings } from '../../components/shop/shop-settings';

const PRESET_COLORS = [
  '#5e6ad2', '#27a644', '#f59e0b', '#ef4444', '#8b5cf6',
  '#06b6d4', '#f97316', '#ec4899', '#14b8a6', '#6366f1',
];

export default function SettingsIndex() {
  const { data: stages, isLoading } = usePipelineStages();
  const createStage = useCreateStage();
  const deleteStage = useDeleteStage();
  const reorderStages = useReorderStages();
  const { data: team } = useTeam();

  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(PRESET_COLORS[0]);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const handleCreate = () => {
    if (!newName.trim()) return;
    createStage.mutate({
      name: newName.trim(),
      color: newColor,
      position: (stages?.length ?? 0) + 1,
    });
    setNewName('');
  };

  const move = (index: number, step: number) => {
    const next = [...(stages ?? [])];
    const [stage] = next.splice(index, 1);
    next.splice(index + step, 0, stage);
    reorderStages.mutate(next.map(({ id }, position) => ({ id, position })));
  };

  const handleDelete = (id: string) => {
    if (confirmDelete === id) {
      deleteStage.mutate(id);
      setConfirmDelete(null);
    } else {
      setConfirmDelete(id);
      setTimeout(() => setConfirmDelete(null), 3000);
    }
  };

  return (
    <div className="p-6 space-y-5">
      <div>
        <h1 className="text-2xl font-[590] text-text-primary">{t('Settings')}</h1>
        <p className="text-sm text-text-tertiary mt-0.5">{t('Manage your CRM configuration')}</p>
      </div>

      <Tabs.Root defaultValue="shop">
        <Tabs.List className="flex items-center gap-1 bg-bg-surface border border-border-default rounded-radius-md p-1 w-fit mb-5">
          <Tabs.Trigger
            value="shop"
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-[510] rounded text-text-tertiary hover:text-text-secondary transition-colors data-[state=active]:bg-bg-surface-2 data-[state=active]:text-text-primary"
          >
            <Store size={14} />
            {t('Shop')}
          </Tabs.Trigger>
          <Tabs.Trigger
            value="pipeline"
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-[510] rounded text-text-tertiary hover:text-text-secondary transition-colors data-[state=active]:bg-bg-surface-2 data-[state=active]:text-text-primary"
          >
            <Settings size={14} />
            {t('Pipeline')}
          </Tabs.Trigger>
          <Tabs.Trigger
            value="team"
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-[510] rounded text-text-tertiary hover:text-text-secondary transition-colors data-[state=active]:bg-bg-surface-2 data-[state=active]:text-text-primary"
          >
            <Users size={14} />
            {t('Team')}
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="shop">
          <ShopSettings />
        </Tabs.Content>

        {/* Pipeline Stages */}
        <Tabs.Content value="pipeline" className="space-y-5">
          <div className="bg-bg-panel border border-border-default rounded-radius-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-border-default">
              <h2 className="text-sm font-[590] text-text-primary">{t('Pipeline Stages')}</h2>
              <p className="text-xs text-text-tertiary mt-0.5">
                {t('Add, remove or reorder the stages of your lead pipeline.')}
              </p>
            </div>

            {/* Stages list */}
            <div className="divide-y divide-border-subtle">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="px-5 py-3 flex items-center gap-3">
                    <Skeleton className="w-3 h-3 rounded-full" />
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-4 w-16 ml-auto" />
                  </div>
                ))
              ) : (
                (stages ?? []).map((stage, index) => (
                  <div key={stage.id} className="px-5 py-3 flex items-center gap-3 hover:bg-bg-hover transition-colors">
                    <div
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: stage.color ?? '#5e6ad2' }}
                    />
                    <span className="text-sm font-[510] text-text-primary flex-1">{stage.name}</span>
                    <button
                      type="button"
                      aria-label={t('Move {name} up', { name: stage.name })}
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                      className="p-1.5 rounded text-text-quaternary hover:text-text-primary disabled:opacity-30"
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label={t('Move {name} down', { name: stage.name })}
                      disabled={index === (stages ?? []).length - 1}
                      onClick={() => move(index, 1)}
                      className="p-1.5 rounded text-text-quaternary hover:text-text-primary disabled:opacity-30"
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      onClick={() => handleDelete(stage.id)}
                      className={`p-1.5 rounded transition-colors ${
                        confirmDelete === stage.id
                          ? 'text-error bg-error/10'
                          : 'text-text-quaternary hover:text-error hover:bg-error/10'
                      }`}
                      title={confirmDelete === stage.id ? t('Click again to confirm') : t('Delete stage')}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Add stage form */}
            <div className="px-5 py-4 border-t border-border-default bg-bg-surface/50 space-y-3">
              <p className="text-xs font-[510] text-text-tertiary uppercase tracking-wider">{t('Add Stage')}</p>
              <div className="flex items-center gap-3">
                <Input
                  placeholder={t('Stage name…')}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                  className="flex-1"
                />
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleCreate}
                  disabled={!newName.trim() || createStage.isPending}
                >
                  <Plus size={14} className="mr-1" />
                  {t('Add')}
                </Button>
              </div>
              {/* Color picker */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-text-quaternary">{t('Color:')}</span>
                {PRESET_COLORS.map((color) => (
                  <button
                    key={color}
                    onClick={() => setNewColor(color)}
                    className={`w-5 h-5 rounded-full transition-transform ${newColor === color ? 'ring-2 ring-offset-1 ring-offset-bg-surface scale-110' : ''}`}
                    style={{ backgroundColor: color }}
                    title={color}
                  />
                ))}
              </div>
            </div>
          </div>
        </Tabs.Content>

        {/* Team */}
        <Tabs.Content value="team">
          <div className="bg-bg-panel border border-border-default rounded-radius-lg divide-y divide-border-subtle">
            {(team ?? []).map((person) => (
              <div key={person.id} className="px-5 py-3 flex items-center gap-3">
                <div className="w-8 h-8 rounded-radius-full bg-bg-surface-2 flex items-center justify-center text-xs font-[590] text-text-primary">
                  {(person.full_name ?? '?')[0].toUpperCase()}
                </div>
                <span className="text-sm font-[510] text-text-primary flex-1">{person.full_name ?? t('No name')}</span>
                <span className="text-xs text-text-tertiary ">{t(person.role)}</span>
              </div>
            ))}
          </div>
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}
