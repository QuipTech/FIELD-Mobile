import { router } from 'expo-router';
import { RadioTower } from 'lucide-react-native';
import { useState } from 'react';

import { Button } from '@/components/Button/Button';
import { Card } from '@/components/Card/Card';
import { Text } from '@/components/Text/Text';
import { ConnectSheet } from '@/features/remote/ConnectSheet';

const openSession = (id: string) => router.push({ pathname: '/remote/[id]', params: { id } });

/** "Connect to Remote Session": password first, or the operator's Allow on code-paired tablets. */
export function RemoteAccessCard(props: {
  machine: { id: string; label: string };
  online: boolean;
  hasFieldId: boolean;
}) {
  const [asking, setAsking] = useState(false);
  return (
    <Card>
      <Text variant="section">Remote access</Text>
      <Text color="muted">
        {props.hasFieldId
          ? "See and control this machine's tablet with its password. Nobody has to accept on the tablet."
          : "See and control this machine's tablet. The operator allows each session on the tablet."}
      </Text>
      <Button
        label="Connect to Remote Session"
        icon={RadioTower}
        disabled={!props.online}
        onPress={() => (props.hasFieldId ? setAsking(true) : openSession(props.machine.id))}
      />
      {!props.online && (
        <Text variant="caption" color="muted">
          The tablet needs to be online with the FIELD Machine app open.
        </Text>
      )}
      {asking && (
        <ConnectSheet
          machine={props.machine}
          onClose={() => setAsking(false)}
          onConnected={(id) => {
            setAsking(false);
            openSession(id);
          }}
        />
      )}
    </Card>
  );
}
