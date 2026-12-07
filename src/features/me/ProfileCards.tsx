import { View } from 'react-native';

import { Avatar } from '@/components/Avatar/Avatar';
import { Pill } from '@/components/Pill/Pill';
import { Text } from '@/components/Text/Text';
import { styles } from './styles';

export type ProfileSummaryProps = {
  name: string;
  email: string;
  avatarUrl?: string | null;
  initials: string;
  isAdmin: boolean;
  site: string;
};

/** Avatar, name, account email and role · site chip. */
export function ProfileSummary({
  name,
  email,
  initials,
  avatarUrl,
  isAdmin,
  site,
}: ProfileSummaryProps) {
  return (
    <View style={styles.profile}>
      <Avatar name={name || initials} imageUrl={avatarUrl} size={56} />
      <View style={styles.profileText}>
        <Text style={styles.name} accessibilityRole="header" numberOfLines={1}>
          {name}
        </Text>
        {!!email && (
          <Text variant="caption" color="inkMuted" numberOfLines={1}>
            {email}
          </Text>
        )}
        <View style={styles.rolePill}>
          <Pill
            label={[isAdmin ? 'Admin' : 'Technician', site].filter(Boolean).join(' · ')}
            tone={isAdmin ? 'brand' : 'neutral'}
          />
        </View>
      </View>
    </View>
  );
}
