import { FileText, type LucideIcon, Mail, Phone, Users } from 'lucide-react';
import type { Activity } from '../../types/schema';

/** The names go through t(). */
export const ACTIVITY_KINDS: Record<Activity['type'], { name: string; icon: LucideIcon }> = {
  call: { name: 'Call', icon: Phone },
  meeting: { name: 'Meeting', icon: Users },
  email: { name: 'Email', icon: Mail },
  note: { name: 'Note', icon: FileText },
};

export const kinds = Object.entries(ACTIVITY_KINDS) as Array<[Activity['type'], (typeof ACTIVITY_KINDS)[Activity['type']]]>;
