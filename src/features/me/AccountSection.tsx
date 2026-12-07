import { UserRoundPen, Users } from 'lucide-react-native';

import { GroupedList, GroupedRow } from '@/components/GroupedList/GroupedList';
import { SectionLabel, type MeDestination, type MeSectionsProps } from './MeSections';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Edit profile for everyone; admins also manage the team. */
export function AccountSection({
  isAdmin,
  team,
  onNavigate,
}: Pick<MeSectionsProps, 'isAdmin' | 'team' | 'onNavigate'>) {
  const go = (to: MeDestination) => () => onNavigate(to);

  return (
    <>
      <SectionLabel>Account</SectionLabel>
      <GroupedList>
        <GroupedRow icon={UserRoundPen} label="Edit profile" onPress={go('editProfile')} />
      </GroupedList>
      {isAdmin && (
        <GroupedList>
          <GroupedRow
            icon={Users}
            label="Team & roles"
            value={
              team
                ? [plural(team.users, 'user'), team.sites ? plural(team.sites, 'site') : '']
                    .filter(Boolean)
                    .join(' · ')
                : undefined
            }
            onPress={go('team')}
          />
        </GroupedList>
      )}
    </>
  );
}
