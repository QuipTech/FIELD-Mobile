import { useRef, useState } from 'react';
import { Pressable, ScrollView, TextInput } from 'react-native';

import { Text } from '@/components/Text/Text';
import { keyMessage, textMessage, typedChange, type NamedKey } from './control';
import { sendControl } from './lifecycle';
import { styles } from './styles';

/** Kept in the field so Backspace still registers when nothing has been typed. */
const GUARD = ' ';

const KEYS: [NamedKey, string][] = [
  ['Tab', 'Tab'],
  ['ArrowLeft', '←'],
  ['ArrowUp', '↑'],
  ['ArrowDown', '↓'],
  ['ArrowRight', '→'],
  ['Backspace', '⌫'],
  ['Enter', 'Enter'],
];

function press(key: NamedKey) {
  sendControl(keyMessage('down', key));
  sendControl(keyMessage('up', key));
}

/** The phone keyboard (through an unseen field) plus the keys it doesn't have. */
export function RemoteKeyboard({ onClose }: { onClose: () => void }) {
  const [value, setValue] = useState(GUARD);
  const previous = useRef(GUARD);

  const change = (next: string) => {
    const { removed, added } = typedChange(previous.current, next);
    for (let i = 0; i < removed; i++) press('Backspace');
    if (added) sendControl(textMessage(added));
    const kept = next.startsWith(GUARD) ? next : GUARD;
    previous.current = kept;
    setValue(kept);
  };

  return (
    <>
      <ScrollView horizontal style={styles.keys} keyboardShouldPersistTaps="always">
        {KEYS.map(([key, label]) => (
          <Pressable
            key={key}
            style={styles.key}
            onPress={() => press(key)}
            accessibilityRole="button"
            accessibilityLabel={key}
          >
            <Text style={styles.light}>{label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <TextInput
        style={styles.hiddenInput}
        value={value}
        onChangeText={change}
        onSubmitEditing={() => press('Enter')}
        onBlur={onClose}
        submitBehavior="submit"
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        spellCheck={false}
        importantForAutofill="no"
        disableFullscreenUI
        accessibilityLabel="Type on the tablet"
      />
    </>
  );
}
