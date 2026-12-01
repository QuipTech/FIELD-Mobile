import {
  Bell,
  CloudUpload,
  Compass,
  Download,
  FingerprintPattern,
  Globe,
  LifeBuoy,
  LogOut,
  Sparkles,
  ScanFace,
  Trash2,
} from 'lucide-react-native';

import type { BiometricSupport } from '@/auth/biometrics';
import { GroupedList, GroupedRow } from '@/components/GroupedList/GroupedList';
import { Text } from '@/components/Text/Text';
import { AccountSection } from './AccountSection';
import type { MeData, TeamSummary } from './data';
import { styles } from './styles';

export type MeDestination =
  | 'editProfile'
  | 'billing'
  | 'team'
  | 'cases'
  | 'downloads'
  | 'sync'
  | 'language'
  | 'aiHistory'
  | 'replayGuide'
  | 'signOut'
  | 'deleteAccount';

export type MeSectionsProps = {
  data: MeData;
  /** Admins manage the team and billing; technicians only see their plan and usage. */
  isAdmin: boolean;
  /** Admin only. */
  team?: TeamSummary;
  /**
   * Billing is for `billing.manage` users, or everyone while a personal subscription is required
   * (`/me/billing` → `userSubscriptionRequired`).
   */
  showBilling: boolean;
  notificationsOn: boolean;
  onToggleNotifications: (on: boolean) => void;
  /** Face ID / fingerprint sign-in; omitted when the device has no enrolled biometrics. */
  biometric?: { support: BiometricSupport; on: boolean; onToggle: (on: boolean) => void };
  onNavigate: (to: MeDestination) => void;
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The M9 settings list, grouped, with sign out and delete account on their own at the end. */
export function MeSections({
  data,
  isAdmin,
  team,
  showBilling,
  notificationsOn,
  onToggleNotifications,
  biometric,
  onNavigate,
}: MeSectionsProps) {
  const go = (to: MeDestination) => () => onNavigate(to);
  const synced = data.pendingSync === 0;

  return (
    <>
      <AccountSection {...{ data, isAdmin, team, showBilling, onNavigate }} />

      {biometric && (
        <>
          <SectionLabel>Security</SectionLabel>
          <GroupedList>
            <GroupedRow
              icon={biometric.support.kind === 'face' ? ScanFace : FingerprintPattern}
              label={`Sign in with ${biometric.support.label}`}
              toggle={{ value: biometric.on, onChange: biometric.onToggle }}
            />
          </GroupedList>
        </>
      )}

      <SectionLabel>Offline & preferences</SectionLabel>
      <GroupedList>
        <GroupedRow
          icon={Download}
          label="Offline downloads"
          value={plural(data.offlineDocs, 'doc')}
          onPress={go('downloads')}
        />
        <GroupedRow
          icon={CloudUpload}
          iconTone={synced ? 'default' : 'amber'}
          label="Sync"
          value={synced ? 'Up to date' : undefined}
          badge={synced ? undefined : { label: `${data.pendingSync} pending`, tone: 'amber' }}
          onPress={go('sync')}
        />
        <GroupedRow
          icon={Bell}
          label="Notifications"
          toggle={{ value: notificationsOn, onChange: onToggleNotifications }}
        />
        <GroupedRow icon={Globe} label="Language" value={data.language} onPress={go('language')} />
      </GroupedList>

      <SectionLabel>Activity</SectionLabel>
      <GroupedList>
        <GroupedRow icon={LifeBuoy} label="Support cases" onPress={go('cases')} />
        <GroupedRow icon={Sparkles} label="AI history" onPress={go('aiHistory')} />
      </GroupedList>

      <GroupedList>
        <GroupedRow icon={Compass} label="Replay welcome guide" onPress={go('replayGuide')} />
      </GroupedList>

      <GroupedList>
        <GroupedRow
          icon={LogOut}
          iconTone="danger"
          label="Sign out"
          chevron={false}
          onPress={go('signOut')}
        />
        <GroupedRow
          icon={Trash2}
          iconTone="danger"
          label="Delete account"
          onPress={go('deleteAccount')}
        />
      </GroupedList>
    </>
  );
}

export function SectionLabel({ children }: { children: string }) {
  return (
    <Text style={styles.overline} accessibilityRole="header">
      {children}
    </Text>
  );
}
