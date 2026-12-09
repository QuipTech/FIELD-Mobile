import {
  Keyboard as KeyboardIcon,
  Mic,
  MicOff,
  RotateCw,
  Send,
  ZoomOut,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/Text/Text';
import { formatClock } from './messages';
import { styles } from './styles';

function Tool(props: { icon: LucideIcon; label: string; onPress: () => void; active?: boolean }) {
  const Icon = props.icon;
  return (
    <Pressable
      onPress={props.onPress}
      style={[styles.tool, props.active && styles.toolActive]}
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityState={{ selected: !!props.active }}
    >
      <Icon size={20} color="#fff" strokeWidth={1.8} />
    </Pressable>
  );
}

function Timer({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return <Text style={styles.timer}>{formatClock((now - startedAt) / 1000)}</Text>;
}

export type RemoteHeaderProps = {
  title: string;
  status: string;
  startedAt: number | null;
  micOn: boolean;
  onMic: () => void;
  /** Absent when view only. */
  onKeyboard?: () => void;
  onFiles?: () => void;
  filesOpen: boolean;
  onResetZoom?: () => void;
  onReconnect: () => void;
  onEnd: () => void;
};

export function RemoteHeader(props: RemoteHeaderProps) {
  return (
    <View style={styles.header}>
      <View style={styles.titles}>
        <Text style={styles.title} numberOfLines={1}>
          {props.title}
        </Text>
        <Text variant="caption" style={styles.subtitle} numberOfLines={1}>
          {props.status}
        </Text>
      </View>
      {props.startedAt !== null && <Timer startedAt={props.startedAt} />}
      <Tool
        icon={props.micOn ? Mic : MicOff}
        label={props.micOn ? 'Turn microphone off' : 'Turn microphone on'}
        onPress={props.onMic}
        active={props.micOn}
      />
      {props.onKeyboard && <Tool icon={KeyboardIcon} label="Keyboard" onPress={props.onKeyboard} />}
      {props.onFiles && (
        <Tool icon={Send} label="Send to tablet" onPress={props.onFiles} active={props.filesOpen} />
      )}
      {props.onResetZoom && <Tool icon={ZoomOut} label="Reset zoom" onPress={props.onResetZoom} />}
      <Tool icon={RotateCw} label="Reconnect" onPress={props.onReconnect} />
      <Pressable
        onPress={props.onEnd}
        style={styles.end}
        accessibilityRole="button"
        accessibilityLabel="End session"
      >
        <Text style={styles.light}>End session</Text>
      </Pressable>
    </View>
  );
}
