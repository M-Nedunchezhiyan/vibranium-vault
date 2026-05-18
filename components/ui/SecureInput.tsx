import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { TextInput, IconButton, useTheme } from 'react-native-paper';

export interface SecureInputProps {
  value: string;
  onChangeText: (text: string) => void;
  label?: string;
  placeholder?: string;
  error?: string;
  disabled?: boolean;
  editable?: boolean;
  autoFocus?: boolean;
  onSubmitEditing?: () => void;
  returnKeyType?: 'done' | 'next' | 'go';
}

export function SecureInput({
  value,
  onChangeText,
  label = 'Password',
  placeholder,
  error,
  disabled,
  editable = true,
  autoFocus,
  onSubmitEditing,
  returnKeyType,
}: SecureInputProps) {
  const [isVisible, setIsVisible] = useState(false);
  const theme = useTheme();

  return (
    <View style={styles.container}>
      <TextInput
        mode="outlined"
        label={label}
        placeholder={placeholder}
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={!isVisible}
        autoCapitalize="none"
        autoCorrect={false}
        error={!!error}
        disabled={disabled}
        editable={editable}
        autoFocus={autoFocus}
        onSubmitEditing={onSubmitEditing}
        returnKeyType={returnKeyType}
        right={
          <TextInput.Icon
            icon={isVisible ? 'eye-off' : 'eye'}
            onPress={() => setIsVisible(!isVisible)}
            forceTextInputFocus={false}
          />
        }
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  input: {
    width: '100%',
  },
});
