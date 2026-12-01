import { CreditCard, UserRoundPen, Users } from 'lucide-react-native';

import { GroupedList, GroupedRow } from '@/components/GroupedList/GroupedList';
import { formatNumber } from '@/lib/format';
import { isComplimentary } from './data';
import { SectionLabel, type MeDestination, type MeSectionsProps } from './MeSections';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * Admins manage the team; billing admins see Billing & plan. Everyone else sees Billing only while
 * a personal subscription is required: organisations pay for machines, not users.
 */
export function AccountSection({
  data,
  isAdmin,
  team,
  showBilling,
  onNavigate,
}: Pick<MeSectionsProps, 'data' | 'isAdmin' | 'team' | 'showBilling' | 'onNavigate'>) {
  const go = (to: MeDestination) => () => onNavigate(to);
  const planName = data.plan?.name.replace(/ plan$/i, '') ?? 'Plan';

  return (
    <>
      <SectionLabel>Account</SectionLabel>
      <GroupedList>
        <GroupedRow icon={UserRoundPen} label="Edit profile" onPress={go('editProfile')} />
      </GroupedList>
      {isAdmin ? (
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
          {showBilling && (
            <GroupedRow
              icon={CreditCard}
              label="Billing & plan"
              value={
                data.plan
                  ? [
                      isComplimentary(data.plan) ? '' : planName,
                      `${formatNumber(data.plan.assets)} assets`,
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  : undefined
              }
              onPress={go('billing')}
            />
          )}
        </GroupedList>
      ) : (
        showBilling && (
          <GroupedList>
            <GroupedRow
              icon={CreditCard}
              label="Plan & usage"
              value={`${planName} · managed by your admin`}
              onPress={go('billing')}
            />
          </GroupedList>
        )
      )}
    </>
  );
}
