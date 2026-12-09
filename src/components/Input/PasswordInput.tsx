import { Eye, EyeOff } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { colors } from '@/theme';
import { Input, type InputProps } from './Input';

/** An `Input` for a password the person types by hand, with a show/hide toggle. */
export function PasswordInput(props: Omit<InputProps, 'secureTextEntry' | 'accessory'>) {
  const [revealed, setRevealed] = useState(false);
  const Toggle = revealed ? EyeOff : Eye;
  return (
    <Input
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete="off"
      {...props}
      secureTextEntry={!revealed}
      accessory={
        <Pressable
          onPress={() => setRevealed((r) => !r)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
        >
          <Toggle size={20} color={colors.inkSubtle} strokeWidth={2} />
        </Pressable>
      }
    />
  );
}
