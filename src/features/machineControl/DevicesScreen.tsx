import { router, useIsFocused } from 'expo-router';
import { RadioTower, SearchX } from 'lucide-react-native';
import { useState } from 'react';

import { Button } from '@/components/Button/Button';
import { DetailScreen } from '@/components/DetailScreen/DetailScreen';
import { EmptyPanel } from '@/components/EmptyPanel/EmptyPanel';
import { ErrorState } from '@/components/ErrorState/ErrorState';
import { SearchField } from '@/components/SearchField/SearchField';
import { SkeletonList } from '@/components/Skeleton/SkeletonList';
import { ConnectSheet } from '@/features/remote/ConnectSheet';
import { DeviceCard } from './DeviceCard';
import { matchingDevices, useDevices } from './devicesApi';
import { useMachineControl } from './useMachineControl';

export function DevicesScreen() {
  const may = useMachineControl();
  const focused = useIsFocused();
  const devices = useDevices(may.viewFiles, focused);
  const [search, setSearch] = useState('');
  const [connecting, setConnecting] = useState(false);

  return (
    <DetailScreen
      onRefresh={may.viewFiles ? () => void devices.refetch() : undefined}
      header={
        may.viewFiles ? (
          <SearchField
            label="Search machine, site, FIELD ID or serial"
            value={search}
            onChange={setSearch}
          />
        ) : undefined
      }
    >
      {may.remote && (
        <Button label="Connect by ID" icon={RadioTower} onPress={() => setConnecting(true)} />
      )}
      {may.viewFiles && <DeviceList devices={devices} search={search} />}
      {connecting && (
        <ConnectSheet
          onClose={() => setConnecting(false)}
          onConnected={(id) => {
            setConnecting(false);
            router.push({ pathname: '/remote/[id]', params: { id } });
          }}
        />
      )}
    </DetailScreen>
  );
}

function DeviceList({
  devices,
  search,
}: {
  devices: ReturnType<typeof useDevices>;
  search: string;
}) {
  if (devices.isPending) return <SkeletonList rows={3} />;
  if (devices.error && !devices.data) {
    return <ErrorState error={devices.error} onRetry={() => void devices.refetch()} />;
  }
  const all = devices.data ?? [];
  if (!all.length) {
    return (
      <EmptyPanel
        icon={RadioTower}
        title="No machines connected yet"
        message="An admin adds a machine's tablet in the Portal with its FIELD ID and password."
      />
    );
  }
  const visible = matchingDevices(all, search);
  if (!visible.length) return <EmptyPanel icon={SearchX} title="Nothing matches your search" />;
  return (
    <>
      {visible.map((d) => (
        <DeviceCard
          key={d.id}
          device={d}
          onPress={() =>
            router.push({ pathname: '/machine/[id]', params: { id: d.machine.id, tab: 'app' } })
          }
        />
      ))}
    </>
  );
}
